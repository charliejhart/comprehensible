import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "#/db/client.server";
import { passages, sessions } from "#/db/schema";
import { gradePassage, type PassageOutcome } from "#/domain/grading";
import type { Lexicon } from "#/domain/lexicon";
import type { PassageContent } from "#/domain/passage";
import { planSession, SESSION, type SessionPlan } from "#/domain/session-plan";
import {
	applyGrades,
	dueLemmas,
	getLearner,
	nextNewLemmas,
	vocabulary,
} from "./learner.server";
import { lexicon } from "./lexicon.server";
import { type LanguageModel, openAiModel } from "./llm.server";
import { writeContextCheck, writeWordChecks } from "./writing/checks.server";
import { writePassage } from "./writing/passage.server";

export type Writers = { model: LanguageModel; lexicon: Lexicon };

const defaultWriters = (): Writers => ({
	model: openAiModel(),
	lexicon: lexicon(),
});

const HOUR = 3_600_000;
/** A session still preparing after this long was lost to a restart. */
const PREPARING_TIMEOUT = 0.5 * HOUR;

/** The session to read next, or the one being written or that failed. */
export function currentSession(db: Db) {
	const session = db
		.select()
		.from(sessions)
		.where(inArray(sessions.status, ["preparing", "ready", "failed"]))
		.orderBy(desc(sessions.createdAt))
		.get();
	if (!session) return null;
	const rows = db
		.select({ completedAt: passages.completedAt })
		.from(passages)
		.where(eq(passages.sessionId, session.id))
		.all();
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
export function ensureNextSession(
	db: Db,
	now: Date,
	writers: () => Writers = defaultWriters,
) {
	if (!getLearner(db)) return;
	const current = currentSession(db);
	const age = current ? now.getTime() - current.createdAt.getTime() : 0;

	if (
		current?.status === "ready" &&
		current.completedCount === 0 &&
		age > SESSION.staleAfterHours * HOUR
	) {
		setStatus(db, current.id, "expired");
		startPreparing(db, now, writers);
		return;
	}
	if (
		current?.status === "preparing" &&
		age > PREPARING_TIMEOUT &&
		!inFlight.has(current.id)
	) {
		setStatus(db, current.id, "failed", "Preparation was interrupted.");
		return;
	}
	if (!current) startPreparing(db, now, writers);
}

/** Sets aside whatever session is current, so another can take its place. */
export function expireCurrentSession(db: Db) {
	const current = currentSession(db);
	if (current) setStatus(db, current.id, "expired");
}

/** Starts a fresh session, replacing a failed one. */
export function retrySession(db: Db, now: Date, writers = defaultWriters) {
	const current = currentSession(db);
	if (current?.status === "failed") setStatus(db, current.id, "expired");
	ensureNextSession(db, now, writers);
}

const inFlight = new Set<string>();

function startPreparing(db: Db, now: Date, writers: () => Writers) {
	const id = createPreparingSession(db, now);
	inFlight.add(id);
	prepare(db, id, now, writers)
		.catch((error: unknown) => {
			const message = error instanceof Error ? error.message : String(error);
			console.error(`Session ${id} failed:`, error);
			setStatus(db, id, "failed", message);
		})
		.finally(() => inFlight.delete(id));
	return id;
}

/** Plans the session from what is due and new, then writes it. */
async function prepare(
	db: Db,
	sessionId: string,
	now: Date,
	writers: () => Writers,
) {
	const plan = planSession({
		dueLemmas: dueLemmas(db, now),
		newLemmas: nextNewLemmas(db, SESSION.newWords),
	});
	await writeSession(db, sessionId, plan, writers());
}

/** Writes every passage of a plan with its checks, then marks it ready. */
export async function writeSession(
	db: Db,
	sessionId: string,
	plan: SessionPlan,
	{ model, lexicon }: Writers,
) {
	const known = vocabulary(db);
	const contents = await Promise.all(
		plan.passages.map(async (targets): Promise<PassageContent> => {
			const written = await writePassage({
				model,
				lexicon,
				vocabulary: known,
				targets,
			});
			// Checks are for reviews, so only the passage reviewing the word gets it.
			const checkLemma = targets.some(
				(t) => t.kind === "due" && t.lemma === plan.contextCheckLemma,
			)
				? plan.contextCheckLemma
				: null;
			const [wordChecks, contextCheck] = await Promise.all([
				writeWordChecks({
					model,
					lexicon,
					vocabulary: known,
					targets,
					tokens: written.tokens,
					sentences: written.sentences,
				}),
				checkLemma
					? writeContextCheck({
							model,
							lexicon,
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
			};
		}),
	);

	db.transaction((tx) => {
		contents.forEach((content, position) => {
			tx.insert(passages)
				.values({ id: crypto.randomUUID(), sessionId, position, content })
				.run();
		});
		tx.update(sessions)
			.set({ status: "ready" })
			.where(eq(sessions.id, sessionId))
			.run();
	});
}

/** A session row for a writer to fill in. */
export function createPreparingSession(db: Db, now: Date): string {
	const id = crypto.randomUUID();
	db.insert(sessions).values({ id, status: "preparing", createdAt: now }).run();
	return id;
}

function setStatus(
	db: Db,
	id: string,
	status: (typeof sessions.$inferSelect)["status"],
	error?: string,
) {
	db.update(sessions)
		.set({ status, error: error ?? null })
		.where(eq(sessions.id, id))
		.run();
}

export function getSession(db: Db, id: string) {
	const session = db.select().from(sessions).where(eq(sessions.id, id)).get();
	if (!session) return null;
	const rows = db
		.select()
		.from(passages)
		.where(eq(passages.sessionId, id))
		.orderBy(asc(passages.position))
		.all();
	return {
		id: session.id,
		status: session.status,
		passages: rows.map((p) => ({
			id: p.id,
			position: p.position,
			content: p.content,
			outcome: p.outcome,
			completed: p.completedAt !== null,
		})),
	};
}

/**
 * Grades a finished passage and schedules its words. Recording the same
 * passage twice is a no-op, so an offline retry cannot double-count.
 */
export function recordPassage(
	db: Db,
	passageId: string,
	outcome: PassageOutcome,
	now: Date,
	writers: () => Writers = defaultWriters,
) {
	const result = db.transaction((tx) => {
		const passage = tx
			.select()
			.from(passages)
			.where(eq(passages.id, passageId))
			.get();
		if (!passage) throw new Error("That passage no longer exists.");
		if (passage.completedAt) return { graded: [], sessionDone: false };

		const graded = gradePassage(
			passage.content.targets.map((t) => t.lemma),
			outcome,
		);
		applyGrades(tx, graded, passageId, now);
		tx.update(passages)
			.set({ outcome, completedAt: now })
			.where(eq(passages.id, passageId))
			.run();

		const remaining = tx
			.select({ id: passages.id })
			.from(passages)
			.where(
				and(
					eq(passages.sessionId, passage.sessionId),
					isNull(passages.completedAt),
				),
			)
			.all();
		const sessionDone = remaining.length === 0;
		if (sessionDone) {
			tx.update(sessions)
				.set({ status: "done", completedAt: now })
				.where(eq(sessions.id, passage.sessionId))
				.run();
		}
		return { graded, sessionDone };
	});

	if (result.sessionDone) ensureNextSession(db, now, writers);
	return result;
}
