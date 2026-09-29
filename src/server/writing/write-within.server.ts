import type { z } from "zod";
import type { Lexicon, LexiconFor } from "#/domain/lexicon";
import {
	coverage,
	lemmatise,
	type Token,
	unknownWords,
	type WordToken,
	type WrittenWord,
} from "#/domain/passage";
import type { GenerateRequest, LanguageModel } from "../llm.server";
import { revisionInput } from "./prompts.server";

/** A piece of the model's answer that must keep to the allowed words. */
export type ConstrainedText = {
	/** How a revision request refers to it, e.g. `The explanation of "gato"`. */
	label: string;
	text: string;
	/** The writer's own word-by-word lemmas, when it gave them. */
	words?: WrittenWord[];
	/** Lemmas allowed in this text only, like the word an explanation is about. */
	alsoAllowed?: readonly string[];
};

export type AnalysedText = ConstrainedText & {
	tokens: Token[];
	sentences: string[];
	unknown: WordToken[];
	coverage: number;
};

export type Written<T> = {
	output: T;
	texts: AnalysedText[];
	/** What was still wrong with the answer kept. Empty when it is clean. */
	problems: string[];
};

/**
 * Asks the model for an answer whose text uses only allowed words, sending
 * back the words it should not have used, and anything else the caller finds
 * wrong, until the answer is clean or the revisions run out.
 *
 * The allowed words are the caller's choice: known words plus today's new
 * ones for a passage, known words plus the word being tested for a check.
 * When no attempt is clean, the one with the fewest caller problems, then
 * the fewest unknown words, is kept.
 */
export async function writeWithin<T extends z.ZodType>(input: {
	model: LanguageModel;
	lexiconFor: LexiconFor;
	rankOf: (lemma: string) => number;
	allowed: (lemma: string) => boolean;
	request: GenerateRequest<T>;
	texts: (output: z.infer<T>) => ConstrainedText[];
	problems?: (output: z.infer<T>, texts: AnalysedText[]) => string[];
	revisions: number;
}): Promise<Written<z.infer<T>>> {
	let request = input.request;
	let best: (Written<z.infer<T>> & { score: [number, number] }) | undefined;

	for (let attempt = 0; attempt <= input.revisions; attempt++) {
		const output = await input.model.generate(request);
		const pieces = input.texts(output);
		const lexicon = await input.lexiconFor(pieces.map((p) => p.text));
		const texts = pieces.map((text) => analyse(text, { ...input, lexicon }));
		const callerProblems = input.problems?.(output, texts) ?? [];
		const vocabularyProblems = texts
			.filter((t) => t.unknown.length > 0)
			.map(
				(t) =>
					`${t.label} uses words the learner may not know: ${[
						...new Set(t.unknown.map((w) => w.text.toLocaleLowerCase("es"))),
					].join(", ")}`,
			);
		const problems = [...callerProblems, ...vocabularyProblems];
		const score: [number, number] = [
			callerProblems.length,
			texts.reduce((n, t) => n + t.unknown.length, 0),
		];
		if (!best || isBetter(score, best.score)) {
			best = { output, texts, problems, score };
		}
		if (problems.length === 0) break;

		request = {
			...input.request,
			input: revisionInput(input.request.input, output, problems),
		};
	}

	if (!best) throw new Error(`No ${input.request.name} was written.`);
	const { score: _, ...written } = best;
	return written;
}

function isBetter(a: [number, number], b: [number, number]) {
	return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
}

function analyse(
	text: ConstrainedText,
	context: {
		lexicon: Lexicon;
		rankOf: (lemma: string) => number;
		allowed: (lemma: string) => boolean;
	},
): AnalysedText {
	const also = new Set(text.alsoAllowed ?? []);
	const allowed = (lemma: string) => also.has(lemma) || context.allowed(lemma);
	const { tokens, sentences } = lemmatise(
		text.text.trim(),
		text.words ?? [],
		context.lexicon,
		context.rankOf,
	);
	return {
		...text,
		tokens,
		sentences,
		unknown: unknownWords(tokens, allowed),
		coverage: coverage(tokens, allowed),
	};
}
