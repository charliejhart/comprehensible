import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "#/db/client.server";
import { cards, reviews, sessions, words } from "#/db/schema";
import { createTestDb } from "#/db/test-db.server";
import { createLexicon } from "#/domain/lexicon";
import { State } from "#/domain/scheduling";
import { seedLearner } from "./learner.server";
import type { LanguageModel } from "./llm.server";
import {
	currentSession,
	type Enqueue,
	ensureNextSession,
	getSession,
	prepareSession,
	ratePassage,
	recordPassage,
	type Writers,
} from "./sessions.server";

/**
 * Stands in for Luna: writes "El gato come. El gato duerme." around each
 * target, and answers checks mechanically.
 */
const passageRequests: string[] = [];
const scriptedModel: LanguageModel = {
	async generate({ name, schema, input }) {
		if (name === "passage") passageRequests.push(input);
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

const lexicon = createLexicon([
	["comer", "come"],
	["dormir", "duerme"],
]);

const writers = (): Writers => ({
	model: scriptedModel,
	lexiconFor: async () => lexicon,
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

/** Stands in for the queue: writes each session as if consumed at `at`. */
let written: Promise<void>[] = [];
const queueAt =
	(at: Date): Enqueue =>
	async (sessionId) => {
		written.push(prepareSession(db, sessionId, at, writers));
	};

async function readySession(at: Date) {
	await ensureNextSession(db, at, queueAt(at));
	await Promise.all(written);
	const current = await currentSession(db);
	expect(current?.status).toBe("ready");
	const session = current && (await getSession(db, current.id));
	if (!session) throw new Error("No session");
	return session;
}

async function readAll(passageIds: string[], at: Date) {
	for (const id of passageIds) {
		await recordPassage(
			db,
			id,
			{ taps: [], contextCheck: null },
			at,
			queueAt(at),
		);
	}
	await Promise.all(written);
}

beforeEach(async () => {
	written = [];
	passageRequests.length = 0;
	db = await createTestDb();
	await db
		.insert(words)
		.values(RANKED.map((lemma, i) => ({ lemma, rank: i + 1, isLemma: true })));
	await seedLearner(db, 3, now);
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
			]);
			expect(Object.keys(passage.content.wordChecks)).toContain("gato");
		}
	});

	it("gives each passage of a session a different theme", async () => {
		await readySession(now);
		// Revision requests repeat the original input, so count first drafts only.
		const themes = passageRequests
			.filter((input) => !input.includes("Your previous answer"))
			.map((input) => input.match(/Theme: (.+)/)?.[1]);

		expect(themes).toHaveLength(3);
		expect(new Set(themes).size).toBe(3);
	});

	it("records what wrote each passage and what the learner knew, so it can be replayed", async () => {
		const session = await readySession(now);
		const [stored] = await db.select().from(sessions);

		expect(stored.vocabulary).toEqual({ knownUpToRank: 3, scheduled: [] });
		for (const passage of session.passages) {
			expect(passage.content.theme).toBeTruthy();
			expect(passage.content.provenance?.promptVersion).toMatch(
				/^[0-9a-f]{8}$/,
			);
		}
	});

	it("keeps the learner's thumbs up or down on a passage", async () => {
		const session = await readySession(now);
		await ratePassage(db, session.passages[0].id, "down");

		const [first] = (await getSession(db, session.id))?.passages ?? [];
		expect(first.rating).toBe("down");
	});

	it("grades a finished passage, creating cards for the words it met", async () => {
		const session = await readySession(now);
		const [first] = session.passages;

		const { graded } = await recordPassage(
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
			queueAt(now),
		);

		expect(graded.map((g) => [g.lemma, g.grade])).toEqual([
			["gato", "again"],
			["perro", "good"],
			["mesa", "good"],
			["comer", "hard"],
		]);
		expect(await db.select().from(cards)).toHaveLength(4);
	});

	it("ignores a passage recorded twice, as an offline retry would", async () => {
		const session = await readySession(now);
		const outcome = { taps: [], contextCheck: null };

		await recordPassage(db, session.passages[0].id, outcome, now, queueAt(now));
		await recordPassage(db, session.passages[0].id, outcome, now, queueAt(now));

		expect(await db.select().from(reviews)).toHaveLength(3);
	});

	it("queues the next session as soon as the last passage is done", async () => {
		const first = await readySession(now);
		await readAll(
			first.passages.map((p) => p.id),
			now,
		);

		expect((await getSession(db, first.id))?.status).toBe("done");
		const next = await currentSession(db);
		expect(next?.status).toBe("ready");
		expect(next?.id).not.toBe(first.id);
	});

	it("rewrites a stale unstarted session so words that fell due are reviewed", async () => {
		const first = await readySession(now);
		await readAll(
			first.passages.map((p) => p.id),
			now,
		);

		const nextMonth = new Date(now.getTime() + 30 * 24 * 3_600_000);
		const next = await readySession(nextMonth);
		const due = next.passages
			.flatMap((p) => p.content.targets)
			.filter((t) => t.kind === "due")
			.map((t) => t.lemma)
			.sort();

		expect(due).toEqual(["gato", "mesa", "perro"]);
		expect(next.passages.some((p) => p.content.contextCheck)).toBe(true);
	});

	it("records the FSRS state a word was in before each review", async () => {
		const session = await readySession(now);
		await recordPassage(
			db,
			session.passages[0].id,
			{ taps: [], contextCheck: null },
			now,
			queueAt(now),
		);
		const [review] = await db.select().from(reviews);
		expect(review.stateBefore).toBe(State.New);
	});

	it("marks a session failed when writing it goes wrong", async () => {
		const broken = (): Writers => ({
			model: {
				generate: async () => {
					throw new Error("The model is down.");
				},
			},
			lexiconFor: async () => lexicon,
		});
		await ensureNextSession(db, now, async (id) => {
			await prepareSession(db, id, now, broken);
		});

		expect(await currentSession(db)).toMatchObject({
			status: "failed",
			error: "The model is down.",
		});
	});
});
