import { z } from "zod";
import type { Lexicon } from "#/domain/lexicon";
import {
	type ContextCheck,
	lemmatise,
	type Token,
	tappableLemmas,
	type WordCheck,
	words,
} from "#/domain/passage";
import type { Vocabulary } from "#/domain/vocabulary";
import type { LanguageModel } from "../llm.server";
import {
	CONTEXT_CHECK_INSTRUCTIONS,
	contextCheckInput,
	MASKED_GUESS_INSTRUCTIONS,
	maskedGuessInput,
	WORD_CHECK_INSTRUCTIONS,
	wordChecksInput,
} from "./prompts.server";

const BATCH_SIZE = 30;
const CONTEXT_CHECK_ATTEMPTS = 3;

const wordChecksSchema = z.object({
	checks: z.array(
		z.object({
			lemma: z.string(),
			meaning: z.string(),
			distractors: z.array(z.string()),
			explanation: z.string(),
			english: z.string(),
		}),
	),
});

/** Shuffles the right meaning in among the wrong ones. */
function asOptions(meaning: string, distractors: string[]) {
	const wrong = [...new Set(distractors.map((d) => d.trim()))]
		.filter((d) => d && d !== meaning)
		.slice(0, 3);
	const answer = Math.floor(Math.random() * (wrong.length + 1));
	const options = [...wrong];
	options.splice(answer, 0, meaning.trim());
	return { options, answer };
}

/** One tap check per distinct word in the passage, written in batches. */
export async function writeWordChecks(input: {
	model: LanguageModel;
	tokens: Token[];
	sentences: string[];
}): Promise<Record<string, WordCheck>> {
	const items = tappableLemmas(input.tokens, input.sentences);
	const batches: (typeof items)[] = [];
	for (let i = 0; i < items.length; i += BATCH_SIZE) {
		batches.push(items.slice(i, i + BATCH_SIZE));
	}

	const results = await Promise.all(
		batches.map((batch) =>
			input.model.generate({
				name: "word_checks",
				schema: wordChecksSchema,
				instructions: WORD_CHECK_INSTRUCTIONS,
				input: wordChecksInput(batch),
			}),
		),
	);

	const wanted = new Set(items.map((i) => i.lemma));
	const checks: Record<string, WordCheck> = {};
	for (const check of results.flatMap((r) => r.checks)) {
		const lemma = check.lemma.trim().toLocaleLowerCase("es");
		if (!wanted.has(lemma) || checks[lemma]) continue;
		checks[lemma] = {
			lemma,
			...asOptions(check.meaning, check.distractors),
			explanation: check.explanation.trim(),
			english: check.english.trim(),
		};
	}
	return checks;
}

const contextCheckSchema = z.object({
	sentence: z.string(),
	words: z.array(
		z.object({ form: z.string(), lemma: z.string(), isName: z.boolean() }),
	),
	meaning: z.string(),
	distractors: z.array(z.string()),
});

const maskedGuessSchema = z.object({ choice: z.number().int().nullable() });

/**
 * Writes a sentence for the end-of-passage check, then hides the word and
 * asks the model to guess. If it guesses right, the context gives the
 * meaning away, so it tries again.
 */
export async function writeContextCheck(input: {
	model: LanguageModel;
	lexicon: Lexicon;
	vocabulary: Vocabulary;
	lemma: string;
}): Promise<ContextCheck | null> {
	const { model, lexicon, vocabulary, lemma } = input;
	let fallback: ContextCheck | null = null;

	for (let attempt = 0; attempt < CONTEXT_CHECK_ATTEMPTS; attempt++) {
		const written = await model.generate({
			name: "context_check",
			schema: contextCheckSchema,
			instructions: CONTEXT_CHECK_INSTRUCTIONS,
			input: contextCheckInput(lemma),
		});
		const sentence = written.sentence.trim();
		const { tokens } = lemmatise(
			sentence,
			written.words,
			lexicon,
			vocabulary.rankOf,
		);
		const target = words(tokens).find((w) => w.lemma === lemma);
		if (!target) continue;

		const { options, answer } = asOptions(written.meaning, written.distractors);
		const masked = tokens.map((t) => (t === target ? "____" : t.text)).join("");
		const guess = await model.generate({
			name: "masked_guess",
			schema: maskedGuessSchema,
			instructions: MASKED_GUESS_INSTRUCTIONS,
			input: maskedGuessInput(masked, options),
		});

		const check = {
			lemma,
			form: target.text,
			sentence,
			options,
			answer,
			revealing: false,
		};
		if (guess.choice !== answer) return check;
		fallback ??= { ...check, revealing: true };
	}
	return fallback;
}
