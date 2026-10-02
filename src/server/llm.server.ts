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
	/** What it is, for recording which configuration wrote a passage. */
	about?(): { model: string; effort: string; resolvedModel: string | null };
}

type Effort = "low" | "medium" | "high" | "xhigh";

/** OpenAI's Responses API with structured output. Luna on high by default. */
export function openAiModel(config: {
	apiKey: string | undefined;
	model?: string;
	effort?: string;
}): LanguageModel {
	if (!config.apiKey) {
		throw new Error(
			"OPENAI_API_KEY is not set. Add it to .env.local, or as a Worker secret.",
		);
	}
	const client = new OpenAI({ apiKey: config.apiKey });
	const model = config.model || "gpt-5.6-luna";
	const effort = (config.effort || "high") as Effort;
	let resolvedModel: string | null = null;

	return {
		about: () => ({ model, effort, resolvedModel }),
		async generate({ name, schema, instructions, input }) {
			const response = await client.responses.parse({
				model,
				reasoning: { effort },
				instructions,
				input,
				text: { format: zodTextFormat(schema, name) },
			});
			resolvedModel = response.model;
			if (!response.output_parsed) {
				throw new Error(`The model returned no ${name}.`);
			}
			return schema.parse(response.output_parsed);
		},
	};
}
