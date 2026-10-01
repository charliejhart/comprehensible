import { describe, expect, it } from "vitest";
import { createLexicon } from "./lexicon";
import {
	coverage,
	expectedCoverage,
	lemmatise,
	missingTargets,
	tappableLemmas,
	unknownWords,
	words,
} from "./passage";

const lexicon = createLexicon([
	["ir", "fue"],
	["ser", "fue"],
	["estar", "estaba"],
	["nervioso", "nerviosa"],
]);
const ranks: Record<string, number> = { ser: 10, ir: 20, estar: 30 };
const rankOf = (lemma: string) => ranks[lemma] ?? 99_999;

describe("lemmatise", () => {
	it("keeps the writer's lemma when the lexicon allows it", () => {
		const { tokens } = lemmatise(
			"Ana fue al mercado.",
			[
				{ form: "Ana", lemma: "Ana", isName: true },
				{ form: "fue", lemma: "ir", isName: false },
				{ form: "al", lemma: "al", isName: false },
				{ form: "mercado", lemma: "mercado", isName: false },
			],
			lexicon,
			rankOf,
		);
		expect(words(tokens).map((w) => w.lemma)).toEqual([
			"ana",
			"ir",
			"al",
			"mercado",
		]);
		expect(words(tokens)[0].isName).toBe(true);
	});

	it("replaces a lemma the lexicon rules out with the most frequent candidate", () => {
		const { tokens } = lemmatise(
			"Fue nerviosa.",
			[
				{ form: "Fue", lemma: "fuir", isName: false },
				{ form: "nerviosa", lemma: "nerviosa", isName: false },
			],
			lexicon,
			rankOf,
		);
		expect(words(tokens).map((w) => w.lemma)).toEqual(["ser", "nervioso"]);
	});

	it("does not trust a lowercase word flagged as a name", () => {
		const { tokens } = lemmatise(
			"estaba",
			[{ form: "estaba", lemma: "estar", isName: true }],
			lexicon,
			rankOf,
		);
		expect(words(tokens)[0].isName).toBe(false);
	});

	it("splits sentences, including Spanish opening question marks", () => {
		const { sentences } = lemmatise(
			"Ana estaba nerviosa. ¿Fue al mercado?",
			[],
			lexicon,
			rankOf,
		);
		expect(sentences).toEqual(["Ana estaba nerviosa.", "¿Fue al mercado?"]);
	});

	it("keeps every character of the text across its tokens", () => {
		const text = "«¡Hola!», dijo Ana.\n\nY se fue.";
		const { tokens } = lemmatise(text, [], lexicon, rankOf);
		expect(tokens.map((t) => t.text).join("")).toBe(text);
	});
});

describe("vocabulary checks", () => {
	const { tokens, sentences } = lemmatise(
		"Ana estaba nerviosa. Ana estaba nerviosa.",
		[{ form: "Ana", lemma: "Ana", isName: true }],
		lexicon,
		rankOf,
	);

	it("finds the words outside what the learner knows, ignoring names", () => {
		const known = (lemma: string) => lemma === "estar";
		expect(unknownWords(tokens, known).map((w) => w.text)).toEqual([
			"nerviosa",
			"nerviosa",
		]);
		expect(coverage(tokens, known)).toBe(0.5);
	});

	it("reports new words met fewer times than required", () => {
		expect(
			missingTargets(
				tokens,
				[
					{ lemma: "nervioso", kind: "new" },
					{ lemma: "gato", kind: "due" },
				],
				3,
			),
		).toEqual([
			{ lemma: "nervioso", kind: "new" },
			{ lemma: "gato", kind: "due" },
		]);
	});

	it("offers each tappable lemma once, with the sentence it first appears in", () => {
		expect(tappableLemmas(tokens, sentences)).toEqual([
			{ lemma: "estar", form: "estaba", sentence: "Ana estaba nerviosa." },
			{ lemma: "nervioso", form: "nerviosa", sentence: "Ana estaba nerviosa." },
		]);
	});
});

describe("expectedCoverage", () => {
	const recall: Record<string, number> = { el: 1, gato: 1, comer: 0.85 };
	const recallOf = (lemma: string) => recall[lemma] ?? 0;
	const { tokens } = lemmatise(
		"Ana: el gato come pan.",
		[
			{ form: "Ana", lemma: "Ana", isName: true },
			{ form: "come", lemma: "comer", isName: false },
		],
		createLexicon([["comer", "come"]]),
		rankOf,
	);

	it("counts known words fully, words with cards at their recall, and others as unknown", () => {
		// el 1 + gato 1 + comer 0.85 + pan 0 over four words, ignoring the name.
		const { share, costs } = expectedCoverage(tokens, recallOf, new Set());
		expect(share).toBeCloseTo(1 - 1.15 / 4);
		expect(costs.get("comer")).toBeCloseTo(0.15);
		expect(costs.get("pan")).toBe(1);
	});

	it("leaves out the deliberate unknowns, today's new words", () => {
		const { share } = expectedCoverage(tokens, recallOf, new Set(["pan"]));
		expect(share).toBeCloseTo(1 - 0.15 / 3);
	});
});
