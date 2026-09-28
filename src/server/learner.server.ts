import { and, asc, count, desc, eq, gt, isNull, lte } from "drizzle-orm";
import type { Db, Queryable } from "#/db/client.server";
import { cards, learner, reviews, words } from "#/db/schema";
import type { GradedWord } from "#/domain/grading";
import { newCard, review, reviveCard, stateName } from "#/domain/scheduling";
import { SESSION } from "#/domain/session-plan";
import { createVocabulary, type Vocabulary } from "#/domain/vocabulary";

const LEARNER_ID = 1;

export function getLearner(db: Queryable) {
	return db.select().from(learner).where(eq(learner.id, LEARNER_ID)).get();
}

/** Marks every word up to `knownUpToRank` as known. Can be re-run to adjust. */
export function seedLearner(db: Db, knownUpToRank: number, now: Date) {
	db.insert(learner)
		.values({ id: LEARNER_ID, knownUpToRank, createdAt: now })
		.onConflictDoUpdate({ target: learner.id, set: { knownUpToRank } })
		.run();
}

/** Real words either side of a rank, to help pick a starting point. */
export function wordsAroundRank(db: Queryable, rank: number) {
	const known = db
		.select({ lemma: words.lemma })
		.from(words)
		.where(and(eq(words.isLemma, true), lte(words.rank, rank)))
		.orderBy(desc(words.rank))
		.limit(12)
		.all()
		.map((w) => w.lemma)
		.reverse();
	const next = db
		.select({ lemma: words.lemma })
		.from(words)
		.where(and(eq(words.isLemma, true), gt(words.rank, rank)))
		.orderBy(words.rank)
		.limit(12)
		.all()
		.map((w) => w.lemma);
	return { known, next };
}

let ranks: Map<string, number> | undefined;

function wordRanks(db: Queryable): Map<string, number> {
	ranks ??= new Map(
		db
			.select({ lemma: words.lemma, rank: words.rank })
			.from(words)
			.all()
			.map((w) => [w.lemma, w.rank]),
	);
	return ranks;
}

export function vocabulary(db: Queryable): Vocabulary {
	const current = getLearner(db);
	if (!current) throw new Error("The learner has not been set up yet.");
	const cardLemmas = db
		.select({ lemma: cards.lemma })
		.from(cards)
		.orderBy(cards.createdAt)
		.all()
		.map((c) => c.lemma);
	return createVocabulary({
		knownUpToRank: current.knownUpToRank,
		ranks: wordRanks(db),
		cardLemmas,
	});
}

/** Words FSRS wants seen soon, most overdue first. */
export function dueLemmas(db: Queryable, now: Date): string[] {
	const horizon = new Date(
		now.getTime() + SESSION.dueLookaheadHours * 3_600_000,
	);
	return db
		.select({ lemma: cards.lemma })
		.from(cards)
		.where(lte(cards.due, horizon))
		.orderBy(asc(cards.due))
		.all()
		.map((c) => c.lemma);
}

/** The most frequent real words the learner has not met yet. */
export function nextNewLemmas(db: Queryable, limit: number): string[] {
	const current = getLearner(db);
	if (!current) return [];
	return db
		.select({ lemma: words.lemma })
		.from(words)
		.leftJoin(cards, eq(cards.lemma, words.lemma))
		.where(
			and(
				eq(words.isLemma, true),
				gt(words.rank, current.knownUpToRank),
				isNull(cards.lemma),
			),
		)
		.orderBy(words.rank)
		.limit(limit)
		.all()
		.map((w) => w.lemma);
}

/** Feeds graded words to FSRS, creating cards for words met for the first time. */
export function applyGrades(
	tx: Queryable,
	graded: GradedWord[],
	passageId: string,
	now: Date,
) {
	for (const word of graded) {
		const existing = tx
			.select()
			.from(cards)
			.where(eq(cards.lemma, word.lemma))
			.get();
		const before = existing ? reviveCard(existing.fsrs) : newCard(now);
		const next = review(before, word.grade, now);

		tx.insert(cards)
			.values({
				lemma: word.lemma,
				fsrs: next.card,
				due: next.card.due,
				createdAt: now,
			})
			.onConflictDoUpdate({
				target: cards.lemma,
				set: { fsrs: next.card, due: next.card.due },
			})
			.run();
		tx.insert(reviews)
			.values({
				lemma: word.lemma,
				passageId,
				grade: word.grade,
				source: word.source,
				readingGrade: word.readingGrade,
				stateBefore: before.state,
				log: next.log,
				reviewedAt: now,
			})
			.run();
	}
}

export function listWords(db: Queryable) {
	const reviewCounts = new Map(
		db
			.select({ lemma: reviews.lemma, n: count() })
			.from(reviews)
			.groupBy(reviews.lemma)
			.all()
			.map((r) => [r.lemma, r.n]),
	);
	return db
		.select({ lemma: cards.lemma, fsrs: cards.fsrs, rank: words.rank })
		.from(cards)
		.leftJoin(words, eq(words.lemma, cards.lemma))
		.orderBy(asc(cards.due))
		.all()
		.map((row) => {
			const card = reviveCard(row.fsrs);
			return {
				lemma: row.lemma,
				rank: row.rank,
				state: stateName(card.state),
				due: card.due,
				stability: card.stability,
				lapses: card.lapses,
				reviews: reviewCounts.get(row.lemma) ?? 0,
			};
		});
}
