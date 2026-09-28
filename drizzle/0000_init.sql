CREATE TABLE `cards` (
	`lemma` text PRIMARY KEY NOT NULL,
	`fsrs` text NOT NULL,
	`due` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `cards_due` ON `cards` (`due`);--> statement-breakpoint
CREATE TABLE `learner` (
	`id` integer PRIMARY KEY NOT NULL,
	`known_up_to_rank` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `passages` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`position` integer NOT NULL,
	`content` text NOT NULL,
	`outcome` text,
	`completed_at` integer,
	FOREIGN KEY (`session_id`) REFERENCES `sessions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `passages_session` ON `passages` (`session_id`);--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`lemma` text NOT NULL,
	`passage_id` text NOT NULL,
	`grade` text NOT NULL,
	`source` text NOT NULL,
	`reading_grade` text,
	`state_before` integer NOT NULL,
	`log` text NOT NULL,
	`reviewed_at` integer NOT NULL,
	FOREIGN KEY (`passage_id`) REFERENCES `passages`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `reviews_lemma` ON `reviews` (`lemma`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`status` text NOT NULL,
	`error` text,
	`created_at` integer NOT NULL,
	`completed_at` integer
);
--> statement-breakpoint
CREATE TABLE `words` (
	`lemma` text PRIMARY KEY NOT NULL,
	`rank` integer NOT NULL,
	`is_lemma` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `words_rank` ON `words` (`rank`);