import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createLexicon } from "#/domain/lexicon";
import type { GenerateRequest, LanguageModel } from "../llm.server";
import { writeWithin } from "./write-within.server";

const schema = z.object({ text: z.string() });

/** Replies with each canned text in turn, keeping the inputs it was sent. */
function cannedModel(...replies: string[]) {
	const inputs: string[] = [];
	const model: LanguageModel = {
		async generate<T extends z.ZodType>({ schema, input }: GenerateRequest<T>) {
			inputs.push(input);
			const text = replies[Math.min(inputs.length - 1, replies.length - 1)];
			return schema.parse({ text });
		},
	};
	return { model, inputs };
}

const known = new Set(["el", "gato", "comer", "perro"]);

function write(
	model: LanguageModel,
	options: {
		problems?: (output: { text: string }) => string[];
		alsoAllowed?: string[];
	} = {},
) {
	return writeWithin({
		model,
		lexiconFor: async () => createLexicon([["comer", "come"]]),
		rankOf: () => 1,
		allowed: (lemma) => known.has(lemma),
		request: { name: "text", schema, instructions: "", input: "Escribe." },
		texts: (output) => [
			{
				label: "The text",
				text: output.text,
				alsoAllowed: options.alsoAllowed,
			},
		],
		problems: options.problems,
		revisions: 2,
	});
}

describe("writeWithin", () => {
	it("accepts the first answer when it only uses allowed words", async () => {
		const { model, inputs } = cannedModel("El gato come.");

		const written = await write(model);

		expect(written.output.text).toBe("El gato come.");
		expect(written.problems).toEqual([]);
		expect(inputs).toHaveLength(1);
	});

	it("sends back the words that are not allowed and keeps the revision", async () => {
		const { model, inputs } = cannedModel("El felino come.", "El gato come.");

		const written = await write(model);

		expect(written.output.text).toBe("El gato come.");
		expect(inputs[1]).toContain(
			"The text uses words the learner may not know: felino",
		);
		expect(inputs[1]).toContain("Escribe.");
	});

	it("keeps the attempt with the fewest unknown words when revisions run out", async () => {
		const { model } = cannedModel(
			"El felino voraz come.",
			"El felino come.",
			"El felino voraz come.",
		);

		const written = await write(model);

		expect(written.output.text).toBe("El felino come.");
		expect(written.problems).toHaveLength(1);
	});

	it("revises for the caller's own problems, which outrank unknown words", async () => {
		const { model, inputs } = cannedModel(
			"El gato come.",
			"El perro felino come.",
			"El gato come.",
		);

		const written = await write(model, {
			problems: (output) =>
				output.text.includes("perro") ? [] : ['Use the word "perro".'],
		});

		expect(inputs[1]).toContain('- Use the word "perro".');
		expect(written.output.text).toBe("El perro felino come.");
	});

	it("allows words that one text is about", async () => {
		const { model, inputs } = cannedModel("El felino come.");

		await write(model, { alsoAllowed: ["felino"] });

		expect(inputs).toHaveLength(1);
	});
});
