import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { db } from "#/db/client.server";
import { getSession, recordPassage } from "#/server/sessions.server";

export const getSessionById = createServerFn()
	.validator(z.object({ id: z.string() }))
	.handler(({ data }) => {
		const session = getSession(db(), data.id);
		if (!session) throw notFound();
		return session;
	});

export type SessionView = Awaited<ReturnType<typeof getSessionById>>;

export const passageOutcome = z.object({
	passageId: z.string(),
	taps: z.array(
		z.object({
			lemma: z.string(),
			outcome: z.enum(["correct", "wrong", "told"]),
		}),
	),
	contextCheck: z
		.object({ lemma: z.string(), correct: z.boolean() })
		.nullable(),
});

export const recordPassageOutcome = createServerFn({ method: "POST" })
	.validator(passageOutcome)
	.handler(({ data: { passageId, ...outcome } }) => {
		const { graded, sessionDone } = recordPassage(
			db(),
			passageId,
			outcome,
			new Date(),
		);
		return { graded, sessionDone };
	});
