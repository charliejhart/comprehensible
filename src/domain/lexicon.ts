import { FUNCTION_WORDS } from "./function-words";

/**
 * Spanish word forms mapped to their possible lemmas.
 *
 * The source list only records inflected forms, so a form that is itself a
 * lemma (`casa`, `como`) is always one of its own candidates.
 */
export interface Lexicon {
	/** Candidate lemmas for a surface form, in no particular order. Never empty. */
	lemmasOf(form: string): readonly string[];
	/** Whether the list has this word as a lemma, which names and noise are not. */
	isLemma(word: string): boolean;
}

const ENCLITICS = [
	"me",
	"te",
	"se",
	"nos",
	"os",
	"lo",
	"la",
	"los",
	"las",
	"le",
	"les",
];

// Longest first so `selo` is tried before `lo`.
const CLITIC_SUFFIXES = [
	...ENCLITICS.flatMap((first) => ENCLITICS.map((second) => first + second)),
	...ENCLITICS,
].sort((a, b) => b.length - a.length);

export function normaliseForm(form: string): string {
	return form.toLocaleLowerCase("es");
}

/** Drops the written accent that enclitics add for stress: `dá` → `da`. */
function stripStressAccent(stem: string): string {
	return stem
		.replace(/á/g, "a")
		.replace(/é/g, "e")
		.replace(/í/g, "i")
		.replace(/ó/g, "o")
		.replace(/ú/g, "u");
}

export function createLexicon(
	pairs: Iterable<[lemma: string, form: string]>,
	extraLemmas: Iterable<string> = FUNCTION_WORDS,
): Lexicon {
	const lemmasByForm = new Map<string, string[]>();
	const lemmas = new Set<string>(extraLemmas);

	for (const [rawLemma, rawForm] of pairs) {
		const lemma = normaliseForm(rawLemma);
		const form = normaliseForm(rawForm);
		lemmas.add(lemma);
		const existing = lemmasByForm.get(form);
		if (!existing) lemmasByForm.set(form, [lemma]);
		else if (!existing.includes(lemma)) existing.push(lemma);
	}

	function listed(form: string): readonly string[] {
		const found = lemmasByForm.get(form) ?? [];
		if (lemmas.has(form) && !found.includes(form)) return [...found, form];
		return found;
	}

	/** Verb forms with attached pronouns (`dámelo`, `sentaos`) are not listed. */
	function withoutClitics(form: string): readonly string[] {
		for (const suffix of CLITIC_SUFFIXES) {
			if (!form.endsWith(suffix) || form.length - suffix.length < 2) continue;
			const stem = form.slice(0, -suffix.length);
			const plain = stripStressAccent(stem);
			// `sentaos` ← `sentad`, `vámonos` ← `vamos`.
			for (const candidate of [stem, plain, `${plain}d`, `${plain}s`]) {
				const found = listed(candidate);
				if (found.length > 0) return found;
			}
		}
		return [];
	}

	return {
		lemmasOf(rawForm) {
			const form = normaliseForm(rawForm);
			const found = listed(form);
			if (found.length > 0) return found;
			const stripped = withoutClitics(form);
			return stripped.length > 0 ? stripped : [form];
		},
		isLemma(word) {
			return lemmas.has(normaliseForm(word));
		},
	};
}
