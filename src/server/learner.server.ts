import {
	and,
	asc,
	count,
	desc,
	eq,
	gt,
	inArray,
	isNull,
	lte,
} from "drizzle-orm";
import { type Db, inChunks, type Statement } from "#/db/client.server";
import { cards, learner, reviews, words } from "#/db/schema";
import type { GradedWord } from "#/domain/grading";
import {
	DESIRED_RETENTION,
	newCard,
	review,
	reviveCard,
	stateName,
} from "#/domain/scheduling";
import { SESSION } from "#/domain/session-plan";
import { createVocabulary, type Vocabulary } from "#/domain/vocabulary";

const LEARNER_ID = 1;

export async function getLearner(db: Db) {
	return db.select().from(learner).where(eq(learner.id, LEARNER_ID)).get();
}

/** Marks every word up to `knownUpToRank` as known. Can be re-run to adjust. */
export async function seedLearner(db: Db, knownUpToRank: number, now: Date) {
	await db
		.insert(learner)
		.values({ id: LEARNER_ID, knownUpToRank, createdAt: now })
		.onConflictDoUpdate({ target: learner.id, set: { knownUpToRank } });
}

/** Real words either side of a rank, to help pick a starting point. */
export async function wordsAroundRank(db: Db, rank: number) {
	const [known, next] = await Promise.all([
		db
			.select({ lemma: words.lemma })
			.from(words)
			.where(and(eq(words.isLemma, true), lte(words.rank, rank)))
			.orderBy(desc(words.rank))
			.limit(12),
		db
			.select({ lemma: words.lemma })
			.from(words)
			.where(and(eq(words.isLemma, true), gt(words.rank, rank)))
			.orderBy(words.rank)
			.limit(12),
	]);
	return {
		known: known.map((w) => w.lemma).reverse(),
		next: next.map((w) => w.lemma),
	};
}

// The ranks never change, so they are read once per database binding.
const ranksByClient = new WeakMap<object, Promise<Map<string, number>>>();

function wordRanks(db: Db): Promise<Map<string, number>> {
	let ranks = ranksByClient.get(db.$client);
	if (!ranks) {
		ranks = db
			.select({ lemma: words.lemma, rank: words.rank })
			.from(words)
			.then((rows) => new Map(rows.map((w) => [w.lemma, w.rank])));
		ranksByClient.set(db.$client, ranks);
	}
	return ranks;
}

export async function vocabulary(db: Db): Promise<Vocabulary> {
	const [current, cardRows, rankMap] = await Promise.all([
		getLearner(db),
		db.select({ lemma: cards.lemma }).from(cards).orderBy(cards.createdAt),
		wordRanks(db),
	]);
	if (!current) throw new Error("The learner has not been set up yet.");
	return createVocabulary({
		knownUpToRank: current.knownUpToRank,
		ranks: rankMap,
		cardLemmas: cardRows.map((c) => c.lemma),
		cardRecall: DESIRED_RETENTION,
	});
}

/** Words FSRS wants seen soon, most overdue first. */
export async function dueLemmas(db: Db, now: Date): Promise<string[]> {
	const horizon = new Date(
		now.getTime() + SESSION.dueLookaheadHours * 3_600_000,
	);
	const rows = await db
		.select({ lemma: cards.lemma })
		.from(cards)
		.where(lte(cards.due, horizon))
		.orderBy(asc(cards.due));
	return rows.map((c) => c.lemma);
}

/** The most frequent real words the learner has not met yet. */
export async function nextNewLemmas(db: Db, limit: number): Promise<string[]> {
	const current = await getLearner(db);
	if (!current) return [];
	const rows = await db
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
		.limit(limit);
	return rows.map((w) => w.lemma);
}

/**
 * The writes that feed graded words to FSRS, creating cards for words met
 * for the first time. Returned rather than run, so the caller can apply them
 * in one batch with the rest of a passage's writes.
 */
export async function gradeStatements(
	db: Db,
	graded: GradedWord[],
	passageId: string,
	now: Date,
): Promise<Statement[]> {
	const existing = new Map(
		(
			await inChunks(
				graded.map((g) => g.lemma),
				(chunk) => db.select().from(cards).where(inArray(cards.lemma, chunk)),
			)
		).map((c) => [c.lemma, reviveCard(c.fsrs)]),
	);

	return graded.flatMap((word) => {
		const before = existing.get(word.lemma) ?? newCard(now);
		const next = review(before, word.grade, now);
		return [
			db
				.insert(cards)
				.values({
					lemma: word.lemma,
					fsrs: next.card,
					due: next.card.due,
					createdAt: now,
				})
				.onConflictDoUpdate({
					target: cards.lemma,
					set: { fsrs: next.card, due: next.card.due },
				}),
			db.insert(reviews).values({
				lemma: word.lemma,
				passageId,
				grade: word.grade,
				source: word.source,
				readingGrade: word.readingGrade,
				stateBefore: before.state,
				log: next.log,
				reviewedAt: now,
			}),
		];
	});
}

export async function listWords(db: Db) {
	const [counts, rows] = await Promise.all([
		db
			.select({ lemma: reviews.lemma, n: count() })
			.from(reviews)
			.groupBy(reviews.lemma),
		db
			.select({ lemma: cards.lemma, fsrs: cards.fsrs, rank: words.rank })
			.from(cards)
			.leftJoin(words, eq(words.lemma, cards.lemma))
			.orderBy(asc(cards.due)),
	]);
	const reviewCounts = new Map(counts.map((r) => [r.lemma, r.n]));
	return rows.map((row) => {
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
