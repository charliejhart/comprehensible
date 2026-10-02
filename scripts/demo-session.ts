/**
 * Makes a ready session from `scripts/fixtures/demo-session.json`, written
 * once by Luna with the app's own prompts, so the reader can be tried without
 * an OpenAI key. It goes through the same lemmatiser and check-building code
 * as a real session; only the model's replies are canned.
 *
 *   pnpm demo            # into local D1, unless a session is waiting
 *   pnpm demo --replace  # set the waiting session aside first
 */
import { readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { createDb } from "#/db/client.server";
import type { WrittenWord } from "#/domain/passage";
import type { SessionPlan } from "#/domain/session-plan";
import { getLearner, seedLearner } from "#/server/learner.server";
import type { LanguageModel } from "#/server/llm.server";
import {
	createPreparingSession,
	currentSession,
	expireCurrentSession,
	writeSession,
} from "#/server/sessions.server";
import { lexicon } from "./data";

type Fixture = {
	knownUpToRank: number;
	passages: Array<{
		targets: string[];
		title: string;
		text: string;
		words: WrittenWord[];
		contextCheck: {
			lemma: string;
			sentence: string;
			words: WrittenWord[];
			meaning: string;
			distractors: string[];
		} | null;
	}>;
	wordChecks: Array<{
		lemma: string;
		meaning: string;
		distractors: string[];
		explanation: string;
		english: string;
	}>;
};

const fixture: Fixture = JSON.parse(
	readFileSync("scripts/fixtures/demo-session.json", "utf8"),
);

let passagesWritten = 0;

function reply(name: string, input: string): unknown {
	switch (name) {
		case "passage": {
			// A revision carries the previous answer: reply with the same passage.
			const passage =
				fixture.passages.find((p) => input.includes(JSON.stringify(p.text))) ??
				fixture.passages[passagesWritten++ % fixture.passages.length];
			const { title, text, words } = passage;
			return { title, text, words };
		}
		case "word_checks": {
			const asked = new Set(
				[...input.matchAll(/^- (\S+)/gm)].map(([, lemma]) => lemma),
			);
			return { checks: fixture.wordChecks.filter((c) => asked.has(c.lemma)) };
		}
		case "context_check": {
			const lemma = input.match(/Word: (\S+)/)?.[1] ?? "";
			return fixture.passages.find((p) => p.contextCheck?.lemma === lemma)
				?.contextCheck;
		}
		case "masked_guess":
			return { choice: null };
		default:
			throw new Error(`The demo has no reply for ${name}.`);
	}
}

const cannedModel: LanguageModel = {
	async generate({ name, schema, input }) {
		return schema.parse(reply(name, input));
	},
};

// The same local D1 that `pnpm dev` uses.
const { env, dispose } = await getPlatformProxy<Env>();
const db = createDb(env.DB);
const now = new Date();

const waiting = await currentSession(db);
if (
	waiting &&
	waiting.status !== "failed" &&
	!process.argv.includes("--replace")
) {
	console.log(
		`A ${waiting.status} session is waiting. Run \`pnpm demo --replace\` to set it aside.`,
	);
	await dispose();
	process.exit(1);
}

if (!(await getLearner(db))) {
	await seedLearner(db, fixture.knownUpToRank, now);
}

const checked = fixture.passages.find((p) => p.contextCheck)?.contextCheck;
const plan: SessionPlan = {
	passages: fixture.passages.map((p) =>
		p.targets.map((lemma) => ({
			lemma,
			// The checked word stands in for a review in its passage.
			kind: p.contextCheck?.lemma === lemma ? "due" : "new",
		})),
	),
	contextCheckLemmas: checked ? [checked.lemma] : [],
};

await expireCurrentSession(db);
const sessionId = await createPreparingSession(db, now);
await writeSession(db, sessionId, plan, {
	model: cannedModel,
	lexiconFor: async () => lexicon(),
});
await dispose();
console.log("Demo session ready. Open http://localhost:3000 and start reading.");
