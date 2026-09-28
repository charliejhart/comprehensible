/**
 * What the learner is expected to understand: every word up to their seeded
 * frequency rank, plus every word FSRS is already scheduling.
 */
export type Vocabulary = {
	knownUpToRank: number;
	rankOf(lemma: string): number;
	isKnown(lemma: string): boolean;
	/** Words with cards, which passages may reuse for extra exposure. */
	learning: readonly string[];
};

export function createVocabulary(input: {
	knownUpToRank: number;
	ranks: ReadonlyMap<string, number>;
	cardLemmas: Iterable<string>;
}): Vocabulary {
	const learning = [...input.cardLemmas];
	const cards = new Set(learning);
	const rankOf = (lemma: string) =>
		input.ranks.get(lemma) ?? Number.POSITIVE_INFINITY;
	return {
		knownUpToRank: input.knownUpToRank,
		rankOf,
		isKnown: (lemma) =>
			cards.has(lemma) || rankOf(lemma) <= input.knownUpToRank,
		learning,
	};
}
