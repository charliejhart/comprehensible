import type { Target } from "./passage";

export const SESSION = {
	passages: 3,
	newWords: 5,
	maxDueWords: 18,
	/**
	 * The next session is written as soon as one ends, so it takes words due
	 * by the following day. FSRS copes with a review that comes a little early.
	 */
	dueLookaheadHours: 24,
	/** An unstarted session older than this is thrown away and rewritten. */
	staleAfterHours: 48,
	/** Each new word appears at least this often in every passage. */
	newWordRepeatsPerPassage: 2,
	/**
	 * The expected coverage a passage is revised towards, counting each card
	 * at FSRS's target recall (docs/adr/0001-measured-expected-coverage.md).
	 */
	targetCoverage: 0.98,
	/** A passage still below this expected coverage after revisions is rejected. */
	minCoverage: 0.95,
	maxRepairs: 3,
} as const;

export type SessionPlan = {
	passages: Target[][];
	/** The due word checked at the end of its passage, if any are due. */
	contextCheckLemma: string | null;
};

/**
 * New words go in every passage so they are met several times on their first
 * day. Due words are dealt out so each is read once.
 */
export function planSession(input: {
	dueLemmas: readonly string[];
	newLemmas: readonly string[];
	random?: () => number;
}): SessionPlan {
	const random = input.random ?? Math.random;
	const due = input.dueLemmas.slice(0, SESSION.maxDueWords);
	const fresh = input.newLemmas.slice(0, SESSION.newWords);

	const passages: Target[][] = Array.from({ length: SESSION.passages }, () =>
		fresh.map((lemma) => ({ lemma, kind: "new" as const })),
	);
	due.forEach((lemma, i) => {
		passages[i % SESSION.passages].push({ lemma, kind: "due" });
	});

	const contextCheckLemma =
		due.length > 0 ? due[Math.floor(random() * due.length)] : null;

	return { passages, contextCheckLemma };
}
