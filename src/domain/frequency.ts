import type { Lexicon } from "./lexicon";

export type RankedLemma = { lemma: string; rank: number; isLemma: boolean };

/**
 * Ranks lemmas by how often their forms occur in subtitles.
 *
 * An ambiguous form's count is shared by evidence: each listed lemma is
 * weighted by its unambiguous forms, so `fue` leans to `ser` and `era` is not
 * handed to the rare verb `erar`. When the form is itself one of the lemmas
 * (`casa` against `casar`, `como` against `comer`), it competes with its own
 * count.
 */
export function rankLemmas(
	formCounts: Iterable<[form: string, count: number]>,
	lexicon: Lexicon,
): RankedLemma[] {
	const forms = [...formCounts]
		.filter(([form]) => /^\p{L}+$/u.test(form))
		.map(([form, count]) => ({ form, count, lemmas: lexicon.lemmasOf(form) }));

	const evidence = new Map<string, number>();
	for (const { lemmas, count } of forms) {
		if (lemmas.length === 1) {
			evidence.set(lemmas[0], (evidence.get(lemmas[0]) ?? 0) + count);
		}
	}

	const totals = new Map<string, number>();
	for (const { form, count, lemmas } of forms) {
		const weights = lemmas.map((lemma) =>
			lemma === form
				? Math.max(count, evidence.get(lemma) ?? 0)
				: (evidence.get(lemma) ?? 0) + 1,
		);
		const sum = weights.reduce((a, b) => a + b, 0);
		lemmas.forEach((lemma, i) => {
			totals.set(lemma, (totals.get(lemma) ?? 0) + (count * weights[i]) / sum);
		});
	}

	return [...totals]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))
		.map(([lemma], i) => ({
			lemma,
			rank: i + 1,
			isLemma: lexicon.isLemma(lemma),
		}));
}
