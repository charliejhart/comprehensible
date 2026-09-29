import {
	createStartHandler,
	defaultStreamHandler,
} from "@tanstack/react-start/server";
import { type PrepareMessage, platform } from "#/server/platform.server";
import { prepareSession } from "#/server/sessions.server";

const startFetch = createStartHandler(defaultStreamHandler);

/**
 * The Worker: TanStack Start serves every request, and the queue consumer
 * writes sessions, which takes minutes of model calls.
 */
export default {
	fetch: (request) => startFetch(request),
	async queue(batch) {
		const { db, writers } = platform();
		for (const message of batch.messages) {
			await prepareSession(db, message.body.sessionId, new Date(), writers);
			message.ack();
		}
	},
} satisfies ExportedHandler<Env, PrepareMessage>;
