import { z } from "zod";
import type { LexiconFor } from "#/domain/lexicon";
import {
	type ContextCheck,
	type Target,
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
import { type ConstrainedText, writeWithin } from "./write-within.server";

const BATCH_SIZE = 30;
const CHECK_REVISIONS = 2;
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

/** The meaning and wrong meanings a learner must read to answer a check. */
function optionTexts(
	about: string,
	check: { meaning: string; distractors: string[] },
): ConstrainedText[] {
	return [
		{ label: `The meaning for "${about}"`, text: check.meaning },
		...check.distractors.map((text, i) => ({
			label: `Wrong meaning ${i + 1} for "${about}"`,
			text,
		})),
	];
}

function optionProblems(
	about: string,
	check: { distractors: string[] },
): string[] {
	return check.distractors.length === 3
		? []
		: [`The check for "${about}" needs exactly three wrong meanings.`];
}

const normalise = (lemma: string) => lemma.trim().toLocaleLowerCase("es");

/**
 * One tap check per distinct word in the passage, written in batches. The
 * learner has to read the options to answer, so they keep to known words
 * plus the passage's targets.
 */
export async function writeWordChecks(input: {
	model: LanguageModel;
	lexiconFor: LexiconFor;
	vocabulary: Vocabulary;
	targets: Target[];
	tokens: Token[];
	sentences: string[];
}): Promise<Record<string, WordCheck>> {
	const { vocabulary } = input;
	const targets = input.targets.map((t) => t.lemma);
	// The passage's names may come up again in its checks.
	const names = words(input.tokens)
		.filter((w) => w.isName)
		.map((w) => w.lemma);
	const allowedExtra = new Set([...targets, ...names]);
	const items = tappableLemmas(input.tokens, input.sentences);
	const batches: (typeof items)[] = [];
	for (let i = 0; i < items.length; i += BATCH_SIZE) {
		batches.push(items.slice(i, i + BATCH_SIZE));
	}

	const results = await Promise.all(
		batches.map((batch) =>
			writeWithin({
				model: input.model,
				lexiconFor: input.lexiconFor,
				rankOf: vocabulary.rankOf,
				allowed: (lemma) =>
					allowedExtra.has(lemma) || vocabulary.isKnown(lemma),
				request: {
					name: "word_checks",
					schema: wordChecksSchema,
					instructions: WORD_CHECK_INSTRUCTIONS,
					input: wordChecksInput({
						knownUpToRank: vocabulary.knownUpToRank,
						targets,
						items: batch,
					}),
				},
				texts: (output) =>
					output.checks.flatMap((check) => [
						...optionTexts(check.lemma, check),
						{
							label: `The explanation of "${check.lemma}"`,
							text: check.explanation,
							alsoAllowed: [normalise(check.lemma)],
						},
					]),
				problems: (output) => {
					const written = new Set(output.checks.map((c) => normalise(c.lemma)));
					return [
						...batch
							.filter((item) => !written.has(item.lemma))
							.map((item) => `Write a check for "${item.lemma}" too.`),
						...output.checks.flatMap((c) => optionProblems(c.lemma, c)),
					];
				},
				revisions: CHECK_REVISIONS,
			}),
		),
	);

	const wanted = new Set(items.map((i) => i.lemma));
	const checks: Record<string, WordCheck> = {};
	for (const check of results.flatMap((r) => r.output.checks)) {
		const lemma = normalise(check.lemma);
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
 * Writes a sentence for the end-of-passage check in known words plus the
 * word being checked, then hides the word and asks the model to guess. If it
 * guesses right, the context gives the meaning away, so it tries again.
 */
export async function writeContextCheck(input: {
	model: LanguageModel;
	lexiconFor: LexiconFor;
	vocabulary: Vocabulary;
	lemma: string;
}): Promise<ContextCheck | null> {
	const { model, vocabulary, lemma } = input;
	let fallback: ContextCheck | null = null;

	for (let attempt = 0; attempt < CONTEXT_CHECK_ATTEMPTS; attempt++) {
		const written = await writeWithin({
			model,
			lexiconFor: input.lexiconFor,
			rankOf: vocabulary.rankOf,
			allowed: (l) => l === lemma || vocabulary.isKnown(l),
			request: {
				name: "context_check",
				schema: contextCheckSchema,
				instructions: CONTEXT_CHECK_INSTRUCTIONS,
				input: contextCheckInput(lemma, vocabulary.knownUpToRank),
			},
			texts: (output) => [
				{ label: "The sentence", text: output.sentence, words: output.words },
				...optionTexts(lemma, output),
			],
			problems: (output, [sentence]) => [
				...(words(sentence.tokens).some((w) => w.lemma === lemma)
					? []
					: [`The sentence must use the word "${lemma}".`]),
				...optionProblems(lemma, output),
			],
			revisions: CHECK_REVISIONS,
		});

		const [sentence] = written.texts;
		const target = words(sentence.tokens).find((w) => w.lemma === lemma);
		if (!target) continue;

		const { options, answer } = asOptions(
			written.output.meaning,
			written.output.distractors,
		);
		const masked = sentence.tokens
			.map((t) => (t === target ? "____" : t.text))
			.join("");
		const guess = await model.generate({
			name: "masked_guess",
			schema: maskedGuessSchema,
			instructions: MASKED_GUESS_INSTRUCTIONS,
			input: maskedGuessInput(masked, options),
		});

		const check = {
			lemma,
			form: target.text,
			sentence: sentence.text.trim(),
			options,
			answer,
			revealing: false,
		};
		if (guess.choice !== answer) return check;
		fallback ??= { ...check, revealing: true };
	}
	return fallback;
}
