import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";

export type GenerateRequest<T extends z.ZodType> = {
	name: string;
	schema: T;
	instructions: string;
	input: string;
};

/** The one thing the writers need from a language model. */
export interface LanguageModel {
	generate<T extends z.ZodType>(
		request: GenerateRequest<T>,
	): Promise<z.infer<T>>;
}

type Effort = "low" | "medium" | "high" | "xhigh";

/** OpenAI's Responses API with structured output. Luna on high by default. */
export function openAiModel(): LanguageModel {
	const apiKey = process.env.OPENAI_API_KEY;
	if (!apiKey) {
		throw new Error("OPENAI_API_KEY is not set. Add it to .env.local.");
	}
	const client = new OpenAI({ apiKey });
	const model = process.env.OPENAI_MODEL ?? "gpt-5.6-luna";
	const effort = (process.env.OPENAI_REASONING_EFFORT ?? "high") as Effort;

	return {
		async generate({ name, schema, instructions, input }) {
			const response = await client.responses.parse({
				model,
				reasoning: { effort },
				instructions,
				input,
				text: { format: zodTextFormat(schema, name) },
			});
			if (!response.output_parsed) {
				throw new Error(`The model returned no ${name}.`);
			}
			return schema.parse(response.output_parsed);
		},
	};
}
