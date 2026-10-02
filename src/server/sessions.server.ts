import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { type Db, runBatch } from "#/db/client.server";
import { passages, type SessionStatus, sessions } from "#/db/schema";
import { gradePassage, type PassageOutcome } from "#/domain/grading";
import type { LexiconFor } from "#/domain/lexicon";
import type { PassageContent } from "#/domain/passage";
import {
	planSession,
	SESSION,
	type SessionPlan,
	shuffled,
} from "#/domain/session-plan";
import {
	dueLemmas,
	getLearner,
	gradeStatements,
	nextNewLemmas,
	vocabulary,
} from "./learner.server";
import type { LanguageModel } from "./llm.server";
import { writeContextCheck, writeWordChecks } from "./writing/checks.server";
import { writePassage } from "./writing/passage.server";
import { PROMPT_VERSION, THEMES } from "./writing/prompts.server";

export type Writers = { model: LanguageModel; lexiconFor: LexiconFor };

/** Hands a session to whatever writes it: the queue, or a test. */
export type Enqueue = (sessionId: string) => Promise<void>;

const HOUR = 3_600_000;
/** A session still preparing after this long was lost along the way. */
const PREPARING_TIMEOUT = 0.5 * HOUR;

/** The session to read next, or the one being written or that failed. */
export async function currentSession(db: Db) {
	const session = await db
		.select()
		.from(sessions)
		.where(inArray(sessions.status, ["preparing", "ready", "failed"]))
		.orderBy(desc(sessions.createdAt))
		.get();
	if (!session) return null;
	const rows = await db
		.select({ completedAt: passages.completedAt })
		.from(passages)
		.where(eq(passages.sessionId, session.id));
	return {
		...session,
		passageCount: rows.length,
		completedCount: rows.filter((r) => r.completedAt).length,
	};
}

/**
 * Makes sure a session is ready or on its way. A stale unstarted session is
 * thrown away so its due words are current; a failed one waits for a retry.
 */
export async function ensureNextSession(db: Db, now: Date, enqueue: Enqueue) {
	if (!(await getLearner(db))) return;
	const current = await currentSession(db);
	const age = current ? now.getTime() - current.createdAt.getTime() : 0;

	if (
		current?.status === "ready" &&
		current.completedCount === 0 &&
		age > SESSION.staleAfterHours * HOUR
	) {
		await setStatus(db, current.id, "expired");
		await startPreparing(db, now, enqueue);
		return;
	}
	if (current?.status === "preparing" && age > PREPARING_TIMEOUT) {
		await setStatus(db, current.id, "failed", "Preparation was interrupted.");
		return;
	}
	if (!current) await startPreparing(db, now, enqueue);
}

/** Sets aside whatever session is current, so another can take its place. */
export async function expireCurrentSession(db: Db) {
	const current = await currentSession(db);
	if (current) await setStatus(db, current.id, "expired");
}

/** Starts a fresh session, replacing a failed one. */
export async function retrySession(db: Db, now: Date, enqueue: Enqueue) {
	const current = await currentSession(db);
	if (current?.status === "failed") {
		await setStatus(db, current.id, "expired");
	}
	await ensureNextSession(db, now, enqueue);
}

async function startPreparing(db: Db, now: Date, enqueue: Enqueue) {
	const id = await createPreparingSession(db, now);
	await enqueue(id);
}

/** A session row for a writer to fill in. */
export async function createPreparingSession(db: Db, now: Date) {
	const id = crypto.randomUUID();
	await db.insert(sessions).values({ id, status: "preparing", createdAt: now });
	return id;
}

/**
 * Plans a queued session from what is due and new, then writes it. Any
 * failure is recorded on the session, where the home screen offers a retry.
 */
export async function prepareSession(
	db: Db,
	sessionId: string,
	now: Date,
	writers: () => Writers,
) {
	const session = await db
		.select({ status: sessions.status })
		.from(sessions)
		.where(eq(sessions.id, sessionId))
		.get();
	if (session?.status !== "preparing") return;

	try {
		const [due, fresh] = await Promise.all([
			dueLemmas(db, now),
			nextNewLemmas(db, SESSION.maxNewWords),
		]);
		const plan = planSession({ dueLemmas: due, newLemmas: fresh });
		await writeSession(db, sessionId, plan, writers());
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.error(`Session ${sessionId} failed:`, error);
		await setStatus(db, sessionId, "failed", message);
	}
}

/** Writes every passage of a plan with its checks, then marks it ready. */
export async function writeSession(
	db: Db,
	sessionId: string,
	plan: SessionPlan,
	{ model, lexiconFor }: Writers,
) {
	const known = await vocabulary(db);
	const themes = shuffled(THEMES, Math.random);
	const contents = await Promise.all(
		plan.passages.map(async (targets, i): Promise<PassageContent> => {
			const written = await writePassage({
				model,
				lexiconFor,
				vocabulary: known,
				targets,
				theme: themes[i % themes.length],
			});
			// Checks are for reviews, so only the passage reviewing the word gets it.
			const checkLemma =
				plan.contextCheckLemmas.find((lemma) =>
					targets.some((t) => t.kind === "due" && t.lemma === lemma),
				) ?? null;
			const [wordChecks, contextCheck] = await Promise.all([
				writeWordChecks({
					model,
					lexiconFor,
					vocabulary: known,
					targets,
					tokens: written.tokens,
					sentences: written.sentences,
				}),
				checkLemma
					? writeContextCheck({
							model,
							lexiconFor,
							vocabulary: known,
							lemma: checkLemma,
						})
					: null,
			]);
			return {
				title: written.title,
				tokens: written.tokens,
				sentences: written.sentences,
				targets,
				wordChecks,
				contextCheck,
				expectedCoverage: written.coverage,
				theme: themes[i % themes.length],
				provenance: {
					model: model.about?.().model ?? "unknown",
					resolvedModel: model.about?.().resolvedModel ?? null,
					effort: model.about?.().effort ?? "unknown",
					promptVersion: PROMPT_VERSION,
				},
			};
		}),
	);

	await runBatch(db, [
		...contents.map((content, position) =>
			db
				.insert(passages)
				.values({ id: crypto.randomUUID(), sessionId, position, content }),
		),
		db
			.update(sessions)
			.set({
				status: "ready",
				vocabulary: {
					knownUpToRank: known.knownUpToRank,
					scheduled: [...known.scheduled],
				},
			})
			.where(eq(sessions.id, sessionId)),
	]);
}

async function setStatus(
	db: Db,
	id: string,
	status: SessionStatus,
	error?: string,
) {
	await db
		.update(sessions)
		.set({ status, error: error ?? null })
		.where(eq(sessions.id, id));
}

export async function getSession(db: Db, id: string) {
	const [session, rows] = await Promise.all([
		db.select().from(sessions).where(eq(sessions.id, id)).get(),
		db
			.select()
			.from(passages)
			.where(eq(passages.sessionId, id))
			.orderBy(asc(passages.position)),
	]);
	if (!session) return null;
	return {
		id: session.id,
		status: session.status,
		passages: rows.map((p) => ({
			id: p.id,
			position: p.position,
			content: p.content,
			outcome: p.outcome,
			completed: p.completedAt !== null,
			rating: p.rating,
		})),
	};
}

/**
 * Grades a finished passage and schedules its words. The passage is claimed
 * first, so recording it twice, as an offline retry might, is a no-op.
 */
export async function recordPassage(
	db: Db,
	passageId: string,
	outcome: PassageOutcome,
	now: Date,
	enqueue: Enqueue,
) {
	const [claimed] = await db
		.update(passages)
		.set({ outcome, completedAt: now })
		.where(and(eq(passages.id, passageId), isNull(passages.completedAt)))
		.returning();
	if (!claimed) {
		const exists = await db
			.select({ id: passages.id })
			.from(passages)
			.where(eq(passages.id, passageId))
			.get();
		if (!exists) throw new Error("That passage no longer exists.");
		return { graded: [], sessionDone: false };
	}

	const graded = gradePassage(
		claimed.content.targets.map((t) => t.lemma),
		outcome,
	);
	const remaining = await db
		.select({ id: passages.id })
		.from(passages)
		.where(
			and(
				eq(passages.sessionId, claimed.sessionId),
				isNull(passages.completedAt),
			),
		);
	const sessionDone = remaining.length === 0;

	await runBatch(db, [
		...(await gradeStatements(db, graded, passageId, now)),
		...(sessionDone
			? [
					db
						.update(sessions)
						.set({ status: "done", completedAt: now })
						.where(eq(sessions.id, claimed.sessionId)),
				]
			: []),
	]);

	if (sessionDone) await ensureNextSession(db, now, enqueue);
	return { graded, sessionDone };
}

/** The learner's thumbs up or down on a passage; a down makes it an eval case. */
export async function ratePassage(
	db: Db,
	passageId: string,
	rating: "up" | "down" | null,
) {
	await db.update(passages).set({ rating }).where(eq(passages.id, passageId));
}
