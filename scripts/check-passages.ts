/**
 * Runs draft passages through the app's lemmatiser and vocabulary check.
 * Used to build the demo session by hand.
 *
 *   pnpm tsx scripts/check-passages.ts <passages.json> <knownUpToRank>
 *
 * The file holds `[{ targets, title, text, words }]`, the writer's output.
 */
import { readFileSync } from "node:fs";
import { config } from "dotenv";
import { db } from "#/db/client.server";
import { words } from "#/db/schema";
import {
	coverage,
	lemmatise,
	missingTargets,
	tappableLemmas,
	unknownWords,
	type WrittenWord,
} from "#/domain/passage";
import { SESSION } from "#/domain/session-plan";
import { createVocabulary } from "#/domain/vocabulary";
import { lexicon } from "#/server/lexicon.server";

config({ path: [".env.local", ".env"], quiet: true });

const [file, rank] = process.argv.slice(2);
const drafts: Array<{
	targets: string[];
	title: string;
	text: string;
	words: WrittenWord[];
}> = JSON.parse(readFileSync(file, "utf8"));

const ranks = new Map(
	db()
		.select({ lemma: words.lemma, rank: words.rank })
		.from(words)
		.all()
		.map((w) => [w.lemma, w.rank]),
);
const vocabulary = createVocabulary({
	knownUpToRank: Number(rank),
	ranks,
	cardLemmas: [],
});

const report = drafts.map((draft) => {
	const targets = draft.targets.map((lemma) => ({
		lemma,
		kind: "new" as const,
	}));
	const allowed = (lemma: string) =>
		draft.targets.includes(lemma) || vocabulary.isKnown(lemma);
	const { tokens, sentences } = lemmatise(
		draft.text,
		draft.words,
		lexicon(),
		vocabulary.rankOf,
	);
	return {
		title: draft.title,
		coverage: coverage(tokens, allowed),
		unknown: unknownWords(tokens, allowed).map((w) => `${w.text} (${w.lemma})`),
		missingTargets: missingTargets(
			tokens,
			targets,
			SESSION.newWordRepeatsPerPassage,
		).map((t) => t.lemma),
		tappable: tappableLemmas(tokens, sentences),
	};
});

console.log(JSON.stringify(report, null, 2));
