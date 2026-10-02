import {
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
} from "drizzle-orm/sqlite-core";
import type { Grade, GradeSource, PassageOutcome } from "#/domain/grading";
import type { PassageContent } from "#/domain/passage";
import type { Card, ReviewLog } from "#/domain/scheduling";
import type { VocabularySnapshot } from "#/domain/vocabulary";

const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });

/** The single learner. Every word ranked at or above `knownUpToRank` is known. */
export const learner = sqliteTable("learner", {
	id: integer().primaryKey(),
	knownUpToRank: integer("known_up_to_rank").notNull(),
	createdAt: timestamp("created_at").notNull(),
});

/** Lemmas ranked by SUBTLEX-ESP frequency. */
export const words = sqliteTable(
	"words",
	{
		lemma: text().primaryKey(),
		rank: integer().notNull(),
		/**
		 * False for names, noise and leftover inflected forms. Only true lemmas
		 * are introduced as new words.
		 */
		isLemma: integer("is_lemma", { mode: "boolean" }).notNull(),
	},
	(t) => [index("words_rank").on(t.rank)],
);

/** The Spanish lemma list: every inflected form with each lemma it can have. */
export const forms = sqliteTable(
	"forms",
	{
		form: text().notNull(),
		lemma: text().notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.form, t.lemma] }),
		index("forms_lemma").on(t.lemma),
	],
);

/** A word FSRS is scheduling: introduced by a session, or looked up. */
export const cards = sqliteTable(
	"cards",
	{
		lemma: text().primaryKey(),
		fsrs: text({ mode: "json" }).$type<Card>().notNull(),
		due: timestamp("due").notNull(),
		createdAt: timestamp("created_at").notNull(),
	},
	(t) => [index("cards_due").on(t.due)],
);

export const sessionStatuses = [
	"preparing",
	"ready",
	"done",
	"failed",
	"expired",
] as const;
export type SessionStatus = (typeof sessionStatuses)[number];

export const sessions = sqliteTable("sessions", {
	id: text().primaryKey(),
	status: text({ enum: sessionStatuses }).notNull(),
	error: text(),
	createdAt: timestamp("created_at").notNull(),
	completedAt: timestamp("completed_at"),
	/**
	 * What the learner knew when the session was written, so any of its
	 * passages can be replayed as an eval case.
	 */
	vocabulary: text({ mode: "json" }).$type<VocabularySnapshot>(),
});

export const passages = sqliteTable(
	"passages",
	{
		id: text().primaryKey(),
		sessionId: text("session_id")
			.notNull()
			.references(() => sessions.id),
		position: integer().notNull(),
		content: text({ mode: "json" }).$type<PassageContent>().notNull(),
		/** What the reader did, kept raw so grades can be re-derived. */
		outcome: text({ mode: "json" }).$type<PassageOutcome>(),
		completedAt: timestamp("completed_at"),
		/** The learner's thumbs up or down; a down makes it an eval case. */
		rating: text({ enum: ["up", "down"] }),
	},
	(t) => [index("passages_session").on(t.sessionId)],
);

const grades = ["again", "hard", "good"] as const;

export const reviews = sqliteTable(
	"reviews",
	{
		id: integer().primaryKey({ autoIncrement: true }),
		lemma: text().notNull(),
		passageId: text("passage_id")
			.notNull()
			.references(() => passages.id),
		grade: text({ enum: grades }).$type<Grade>().notNull(),
		source: text({ enum: ["no-tap", "tap", "check"] })
			.$type<GradeSource>()
			.notNull(),
		readingGrade: text("reading_grade", { enum: grades }).$type<Grade>(),
		/** FSRS state before this review, to tell reviews from introductions. */
		stateBefore: integer("state_before").notNull(),
		log: text({ mode: "json" }).$type<ReviewLog>().notNull(),
		reviewedAt: timestamp("reviewed_at").notNull(),
	},
	(t) => [index("reviews_lemma").on(t.lemma)],
);
