import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { db } from "#/db/client.server";
import { insights } from "#/server/insights.server";
import {
	dueLemmas,
	getLearner,
	listWords,
	seedLearner,
	wordsAroundRank,
} from "#/server/learner.server";
import {
	currentSession,
	ensureNextSession,
	retrySession,
} from "#/server/sessions.server";

/**
 * Everything the home screen shows. Also makes sure the next session is
 * being written, so opening the app is enough to recover from a restart.
 */
export const getHome = createServerFn().handler(() => {
	const now = new Date();
	ensureNextSession(db(), now);
	const learner = getLearner(db());
	return {
		knownUpToRank: learner?.knownUpToRank ?? null,
		dueCount: learner ? dueLemmas(db(), now).length : 0,
		session: currentSession(db()),
	};
});

export const getWordsAroundRank = createServerFn()
	.validator(z.object({ rank: z.number().int().min(1) }))
	.handler(({ data }) => wordsAroundRank(db(), data.rank));

export const setKnownUpToRank = createServerFn({ method: "POST" })
	.validator(z.object({ rank: z.number().int().min(1) }))
	.handler(({ data }) => {
		const now = new Date();
		seedLearner(db(), data.rank, now);
		ensureNextSession(db(), now);
	});

export const retryPreparing = createServerFn({ method: "POST" }).handler(() => {
	retrySession(db(), new Date());
});

export const getWords = createServerFn().handler(() => listWords(db()));

export const getInsights = createServerFn().handler(() => insights(db()));
