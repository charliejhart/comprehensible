import {
	type Card,
	createEmptyCard,
	fsrs,
	generatorParameters,
	Rating,
	type ReviewLog,
	State,
	TypeConvert,
} from "ts-fsrs";
import type { Grade } from "./grading";

export type { Card, ReviewLog };
export { State };

// A forgotten word costs only a tap in Leer, so a lower target trades a little
// recall for much less review load (see docs/research/daily-use.md).
export const DESIRED_RETENTION = 0.85;

// FSRS-6 default weights until there are enough reviews to optimise them.
const scheduler = fsrs(
	generatorParameters({
		request_retention: DESIRED_RETENTION,
		enable_fuzz: true,
	}),
);

const RATINGS = {
	again: Rating.Again,
	hard: Rating.Hard,
	good: Rating.Good,
} as const satisfies Record<Grade, Rating>;

export function newCard(now: Date): Card {
	return createEmptyCard(now);
}

/** Cards come back from JSON storage with dates as strings. */
export function reviveCard(stored: unknown): Card {
	return TypeConvert.card(stored as Card);
}

export function review(
	card: Card,
	grade: Grade,
	now: Date,
): { card: Card; log: ReviewLog } {
	return scheduler.next(card, now, RATINGS[grade]);
}

export function stateName(state: State): string {
	return State[state];
}
