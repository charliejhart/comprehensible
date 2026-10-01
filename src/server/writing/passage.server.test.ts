import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { createLexicon } from "#/domain/lexicon";
import { createVocabulary } from "#/domain/vocabulary";
import type { GenerateRequest, LanguageModel } from "../llm.server";
import { writePassage } from "./passage.server";

const lexicon = createLexicon([]);
const vocabulary = createVocabulary({
	knownUpToRank: 3,
	ranks: new Map([
		["el", 1],
		["y", 2],
		["perro", 3],
	]),
	// Words the learner is still learning, known only at the target recall.
	cardLemmas: ["lobo", "zorro"],
	cardRecall: 0.85,
});

function passage(text: string) {
	return { title: "El gato", text, words: [] };
}

describe("writePassage", () => {
	it("revises a passage that leans on half-known words until 98% is expected to be known", async () => {
		const inputs: string[] = [];
		const replies = [
			// lobo and zorro twice each: 4 × 0.15 over 13 counted words, about 95%.
			passage("El gato y el gato, el lobo y el zorro, el lobo y el zorro."),
			passage("El gato y el gato, y el perro y el perro, y el perro."),
		];
		const model: LanguageModel = {
			async generate<T extends z.ZodType>({
				schema,
				input,
			}: GenerateRequest<T>) {
				inputs.push(input);
				return schema.parse(replies[inputs.length - 1]);
			},
		};

		const written = await writePassage({
			model,
			lexiconFor: async () => lexicon,
			vocabulary,
			targets: [{ lemma: "gato", kind: "new" }],
			theme: "a walk",
		});

		expect(inputs[1]).toContain(
			"Use fewer of these words they are still learning: lobo, zorro.",
		);
		expect(written.coverage).toBe(1);
	});
});
