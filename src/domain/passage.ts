import { type Lexicon, normaliseForm } from "./lexicon";

/** A word the session is built around: introduced today, or due for review. */
export type Target = { lemma: string; kind: "new" | "due" };

export type Token =
	| {
			kind: "word";
			text: string;
			lemma: string;
			isName: boolean;
			sentence: number;
	  }
	| { kind: "gap"; text: string };

export type WordToken = Extract<Token, { kind: "word" }>;

/** The multiple-choice check shown when a word is tapped mid-reading. */
export type WordCheck = {
	lemma: string;
	options: string[];
	answer: number;
	explanation: string;
	english: string;
};

/**
 * The end-of-passage check: a fresh sentence whose context should not give
 * the meaning away. `revealing` records that the masked-answer test still
 * guessed it after retries.
 */
export type ContextCheck = {
	lemma: string;
	/** The word as it is written in the sentence. */
	form: string;
	sentence: string;
	options: string[];
	answer: number;
	revealing: boolean;
};

export type PassageContent = {
	title: string;
	tokens: Token[];
	sentences: string[];
	targets: Target[];
	wordChecks: Record<string, WordCheck>;
	contextCheck: ContextCheck | null;
	/** Absent on passages written before it was measured. */
	expectedCoverage?: number;
	/** Absent on passages written before themes and provenance were recorded. */
	theme?: string;
	provenance?: Provenance;
};

/** Which configuration wrote a passage, so outcomes can be compared by it. */
export type Provenance = {
	model: string;
	/** The exact version that answered, as the provider reported it. */
	resolvedModel: string | null;
	effort: string;
	promptVersion: string;
};

/** A word as the writer reported it, in reading order. */
export type WrittenWord = { form: string; lemma: string; isName: boolean };

const WORD = /\p{L}+/gu;
const SENTENCE_BREAK = /[.!?…]+["»”)]*(?:\s+|$)|\n+/u;

type Segment = { kind: "word" | "gap"; text: string; sentence: number };

/** Splits text into words and the gaps between them, keeping every character. */
export function tokenise(text: string): Segment[] {
	const segments: Segment[] = [];
	let sentence = 0;
	let last = 0;
	const pushGap = (gap: string) => {
		if (!gap) return;
		const brk = SENTENCE_BREAK.exec(gap);
		if (!brk) {
			segments.push({ kind: "gap", text: gap, sentence });
			return;
		}
		// `? ¿` closes one sentence and opens the next.
		const end = brk.index + brk[0].length;
		segments.push({ kind: "gap", text: gap.slice(0, end), sentence });
		sentence += 1;
		if (end < gap.length) {
			segments.push({ kind: "gap", text: gap.slice(end), sentence });
		}
	};
	for (const match of text.matchAll(WORD)) {
		pushGap(text.slice(last, match.index));
		segments.push({ kind: "word", text: match[0], sentence });
		last = match.index + match[0].length;
	}
	pushGap(text.slice(last));
	return segments;
}

/**
 * Attaches a lemma to every word. The writer's lemma is kept when the lexicon
 * allows it for that form; otherwise the most frequent candidate wins.
 */
export function lemmatise(
	text: string,
	written: WrittenWord[],
	lexicon: Lexicon,
	rankOf: (lemma: string) => number,
): { tokens: Token[]; sentences: string[] } {
	const segments = tokenise(text);
	const sentences: string[] = [];
	const names = new Set<string>();
	let cursor = 0;

	const tokens = segments.map((segment): Token => {
		sentences[segment.sentence] =
			(sentences[segment.sentence] ?? "") + segment.text;
		if (segment.kind === "gap") return { kind: "gap", text: segment.text };

		const form = normaliseForm(segment.text);
		const match = findWritten(written, cursor, form);
		if (match !== -1) cursor = match + 1;
		const reported = match === -1 ? undefined : written[match];

		const listed = lexicon.lemmasOf(form);
		const reportedLemma = reported ? normaliseForm(reported.lemma) : undefined;
		// The list misses uninflected words, so the form itself stays a
		// candidate, but only frequency can pick it over a listed lemma.
		const lemma =
			reportedLemma && reportedLemma !== form && listed.includes(reportedLemma)
				? reportedLemma
				: [...new Set([...listed, form])].sort(
						(a, b) => rankOf(a) - rankOf(b),
					)[0];

		// A name keeps its capital wherever it appears.
		const capitalised = segment.text[0] !== segment.text[0].toLowerCase();
		const isName = capitalised && (names.has(form) || !!reported?.isName);
		if (isName) names.add(form);
		return {
			kind: "word",
			text: segment.text,
			lemma,
			isName,
			sentence: segment.sentence,
		};
	});

	return { tokens, sentences: sentences.map((s) => s.trim()) };
}

function findWritten(written: WrittenWord[], from: number, form: string) {
	for (let i = from; i < Math.min(written.length, from + 4); i++) {
		if (normaliseForm(written[i].form) === form) return i;
	}
	return -1;
}

export function words(tokens: Token[]): WordToken[] {
	return tokens.filter((t): t is WordToken => t.kind === "word");
}

/** Words the learner is not expected to know, which the writer must replace. */
export function unknownWords(
	tokens: Token[],
	isAllowed: (lemma: string) => boolean,
): WordToken[] {
	return words(tokens).filter((w) => !w.isName && !isAllowed(w.lemma));
}

export function coverage(
	tokens: Token[],
	isAllowed: (lemma: string) => boolean,
): number {
	const readable = words(tokens).filter((w) => !w.isName);
	if (readable.length === 0) return 1;
	return 1 - unknownWords(tokens, isAllowed).length / readable.length;
}

/**
 * The share of a passage the learner can expect to know, weighting each word
 * by its recall. Names and the excluded words (today's new targets, which are
 * the deliberate unknowns) are left out. `costs` says which words lower it.
 */
export function expectedCoverage(
	tokens: Token[],
	recallOf: (lemma: string) => number,
	excluded: ReadonlySet<string>,
): { share: number; costs: Map<string, number> } {
	const counted = words(tokens).filter(
		(w) => !w.isName && !excluded.has(w.lemma),
	);
	const costs = new Map<string, number>();
	for (const w of counted) {
		const unknown = 1 - recallOf(w.lemma);
		if (unknown > 0) costs.set(w.lemma, (costs.get(w.lemma) ?? 0) + unknown);
	}
	const total = [...costs.values()].reduce((a, b) => a + b, 0);
	const share = counted.length === 0 ? 1 : 1 - total / counted.length;
	return { share, costs };
}

/** Targets that appear too rarely: new words need repeated exposure. */
export function missingTargets(
	tokens: Token[],
	targets: Target[],
	minNewOccurrences: number,
): Target[] {
	const counts = new Map<string, number>();
	for (const w of words(tokens)) {
		counts.set(w.lemma, (counts.get(w.lemma) ?? 0) + 1);
	}
	return targets.filter((t) => {
		const seen = counts.get(t.lemma) ?? 0;
		return t.kind === "new" ? seen < minNewOccurrences : seen < 1;
	});
}

/** The distinct lemmas a reader could tap, each with its first sentence. */
export function tappableLemmas(
	tokens: Token[],
	sentences: string[],
): Array<{ lemma: string; form: string; sentence: string }> {
	const seen = new Map<
		string,
		{ lemma: string; form: string; sentence: string }
	>();
	for (const w of words(tokens)) {
		if (w.isName || seen.has(w.lemma)) continue;
		seen.set(w.lemma, {
			lemma: w.lemma,
			form: w.text,
			sentence: sentences[w.sentence],
		});
	}
	return [...seen.values()];
}
