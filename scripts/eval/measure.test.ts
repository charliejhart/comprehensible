import { describe, expect, it } from "vitest";
import { createLexicon } from "#/domain/lexicon";
import type { LanguageModel } from "#/server/llm.server";
import type { EvalCase } from "./cases";
import { seeded } from "./cases";
import type { Graders } from "./graders";
import { measureCase } from "./measure";
import { verdict } from "./threshold";

const ranks = new Map(
	["el", "la", "y", "comer", "perro", "cosa", "otra", "animal"].map(
		(lemma, i) => [lemma, i + 1],
	),
);

const testCase: EvalCase = {
	id: "dog",
	kind: "generated",
	knownUpToRank: 8,
	scheduled: ["gato"],
	targets: [
		{ lemma: "lobo", kind: "new" },
		{ lemma: "gato", kind: "due" },
	],
	theme: "a walk",
};

/** A writer that always produces the same short passage and checks. */
const writer: LanguageModel = {
	async generate({ name, schema }) {
		const check = (lemma: string) => ({
			lemma,
			meaning: "el animal",
			distractors: ["la cosa", "otra cosa", "el perro"],
			explanation: "El animal.",
			english: lemma,
		});
		const replies: Record<string, unknown> = {
			passage: {
				title: "El lobo",
				text: "El lobo come y el lobo come. El lobo y el lobo y el gato.",
				words: [],
			},
			word_checks: {
				checks: ["el", "lobo", "comer", "y", "gato"].map(check),
			},
			context_check: {
				sentence: "El gato come.",
				words: [],
				meaning: "el animal",
				distractors: ["la cosa", "otra cosa", "el perro"],
			},
			masked_guess: { choice: null },
		};
		return schema.parse(replies[name]);
	},
};

/** A judge that passes everything and a solver that is sure of option 0. */
const graders: Graders = {
	async judgePassage() {
		const pass = { pass: true, reason: "Fine." };
		return { natural: pass, coherent: pass, targetsNatural: pass };
	},
	async choose(_, options) {
		return options.map((_, i) => (i === 0 ? 1 : 0));
	},
};

describe("measureCase", () => {
	it("measures a passage in code and through the solver and judge", async () => {
		const result = await measureCase(testCase, {
			model: writer,
			lexiconFor: async () => createLexicon([["comer", "come"]]),
			ranks,
			graders,
			grammar: async () => [],
			random: seeded(1),
		});

		expect(result.rejected).toBeNull();
		expect(result.passageAttempts).toBe(1);
		expect(result.missingTargets).toEqual([]);
		expect(result.checks).toEqual({ total: 5, withinVocabulary: 5 });
		expect(result.answerability).toHaveLength(5);
		expect(result.revealing).not.toBeNull();
		expect(result.judgement?.natural.pass).toBe(true);
	});

	it("records a rejected passage instead of failing the run", async () => {
		const result = await measureCase(
			{ ...testCase, knownUpToRank: 0, scheduled: [] },
			{
				model: writer,
				lexiconFor: async () => createLexicon([]),
				ranks,
				random: seeded(1),
			},
		);

		expect(result.rejected).toMatch(/too hard/);
		expect(verdict([result]).pass).toBe(false);
	});
});
