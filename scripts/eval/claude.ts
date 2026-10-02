/**
 * Claude as the eval's judge and solver: a different model family from the
 * writer, so it does not favour the writer's own style (ADR 0002).
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const JUDGE_MODEL = "claude-opus-5-5";

let client: Anthropic | undefined;

/** One structured answer from Claude, validated against `schema`. */
export async function askClaude<T extends z.ZodType>(
	schema: T,
	system: string,
	prompt: string,
): Promise<z.infer<T>> {
	client ??= new Anthropic();
	const response = await client.beta.messages.parse({
		model: JUDGE_MODEL,
		max_tokens: 16000,
		system,
		messages: [{ role: "user", content: prompt }],
		output_config: { effort: "high", format: betaZodOutputFormat(schema) },
		// Fall back to another model rather than stop if a safeguard declines.
		betas: ["server-side-fallback-2026-07-01"],
		fallbacks: "default",
	});
	if (response.stop_reason === "refusal") {
		throw new Error(`Claude declined: ${response.stop_details?.category}`);
	}
	if (!response.parsed_output) throw new Error("Claude returned no answer.");
	return response.parsed_output;
}
