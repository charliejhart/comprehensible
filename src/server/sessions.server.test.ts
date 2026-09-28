import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type Db } from "#/db/client.server";
import { cards, reviews, words } from "#/db/schema";
import { createLexicon } from "#/domain/lexicon";
import { State } from "#/domain/scheduling";
import { seedLearner } from "./learner.server";
import type { LanguageModel } from "./llm.server";
import {
	currentSession,
	ensureNextSession,
	getSession,
	recordPassage,
	type Writers,
} from "./sessions.server";

/**
 * Stands in for Luna: writes "El gato come. El gato duerme." around each
 * target, and answers checks mechanically.
 */
const scriptedModel: LanguageModel = {
	async generate({ name, schema, input }) {
		return schema.parse(respond(name, input));
	},
};

function respond(name: string, input: string): unknown {
	{
		const listed = (label: string) =>
			input
				.match(new RegExp(`${label}[^:]*: (.+)`))?.[1]
				.split(", ")
				.map((w) => w.trim()) ?? [];
		const sentenceAbout = (lemma: string) => ({
			text: `El ${lemma} come. El ${lemma} duerme.`,
			words: [
				{ form: "El", lemma: "el", isName: false },
				{ form: lemma, lemma, isName: false },
				{ form: "come", lemma: "comer", isName: false },
				{ form: "El", lemma: "el", isName: false },
				{ form: lemma, lemma, isName: false },
				{ form: "duerme", lemma: "dormir", isName: false },
			],
		});
		switch (name) {
			case "passage": {
				const targets = [...listed("New words"), ...listed("Due words")];
				const parts = targets.map(sentenceAbout);
				return {
					title: "Los animales",
					text: parts.map((p) => p.text).join(" "),
					words: parts.flatMap((p) => p.words),
				};
			}
			case "word_checks":
				return {
					checks: [...input.matchAll(/^- (\S+)/gm)].map(([, lemma]) => ({
						lemma,
						meaning: `significado de ${lemma}`,
						distractors: ["otra cosa", "algo distinto", "nada de eso"],
						explanation: `Explicación de ${lemma}.`,
						english: lemma,
					})),
				};
			case "context_check": {
				const lemma = input.match(/Word: (\S+)/)?.[1] ?? "";
				const { text, words } = sentenceAbout(lemma);
				return {
					sentence: text,
					words,
					meaning: `significado de ${lemma}`,
					distractors: ["otra cosa", "algo distinto", "nada de eso"],
				};
			}
			case "masked_guess":
				return { choice: null };
			default:
				throw new Error(`Unexpected request ${name}`);
		}
	}
}

const writers = (): Writers => ({
	model: scriptedModel,
	lexicon: createLexicon([
		["comer", "come"],
		["dormir", "duerme"],
	]),
});

const RANKED = [
	"el",
	"comer",
	"dormir",
	"gato",
	"perro",
	"mesa",
	"casa",
	"silla",
	"libro",
];

let db: Db;
const now = new Date("2026-09-28T09:00:00Z");

async function readySession(at: Date) {
	ensureNextSession(db, at, writers);
	await vi.waitFor(() => expect(currentSession(db)?.status).toBe("ready"));
	const current = currentSession(db);
	if (!current) throw new Error("No session");
	const session = getSession(db, current.id);
	if (!session) throw new Error("No session");
	return session;
}

beforeEach(() => {
	db = createDb(":memory:");
	migrate(db, { migrationsFolder: "drizzle" });
	db.insert(words)
		.values(RANKED.map((lemma, i) => ({ lemma, rank: i + 1, isLemma: true })))
		.run();
	seedLearner(db, 3, now);
});

describe("a session", () => {
	it("introduces the next most frequent unknown words in every passage", async () => {
		const session = await readySession(now);

		expect(session.passages).toHaveLength(3);
		for (const passage of session.passages) {
			expect(passage.content.targets.map((t) => t.lemma)).toEqual([
				"gato",
				"perro",
				"mesa",
				"casa",
				"silla",
			]);
			expect(Object.keys(passage.content.wordChecks)).toContain("gato");
		}
	});

	it("grades a finished passage, creating cards for the words it met", async () => {
		const session = await readySession(now);
		const [first] = session.passages;

		const { graded } = recordPassage(
			db,
			first.id,
			{
				taps: [
					{ lemma: "gato", outcome: "told" },
					{ lemma: "comer", outcome: "correct" },
				],
				contextCheck: null,
			},
			now,
			writers,
		);

		expect(graded.map((g) => [g.lemma, g.grade])).toEqual([
			["gato", "again"],
			["perro", "good"],
			["mesa", "good"],
			["casa", "good"],
			["silla", "good"],
			["comer", "hard"],
		]);
		expect(db.select().from(cards).all()).toHaveLength(6);
	});

	it("ignores a passage recorded twice, as an offline retry would", async () => {
		const session = await readySession(now);
		const outcome = { taps: [], contextCheck: null };

		recordPassage(db, session.passages[0].id, outcome, now, writers);
		recordPassage(db, session.passages[0].id, outcome, now, writers);

		expect(db.select().from(reviews).all()).toHaveLength(5);
	});

	it("writes the next session as soon as the last passage is done", async () => {
		const first = await readySession(now);
		for (const passage of first.passages) {
			recordPassage(
				db,
				passage.id,
				{ taps: [], contextCheck: null },
				now,
				writers,
			);
		}

		expect(getSession(db, first.id)?.status).toBe("done");
		await vi.waitFor(() => expect(currentSession(db)?.status).toBe("ready"));
		expect(currentSession(db)?.id).not.toBe(first.id);
	});

	it("rewrites a stale unstarted session so words that fell due are reviewed", async () => {
		const first = await readySession(now);
		for (const passage of first.passages) {
			recordPassage(
				db,
				passage.id,
				{ taps: [], contextCheck: null },
				now,
				writers,
			);
		}
		await vi.waitFor(() => expect(currentSession(db)?.status).toBe("ready"));

		const nextMonth = new Date(now.getTime() + 30 * 24 * 3_600_000);
		const next = await readySession(nextMonth);
		const due = next.passages
			.flatMap((p) => p.content.targets)
			.filter((t) => t.kind === "due")
			.map((t) => t.lemma)
			.sort();

		expect(due).toEqual(["casa", "gato", "mesa", "perro", "silla"]);
		expect(next.passages.some((p) => p.content.contextCheck)).toBe(true);
	});

	it("records the FSRS state a word was in before each review", async () => {
		const session = await readySession(now);
		recordPassage(
			db,
			session.passages[0].id,
			{ taps: [], contextCheck: null },
			now,
			writers,
		);
		const [review] = db.select().from(reviews).all();
		expect(review.stateBefore).toBe(State.New);
	});
});
