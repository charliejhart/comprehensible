import { and, isNotNull, sql } from "drizzle-orm";
import type { Db } from "#/db/client.server";
import { cards, passages, reviews } from "#/db/schema";
import {
	DESIRED_RETENTION,
	reviveCard,
	State,
	stateName,
} from "#/domain/scheduling";
import { SESSION } from "#/domain/session-plan";

const ratio = (part: number, whole: number) =>
	whole === 0 ? null : part / whole;

/**
 * The two questions the experiment asks:
 * - do lookups agree with the context check on the same word?
 * - on words already in review, does "read without a lookup" track FSRS's
 *   retention target?
 */
export async function insights(db: Db) {
	const expected = sql<
		number | null
	>`json_extract(${passages.content}, '$.expectedCoverage')`;
	const [all, cardRows, read] = await Promise.all([
		db.select().from(reviews),
		db.select({ fsrs: cards.fsrs }).from(cards),
		// Passages written before coverage was measured have none.
		db
			.select({ expected })
			.from(passages)
			.where(and(isNotNull(passages.completedAt), isNotNull(expected))),
	]);

	const checked = all.filter((r) => r.source === "check" && r.readingGrade);
	const agreeing = checked.filter(
		(r) => (r.readingGrade === "again") === (r.grade === "again"),
	);

	const inReview = all.filter((r) => r.stateBefore === State.Review);
	const readThrough = inReview.filter((r) =>
		r.source === "check" ? r.readingGrade === "good" : r.source === "no-tap",
	);
	const recalled = inReview.filter((r) => r.grade !== "again");

	const byState = new Map<string, number>();
	for (const row of cardRows) {
		const state = stateName(reviveCard(row.fsrs).state);
		byState.set(state, (byState.get(state) ?? 0) + 1);
	}

	return {
		desiredRetention: DESIRED_RETENTION,
		coverage: {
			target: SESSION.targetCoverage,
			average: ratio(
				read.reduce((sum, p) => sum + (p.expected ?? 0), 0),
				read.length,
			),
			passages: read.length,
		},
		agreement: {
			rate: ratio(agreeing.length, checked.length),
			checks: checked.length,
		},
		readWithoutLookup: {
			rate: ratio(readThrough.length, inReview.length),
			reviews: inReview.length,
		},
		recalled: { rate: ratio(recalled.length, inReview.length) },
		reviewsBySource: {
			"no-tap": all.filter((r) => r.source === "no-tap").length,
			tap: all.filter((r) => r.source === "tap").length,
			check: all.filter((r) => r.source === "check").length,
		},
		cardsByState: Object.fromEntries(byState),
	};
}
