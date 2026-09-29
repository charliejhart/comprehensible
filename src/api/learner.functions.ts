import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { insights } from "#/server/insights.server";
import {
	dueLemmas,
	getLearner,
	listWords,
	seedLearner,
	wordsAroundRank,
} from "#/server/learner.server";
import { platform } from "#/server/platform.server";
import {
	currentSession,
	ensureNextSession,
	retrySession,
} from "#/server/sessions.server";

/**
 * Everything the home screen shows. Also makes sure the next session is on
 * its way, so opening the app is enough to recover from a lost one.
 */
export const getHome = createServerFn().handler(async () => {
	const { db, enqueue } = platform();
	const now = new Date();
	await ensureNextSession(db, now, enqueue);
	const [learner, due, session] = await Promise.all([
		getLearner(db),
		dueLemmas(db, now),
		currentSession(db),
	]);
	return {
		knownUpToRank: learner?.knownUpToRank ?? null,
		dueCount: learner ? due.length : 0,
		session,
	};
});

export const getWordsAroundRank = createServerFn()
	.validator(z.object({ rank: z.number().int().min(1) }))
	.handler(({ data }) => wordsAroundRank(platform().db, data.rank));

export const setKnownUpToRank = createServerFn({ method: "POST" })
	.validator(z.object({ rank: z.number().int().min(1) }))
	.handler(async ({ data }) => {
		const { db, enqueue } = platform();
		const now = new Date();
		await seedLearner(db, data.rank, now);
		await ensureNextSession(db, now, enqueue);
	});

export const retryPreparing = createServerFn({ method: "POST" }).handler(
	async () => {
		const { db, enqueue } = platform();
		await retrySession(db, new Date(), enqueue);
	},
);

export const getWords = createServerFn().handler(() =>
	listWords(platform().db),
);

export const getInsights = createServerFn().handler(() =>
	insights(platform().db),
);
