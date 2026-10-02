import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { platform } from "#/server/platform.server";
import {
	getSession,
	ratePassage,
	recordPassage,
} from "#/server/sessions.server";

export const getSessionById = createServerFn()
	.validator(z.object({ id: z.string() }))
	.handler(async ({ data }) => {
		const session = await getSession(platform().db, data.id);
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
	.handler(async ({ data: { passageId, ...outcome } }) => {
		const { db, enqueue } = platform();
		const { graded, sessionDone } = await recordPassage(
			db,
			passageId,
			outcome,
			new Date(),
			enqueue,
		);
		return { graded, sessionDone };
	});

export const ratePassageQuality = createServerFn({ method: "POST" })
	.validator(
		z.object({
			passageId: z.string(),
			rating: z.enum(["up", "down"]).nullable(),
		}),
	)
	.handler(async ({ data }) => {
		await ratePassage(platform().db, data.passageId, data.rating);
	});
