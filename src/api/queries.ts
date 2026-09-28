import { queryOptions } from "@tanstack/react-query";
import {
	getHome,
	getInsights,
	getWords,
	getWordsAroundRank,
} from "./learner.functions";
import { getSessionById } from "./session.functions";

export const homeQuery = queryOptions({
	queryKey: ["home"],
	queryFn: () => getHome(),
	// Keep asking while the next session is being written.
	refetchInterval: (query) =>
		query.state.data?.session?.status === "preparing" ? 3000 : false,
});

export const wordsAroundRankQuery = (rank: number) =>
	queryOptions({
		queryKey: ["words-around-rank", rank],
		queryFn: () => getWordsAroundRank({ data: { rank } }),
		staleTime: Number.POSITIVE_INFINITY,
	});

/** A session's text never changes once written, so read it once. */
export const sessionQuery = (id: string) =>
	queryOptions({
		queryKey: ["session", id],
		queryFn: () => getSessionById({ data: { id } }),
		staleTime: Number.POSITIVE_INFINITY,
	});

export const wordsQuery = queryOptions({
	queryKey: ["words"],
	queryFn: () => getWords(),
});

export const insightsQuery = queryOptions({
	queryKey: ["insights"],
	queryFn: () => getInsights(),
});
