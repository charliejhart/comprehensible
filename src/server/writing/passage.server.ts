import { z } from "zod";
import type { LexiconFor } from "#/domain/lexicon";
import { missingTargets, type Target, type Token } from "#/domain/passage";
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
		problems: (_, [passage]) =>
			missingTargets(passage.tokens, targets, repeats).map((t) =>
				t.kind === "new"
					? `The new word "${t.lemma}" must appear at least ${repeats} times.`
					: `The due word "${t.lemma}" must appear.`,
			),
		revisions: SESSION.maxRepairs,
	});

	const [passage] = written.texts;
	if (passage.coverage < SESSION.minCoverage) {
		throw new Error(
			`The passage kept using unknown words (${Math.round(passage.coverage * 100)}% known).`,
		);
	}
	return {
		title: written.output.title.trim(),
		tokens: passage.tokens,
		sentences: passage.sentences,
		coverage: passage.coverage,
	};
}
