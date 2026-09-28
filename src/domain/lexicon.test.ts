import { describe, expect, it } from "vitest";
import { createLexicon } from "./lexicon";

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
