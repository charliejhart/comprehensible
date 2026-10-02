import { createHash } from "node:crypto";
import type { Target } from "#/domain/passage";

const SPAIN = `Write in European Spanish as spoken in Spain: use vosotros, Spain's vocabulary (ordenador, coche, móvil, zumo) and the present perfect for the recent past ("hoy he comido").`;

const LEMMAS = `For "words", list every word of the text in order, exactly as written, with its dictionary lemma: the infinitive for verbs (also when pronouns are attached, so "dámelo" is "dar"), the masculine singular for adjectives, the singular for nouns. Mark people's and places' names with isName.`;

export const PASSAGE_INSTRUCTIONS = `You write short reading passages for someone acquiring Spanish vocabulary through comprehensible input: they should understand almost every word and pick up the new ones from context.

${SPAIN}

Rules:
- Use only very common, everyday vocabulary. Every word that is not a target word must be one the learner already knows.
- Include every target word. New words appear at least twice each, in contexts that make their meaning easy to work out. Due words appear at least once, naturally, in a sentence that does not give their meaning away: the reader should need to know the word, not be able to guess it.
- Never define, translate, highlight or explain a target word. Let the story carry the meaning.
- Write one coherent, engaging piece of 120 to 180 words, split into short paragraphs separated by a blank line. Give it a short title.

${LEMMAS}`;

export function passageInput(input: {
	knownUpToRank: number;
	targets: Target[];
	scheduled: readonly string[];
	theme: string;
}): string {
	const fresh = input.targets.filter((t) => t.kind === "new");
	const due = input.targets.filter((t) => t.kind === "due");
	return [
		`The learner knows roughly the ${input.knownUpToRank} most frequent Spanish words.`,
		fresh.length > 0 &&
			`New words (at least twice each, meaning clear from context): ${fresh.map((t) => t.lemma).join(", ")}`,
		due.length > 0 &&
			`Due words (at least once each, meaning not given away by the sentence): ${due.map((t) => t.lemma).join(", ")}`,
		input.scheduled.length > 0 &&
			`Words the learner is currently learning, which you may also use: ${input.scheduled.join(", ")}`,
		`Theme: ${input.theme}`,
	]
		.filter(Boolean)
		.join("\n\n");
}

/** Sends an answer back with what is wrong with it, keeping the original task. */
export function revisionInput(
	original: string,
	previous: unknown,
	problems: string[],
): string {
	return [
		original,
		`Your previous answer:\n${JSON.stringify(previous)}`,
		"Revise it to fix these problems. Replace a word the learner may not know with a more common one, or rephrase around it. Keep everything else as close as you can.",
		problems.map((p) => `- ${p}`).join("\n"),
	].join("\n\n");
}

export const THEMES = [
	"a small misunderstanding between neighbours",
	"a day that starts badly and ends well",
	"someone trying a new hobby",
	"a family meal",
	"a trip to the market",
	"a conversation on a train",
	"a lost object and how it turns up",
	"a first day at a new job",
	"a diary entry about a rainy weekend",
	"two friends planning a surprise",
	"a visit to the doctor",
	"a walk in the mountains",
	"a message to a friend about some news",
	"a problem with a new mobile phone",
	"an unexpected guest",
	"cooking something for the first time",
	"a short story with a twist at the end",
	"a local festival in a small town",
];

export const WORD_CHECK_INSTRUCTIONS = `You write quick multiple-choice checks for a Spanish learner who tapped a word while reading.

${SPAIN}

The learner must be able to read the check itself, so the meanings, wrong meanings and explanation use only words they know: very common words, plus the passage's new and due words.

For each word, using the sentence it appeared in:
- meaning: what the word means in that sentence, as a short phrase. Do not use the word itself or any word from its family.
- distractors: exactly three wrong meanings in the same style, length and part of speech. Each should fit the sentence's grammar and seem possible to someone who does not know the word, but be clearly wrong to someone who does.
- explanation: one or two short sentences explaining the word as it is used here.
- english: a short English gloss.`;

export function wordChecksInput(input: {
	knownUpToRank: number;
	targets: readonly string[];
	items: Array<{ lemma: string; form: string; sentence: string }>;
}): string {
	return [
		`The learner knows roughly the ${input.knownUpToRank} most frequent Spanish words.`,
		input.targets.length > 0 &&
			`The passage's new and due words, which you may also use: ${input.targets.join(", ")}`,
		`Words to check:\n${input.items
			.map((i) => `- ${i.lemma} (written "${i.form}"): ${i.sentence}`)
			.join("\n")}`,
	]
		.filter(Boolean)
		.join("\n\n");
}

export const CONTEXT_CHECK_INSTRUCTIONS = `You write a check of whether a Spanish learner really knows a word, or is only guessing from context.

${SPAIN}

Write one new sentence that uses the word (any form of it) where the context does NOT give its meaning away: several quite different meanings should fit the sentence equally well. Besides the word itself, the sentence and the meanings use only words the learner knows.

Then give:
- meaning: what the word means in the sentence, as a short phrase, without using the word or its family.
- distractors: exactly three wrong meanings in the same style and part of speech. Each must fit the sentence just as naturally as the right meaning.

${LEMMAS}`;

export function contextCheckInput(
	lemma: string,
	knownUpToRank: number,
): string {
	return `Word: ${lemma}\n\nThe learner knows roughly the ${knownUpToRank} most frequent Spanish words.`;
}

export const MASKED_GUESS_INSTRUCTIONS = `A word in a Spanish sentence has been hidden as "____". Decide which of the numbered meanings the hidden word has. If the sentence does not make one meaning clearly more likely than the others, answer null.`;

export function maskedGuessInput(sentence: string, options: string[]): string {
	return [sentence, ...options.map((option, i) => `${i}. ${option}`)].join(
		"\n",
	);
}

/**
 * A short fingerprint of every prompt, recorded on each passage so outcomes
 * can be compared by prompt. It changes whenever any instruction or input
 * template changes, with nothing to remember to bump.
 */
export const PROMPT_VERSION = createHash("sha256")
	.update(
		[
			PASSAGE_INSTRUCTIONS,
			passageInput({
				knownUpToRank: 1,
				targets: [
					{ lemma: "a", kind: "new" },
					{ lemma: "b", kind: "due" },
				],
				scheduled: ["c"],
				theme: "d",
			}),
			revisionInput("e", { f: 1 }, ["g"]),
			WORD_CHECK_INSTRUCTIONS,
			wordChecksInput({
				knownUpToRank: 1,
				targets: ["a"],
				items: [{ lemma: "a", form: "b", sentence: "c" }],
			}),
			CONTEXT_CHECK_INSTRUCTIONS,
			contextCheckInput("a", 1),
			MASKED_GUESS_INSTRUCTIONS,
			maskedGuessInput("a", ["b"]),
		].join("\n"),
	)
	.digest("hex")
	.slice(0, 8);
