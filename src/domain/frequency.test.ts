import { describe, expect, it } from "vitest";
import { rankLemmas } from "./frequency";
import { createLexicon } from "./lexicon";

describe("rankLemmas", () => {
	it("shares an ambiguous verb form by the evidence for each lemma", () => {
		const lexicon = createLexicon([
			["ser", "es"],
			["ser", "fue"],
			["ir", "fue"],
			["ir", "va"],
		]);
		const ranked = rankLemmas(
			[
				["es", 100],
				["fue", 60],
				["va", 50],
			],
			lexicon,
		);
		// `fue` splits 101:51, so ser = 140 and ir = 70.
		expect(ranked.map((r) => r.lemma)).toEqual(["ser", "ir"]);
	});

	it("keeps a noun from being swallowed by its verb homograph", () => {
		const lexicon = createLexicon([
			["casar", "casa"],
			["casa", "casas"],
			["casar", "casado"],
		]);
		const ranked = rankLemmas(
			[
				["casa", 1000],
				["casado", 100],
			],
			lexicon,
		);
		expect(ranked.map((r) => r.lemma)).toEqual(["casa", "casar"]);
	});

	it("keeps function words the lemma list files under a verb", () => {
		const lexicon = createLexicon([
			["comer", "como"],
			["comer", "comiendo"],
		]);
		const ranked = rankLemmas(
			[
				["como", 1000],
				["comiendo", 50],
			],
			lexicon,
		);
		expect(ranked.map((r) => r.lemma)).toEqual(["como", "comer"]);
	});

	it("marks names and noise as not lemmas, and skips non-words", () => {
		const lexicon = createLexicon([]);
		expect(
			rankLemmas(
				[
					["aarón", 10],
					["x-men", 5],
				],
				lexicon,
			),
		).toEqual([{ lemma: "aarón", rank: 1, isLemma: false }]);
	});
});
