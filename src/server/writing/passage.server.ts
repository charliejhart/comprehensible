import { z } from "zod";
import type { Lexicon } from "#/domain/lexicon";
import {
	coverage,
	lemmatise,
	missingTargets,
	type Target,
	type Token,
	unknownWords,
} from "#/domain/passage";
import { SESSION } from "#/domain/session-plan";
import type { Vocabulary } from "#/domain/vocabulary";
import type { LanguageModel } from "../llm.server";
import {
	PASSAGE_INSTRUCTIONS,
	passageInput,
	repairInput,
	THEMES,
} from "./prompts.server";

const writtenWords = z.array(
	z.object({ form: z.string(), lemma: z.string(), isName: z.boolean() }),
);

const passageSchema = z.object({
	title: z.string(),
	text: z.string(),
	words: writtenWords,
});

export type WrittenPassage = {
	title: string;
	tokens: Token[];
	sentences: string[];
	coverage: number;
};

/**
 * Writes a passage around the targets, then asks for revisions until every
 * word outside the targets is one the learner knows, or the repair budget
 * runs out. The best attempt is kept.
 */
export async function writePassage(input: {
	model: LanguageModel;
	lexicon: Lexicon;
	vocabulary: Vocabulary;
	targets: Target[];
	theme?: string;
}): Promise<WrittenPassage> {
	const { model, lexicon, vocabulary, targets } = input;
	const targetLemmas = new Set(targets.map((t) => t.lemma));
	const isAllowed = (lemma: string) =>
		targetLemmas.has(lemma) || vocabulary.isKnown(lemma);
	const theme =
		input.theme ?? THEMES[Math.floor(Math.random() * THEMES.length)];

	let request = passageInput({
		knownUpToRank: vocabulary.knownUpToRank,
		targets,
		learning: vocabulary.learning.slice(-100),
		theme,
	});
	let best: (WrittenPassage & { missing: number }) | undefined;

	for (let attempt = 0; attempt <= SESSION.maxRepairs; attempt++) {
		const written = await model.generate({
			name: "passage",
			schema: passageSchema,
			instructions: PASSAGE_INSTRUCTIONS,
			input: request,
		});
		const { tokens, sentences } = lemmatise(
			written.text.trim(),
			written.words,
			lexicon,
			vocabulary.rankOf,
		);
		const unknown = unknownWords(tokens, isAllowed);
		const missing = missingTargets(
			tokens,
			targets,
			SESSION.newWordRepeatsPerPassage,
		);
		const attemptResult = {
			title: written.title.trim(),
			tokens,
			sentences,
			coverage: coverage(tokens, isAllowed),
			missing: missing.length,
		};
		if (
			!best ||
			attemptResult.missing < best.missing ||
			(attemptResult.missing === best.missing &&
				attemptResult.coverage > best.coverage)
		) {
			best = attemptResult;
		}
		if (unknown.length === 0 && missing.length === 0) break;

		request = repairInput({
			previous: written.text,
			unknown: [...new Set(unknown.map((w) => w.text.toLowerCase()))],
			missing,
		});
	}

	if (!best) throw new Error("No passage was written.");
	if (best.coverage < SESSION.minCoverage) {
		throw new Error(
			`The passage kept using unknown words (${Math.round(best.coverage * 100)}% known).`,
		);
	}
	const { missing: _, ...passage } = best;
	return passage;
}
