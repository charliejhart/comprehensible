import { env } from "cloudflare:workers";
import { createDb } from "#/db/client.server";
import { d1LexiconFor } from "./lexicon-d1.server";
import { openAiModel } from "./llm.server";
import type { Enqueue, Writers } from "./sessions.server";

export type PrepareMessage = { sessionId: string };

/**
 * What the app needs from the Worker's bindings. The only module that knows
 * about Cloudflare; everything else takes these as arguments.
 */
export function platform() {
	const db = createDb(env.DB);
	const enqueue: Enqueue = async (sessionId) => {
		await env.PREPARE_QUEUE.send({ sessionId } satisfies PrepareMessage);
	};
	const writers = (): Writers => ({
		model: openAiModel({
			apiKey: env.OPENAI_API_KEY,
			model: env.OPENAI_MODEL,
			effort: env.OPENAI_REASONING_EFFORT,
		}),
		lexiconFor: d1LexiconFor(db),
	});
	return { db, enqueue, writers };
}
