import { z } from "zod";
import type { LexiconFor } from "#/domain/lexicon";
import {
	expectedCoverage,
	missingTargets,
	type Target,
	type Token,
} from "#/domain/passage";
import { SESSION } from "#/domain/session-plan";
import type { Vocabulary } from "#/domain/vocabulary";
import type { LanguageModel } from "../llm.server";
import { PASSAGE_INSTRUCTIONS, passageInput, THEMES } from "./prompts.server";
import { writeWithin } from "./write-within.server";

const passageSchema = z.object({
	title: z.string(),
	text: z.string(),
	words: z.array(
		z.object({ form: z.string(), lemma: z.string(), isName: z.boolean() }),
	),
});

export type WrittenPassage = {
	title: string;
	tokens: Token[];
	sentences: string[];
	/** Expected coverage: the share of the passage the learner can expect to know. */
	coverage: number;
};

/**
 * Writes a passage around the targets using only known words plus the
 * targets themselves: the +1 of comprehensible input.
 */
export async function writePassage(input: {
	model: LanguageModel;
	lexiconFor: LexiconFor;
	vocabulary: Vocabulary;
	targets: Target[];
	theme?: string;
}): Promise<WrittenPassage> {
	const { vocabulary, targets } = input;
	const targetLemmas = new Set(targets.map((t) => t.lemma));
	const newLemmas = new Set(
		targets.filter((t) => t.kind === "new").map((t) => t.lemma),
	);
	const repeats = SESSION.newWordRepeatsPerPassage;

	const written = await writeWithin({
		model: input.model,
		lexiconFor: input.lexiconFor,
		rankOf: vocabulary.rankOf,
		allowed: (lemma) => targetLemmas.has(lemma) || vocabulary.isKnown(lemma),
		request: {
			name: "passage",
			schema: passageSchema,
			instructions: PASSAGE_INSTRUCTIONS,
			input: passageInput({
				knownUpToRank: vocabulary.knownUpToRank,
				targets,
				learning: vocabulary.learning.slice(-100),
				theme: input.theme ?? THEMES[Math.floor(Math.random() * THEMES.length)],
			}),
		},
		texts: (output) => [
			{ label: "The passage", text: output.text, words: output.words },
			{ label: "The title", text: output.title },
		],
		problems: (_, [passage]) => [
			...missingTargets(passage.tokens, targets, repeats).map((t) =>
				t.kind === "new"
					? `The new word "${t.lemma}" must appear at least ${repeats} times.`
					: `The due word "${t.lemma}" must appear.`,
			),
			...coverageProblems(passage.tokens),
		],
		revisions: SESSION.maxRepairs,
	});

	const [passage] = written.texts;
	const { share } = measure(passage.tokens);
	if (share < SESSION.minCoverage) {
		throw new Error(
			`The passage stayed too hard: about ${Math.round(share * 100)}% of it is words the learner knows.`,
		);
	}
	return {
		title: written.output.title.trim(),
		tokens: passage.tokens,
		sentences: passage.sentences,
		coverage: share,
	};

	/** Today's new words are the deliberate unknowns, so they aren't counted. */
	function measure(tokens: Token[]) {
		return expectedCoverage(tokens, vocabulary.recallOf, newLemmas);
	}

	/** Asks for fewer half-known words when the passage falls below 98%. */
	function coverageProblems(tokens: Token[]): string[] {
		const { share, costs } = measure(tokens);
		if (share >= SESSION.targetCoverage) return [];
		const learning = [...costs]
			.filter(
				([lemma]) => !targetLemmas.has(lemma) && vocabulary.isKnown(lemma),
			)
			.sort((a, b) => b[1] - a[1])
			.map(([lemma]) => lemma);
		return [
			`About ${Math.round(share * 100)}% of the passage is words the learner reliably knows; it should be at least ${Math.round(SESSION.targetCoverage * 100)}%. ${
				learning.length > 0
					? `Use fewer of these words they are still learning: ${learning.join(", ")}.`
					: "Use simpler, more common words around the target words."
			}`,
		];
	}
}
