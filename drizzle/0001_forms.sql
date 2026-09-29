CREATE TABLE `forms` (
	`form` text NOT NULL,
	`lemma` text NOT NULL,
	PRIMARY KEY(`form`, `lemma`)
);
--> statement-breakpoint
CREATE INDEX `forms_lemma` ON `forms` (`lemma`);