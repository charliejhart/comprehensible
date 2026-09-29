import { describe, expect, it } from "vitest";
import { FUNCTION_WORDS } from "./function-words";
import { createLexicon, lookupForms } from "./lexicon";

const lexicon = createLexicon([
	["ir", "fue"],
	["ser", "fue"],
	["casar", "casa"],
	["casa", "casas"],
	["dar", "da"],
	["sentar", "sentad"],
	["ir", "vamos"],
	["comer", "comiendo"],
]);

describe("lexicon", () => {
	it("lists every lemma an ambiguous form could belong to", () => {
		expect(lexicon.lemmasOf("fue")).toEqual(["ir", "ser"]);
	});

	it("treats a form that is itself a lemma as one of its candidates", () => {
		expect(lexicon.lemmasOf("casa")).toEqual(["casar", "casa"]);
	});

	it("falls back to the form itself for uninflected words", () => {
		expect(lexicon.lemmasOf("muy")).toEqual(["muy"]);
		expect(lexicon.isLemma("muy")).toBe(true);
		expect(lexicon.isLemma("aarón")).toBe(false);
	});

	it("sees through pronouns attached to verbs", () => {
		expect(lexicon.lemmasOf("dámelo")).toEqual(["dar"]);
		expect(lexicon.lemmasOf("comiéndolo")).toEqual(["comer"]);
		expect(lexicon.lemmasOf("sentaos")).toEqual(["sentar"]);
		expect(lexicon.lemmasOf("vámonos")).toEqual(["ir"]);
	});

	it("ignores case", () => {
		expect(lexicon.lemmasOf("Fue")).toEqual(["ir", "ser"]);
	});
});

describe("a lexicon loaded for one text", () => {
	it("answers like the full lexicon for the words in that text", () => {
		const pairs: Array<[string, string]> = [
			["ir", "fue"],
			["ser", "fue"],
			["casar", "casa"],
			["casa", "casas"],
			["dar", "da"],
			["comer", "como"],
			["perro", "perros"],
		];
		const full = createLexicon(pairs);
		const text = ["fue", "casa", "dámelo", "como", "muy", "aarón"];
		const lookups = new Set(text.flatMap(lookupForms));
		const partial = createLexicon(
			pairs.filter(([, form]) => lookups.has(form)),
			[
				...FUNCTION_WORDS,
				...pairs.map(([lemma]) => lemma).filter((l) => lookups.has(l)),
			],
		);

		for (const form of text) {
			expect(partial.lemmasOf(form)).toEqual(full.lemmasOf(form));
			expect(partial.isLemma(form)).toBe(full.isLemma(form));
		}
	});
});
