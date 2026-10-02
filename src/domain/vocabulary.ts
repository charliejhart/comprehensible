/**
 * What the learner is expected to understand: every word up to their seeded
 * frequency rank, plus every word FSRS is already scheduling.
 */
export type Vocabulary = {
	knownUpToRank: number;
	rankOf(lemma: string): number;
	isKnown(lemma: string): boolean;
	/**
	 * How likely the learner is to know a word: 1 for seeded words, FSRS's
	 * desired retention for scheduled words, 0 for anything else.
	 */
	recallOf(lemma: string): number;
	/** Scheduled words, which passages may reuse for extra exposure. */
	scheduled: readonly string[];
};

/** Enough to rebuild a vocabulary later: the seed and the scheduled words. */
export type VocabularySnapshot = { knownUpToRank: number; scheduled: string[] };

export function createVocabulary(input: {
	knownUpToRank: number;
	ranks: ReadonlyMap<string, number>;
	cardLemmas: Iterable<string>;
	/** FSRS's desired retention, used as every scheduled word's estimate. */
	cardRecall: number;
}): Vocabulary {
	const scheduled = [...input.cardLemmas];
	const cards = new Set(scheduled);
	const rankOf = (lemma: string) =>
		input.ranks.get(lemma) ?? Number.POSITIVE_INFINITY;
	const seeded = (lemma: string) => rankOf(lemma) <= input.knownUpToRank;
	return {
		knownUpToRank: input.knownUpToRank,
		rankOf,
		isKnown: (lemma) => cards.has(lemma) || seeded(lemma),
		// A card wins over the seed: a seeded word gets one by being looked up.
		recallOf: (lemma) =>
			cards.has(lemma) ? input.cardRecall : seeded(lemma) ? 1 : 0,
		scheduled,
	};
}
