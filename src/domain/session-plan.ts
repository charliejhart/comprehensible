import type { Target } from "./passage";

const PASSAGES = 3;
/** The shortest passage the writer is asked for. */
const MIN_PASSAGE_WORDS = 120;
/** Each new word appears at least this often in every passage. */
const NEW_WORD_REPEATS_PER_PASSAGE = 2;
/**
 * Readers manage with about 95% of words known when they have help
 * (Laufer & Ravenhorst-Kalovski 2010), and taps are that help. Only the
 * first passage holds new words that are still wholly unknown.
 */
const UNKNOWN_SHARE_WITH_HELP = 0.05;

export const SESSION = {
	passages: PASSAGES,
	/**
	 * How many target appearances a session holds (ADR 0003). Provisional:
	 * six due words per passage plus the most new words, until
	 * `mise run eval:capacity` measures how much a passage can carry.
	 */
	appearanceBudget: PASSAGES * 6 + 3 * NEW_WORD_REPEATS_PER_PASSAGE * PASSAGES,
	newWordRepeatsPerPassage: NEW_WORD_REPEATS_PER_PASSAGE,
	/** A new word's share of the budget: every repeat in every passage. */
	newWordAppearances: NEW_WORD_REPEATS_PER_PASSAGE * PASSAGES,
	/** As many new words as the first passage can carry and stay readable. */
	maxNewWords: Math.floor(
		(MIN_PASSAGE_WORDS * UNKNOWN_SHARE_WITH_HELP) /
			NEW_WORD_REPEATS_PER_PASSAGE,
	),
	/**
	 * The next session is written as soon as one ends, so it takes words due
	 * by the following day. FSRS copes with a review that comes a little early.
	 */
	dueLookaheadHours: 24,
	/** An unstarted session older than this is thrown away and rewritten. */
	staleAfterHours: 48,
	/** Due words tested in a fresh sentence, each in a different passage. */
	contextChecks: 2,
	/**
	 * The expected coverage a passage is revised towards, counting each
	 * scheduled word at the desired retention (ADR 0001).
	 */
	targetCoverage: 0.98,
	/** A passage still below this expected coverage after revisions is rejected. */
	minCoverage: 0.95,
	maxRepairs: 3,
} as const;

export type SessionPlan = {
	passages: Target[][];
	/**
	 * Due words checked at the end of their passage, chosen at random so the
	 * agreement between lookups and checks is not biased.
	 */
	contextCheckLemmas: string[];
};

/**
 * Due words take their room in the appearance budget first, because a
 * skipped review is forgetting the learner never sees. New words get what is
 * left, never more than the first passage can carry, and go in every passage
 * so they are met several times on their first day. Due words are dealt out
 * so each is read once (ADR 0003).
 */
export function planSession(input: {
	dueLemmas: readonly string[];
	newLemmas: readonly string[];
	random?: () => number;
}): SessionPlan {
	const random = input.random ?? Math.random;
	const due = input.dueLemmas.slice(0, SESSION.appearanceBudget);
	const room = SESSION.appearanceBudget - due.length;
	const fresh = input.newLemmas.slice(
		0,
		Math.min(
			SESSION.maxNewWords,
			Math.floor(room / SESSION.newWordAppearances),
		),
	);

	const passages: Target[][] = Array.from({ length: SESSION.passages }, () =>
		fresh.map((lemma) => ({ lemma, kind: "new" as const })),
	);
	due.forEach((lemma, i) => {
		passages[i % SESSION.passages].push({ lemma, kind: "due" });
	});

	// One check per passage at most, so pick passages first, then a word in each.
	const withDue = shuffled(
		passages.filter((targets) => targets.some((t) => t.kind === "due")),
		random,
	).slice(0, SESSION.contextChecks);
	const contextCheckLemmas = withDue.map((targets) => {
		const due = targets.filter((t) => t.kind === "due");
		return due[Math.floor(random() * due.length)].lemma;
	});

	return { passages, contextCheckLemmas };
}

/** A shuffled copy (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], random: () => number): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}
