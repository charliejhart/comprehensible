/**
 * Turns what happened while reading a passage into one FSRS grade per word.
 *
 * A lookup is strong evidence the word was not known, so any tapped word is
 * graded. Reading past a word is weak evidence it was known, so it only
 * counts for the passage's targets.
 */

export type Grade = "again" | "hard" | "good";

/** How a tap ended: picked the right meaning, the wrong one, or asked. */
export type TapOutcome = "correct" | "wrong" | "told";

export type PassageOutcome = {
	taps: Array<{ lemma: string; outcome: TapOutcome }>;
	contextCheck: { lemma: string; correct: boolean } | null;
};

export type GradeSource = "no-tap" | "tap" | "check";

export type GradedWord = {
	lemma: string;
	grade: Grade;
	source: GradeSource;
	/** What reading alone said, kept when a check overrides it. */
	readingGrade: Grade | null;
};

const TAP_GRADES: Record<TapOutcome, Grade> = {
	correct: "hard",
	wrong: "again",
	told: "again",
};

const SEVERITY: Record<Grade, number> = { good: 0, hard: 1, again: 2 };

function worse(a: Grade, b: Grade): Grade {
	return SEVERITY[a] >= SEVERITY[b] ? a : b;
}

export function gradePassage(
	targets: readonly string[],
	outcome: PassageOutcome,
): GradedWord[] {
	const reading = new Map<string, { grade: Grade; source: GradeSource }>();

	for (const lemma of targets) {
		reading.set(lemma, { grade: "good", source: "no-tap" });
	}
	for (const { lemma, outcome: tap } of outcome.taps) {
		const previous = reading.get(lemma);
		const grade =
			previous?.source === "tap"
				? worse(previous.grade, TAP_GRADES[tap])
				: TAP_GRADES[tap];
		reading.set(lemma, { grade, source: "tap" });
	}

	const graded: GradedWord[] = [...reading].map(([lemma, r]) => ({
		lemma,
		grade: r.grade,
		source: r.source,
		readingGrade: null,
	}));

	const check = outcome.contextCheck;
	if (!check) return graded;

	const checkGrade: Grade = check.correct ? "good" : "again";
	const existing = graded.find((g) => g.lemma === check.lemma);
	if (existing) {
		existing.readingGrade = existing.grade;
		existing.grade = checkGrade;
		existing.source = "check";
	} else {
		graded.push({
			lemma: check.lemma,
			grade: checkGrade,
			source: "check",
			readingGrade: null,
		});
	}
	return graded;
}
