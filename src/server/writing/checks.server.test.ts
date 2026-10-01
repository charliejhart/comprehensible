import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { createLexicon } from "#/domain/lexicon";
import { lemmatise } from "#/domain/passage";
import { DESIRED_RETENTION } from "#/domain/scheduling";
import { createVocabulary } from "#/domain/vocabulary";
import type { GenerateRequest, LanguageModel } from "../llm.server";
import { writeWordChecks } from "./checks.server";

const lexicon = createLexicon([["comer", "come"]]);
const vocabulary = createVocabulary({
	knownUpToRank: 6,
	ranks: new Map([
		["el", 1],
		["la", 2],
		["de", 3],
		["comer", 4],
		["animal", 5],
		["casa", 6],
	]),
	cardLemmas: [],
	cardRecall: DESIRED_RETENTION,
});

function check(lemma: string, distractors: string[]) {
	return {
		lemma,
		meaning: "el animal",
		distractors,
		explanation: "El animal de la casa.",
		english: lemma,
	};
}

/** Checks for the passage's other words, already in known words. */
const others = [
	check("el", ["la casa", "comer", "el animal de casa"]),
	check("comer", ["la casa", "el", "el animal de casa"]),
];

describe("writeWordChecks", () => {
	it("allows the passage's names in its checks", async () => {
		const inputs: string[] = [];
		const model: LanguageModel = {
			async generate<T extends z.ZodType>({
				schema,
				input,
			}: GenerateRequest<T>) {
				inputs.push(input);
				return schema.parse({
					checks: [
						{
							...check("gato", ["la casa", "comer", "el animal de casa"]),
							explanation: "El animal de Ana.",
						},
						...others,
						check("de", ["la casa", "comer", "el animal de casa"]),
					],
				});
			},
		};
		const { tokens, sentences } = lemmatise(
			"El gato de Ana come.",
			[{ form: "Ana", lemma: "Ana", isName: true }],
			lexicon,
			vocabulary.rankOf,
		);

		await writeWordChecks({
			model,
			lexiconFor: async () => lexicon,
			vocabulary,
			targets: [{ lemma: "gato", kind: "new" }],
			tokens,
			sentences,
		});

		expect(inputs).toHaveLength(1);
	});

	it("rewrites a check whose wrong meanings use words the learner does not know", async () => {
		const inputs: string[] = [];
		const replies = [
			[check("gato", ["la casa", "el felino", "comer"]), ...others],
			[check("gato", ["la casa", "el animal de casa", "comer"]), ...others],
		];
		const model: LanguageModel = {
			async generate<T extends z.ZodType>({
				schema,
				input,
			}: GenerateRequest<T>) {
				inputs.push(input);
				return schema.parse({ checks: replies[inputs.length - 1] });
			},
		};
		const { tokens, sentences } = lemmatise(
			"El gato come.",
			[],
			lexicon,
			vocabulary.rankOf,
		);

		const checks = await writeWordChecks({
			model,
			lexiconFor: async () => lexicon,
			vocabulary,
			targets: [{ lemma: "gato", kind: "new" }],
			tokens,
			sentences,
		});

		expect(inputs).toHaveLength(2);
		expect(inputs[1]).toContain(
			'Wrong meaning 2 for "gato" uses words the learner may not know: felino',
		);
		expect(checks.gato.options).toContain("el animal de casa");
		expect(checks.gato.options).not.toContain("el felino");
	});
});
