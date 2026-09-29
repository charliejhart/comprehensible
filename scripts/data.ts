/**
 * The Spanish data files, read directly for scripts that run in Node. The
 * app itself reads the same data from D1, where `pnpm db:seed` puts it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { rankLemmas } from "#/domain/frequency";
import { createLexicon, type Lexicon } from "#/domain/lexicon";

function* tsvRows(name: string, skipHeader: boolean) {
	const lines = readFileSync(join("data", name), "utf8").split("\n");
	for (const line of lines.slice(skipHeader ? 1 : 0)) {
		if (!line) continue;
		const [a, b] = line.split("\t");
		yield [a, b] as [string, string];
	}
}

/** Lemma and form pairs from the lemma list. */
export function lemmaPairs(): Array<[lemma: string, form: string]> {
	return [...tsvRows("lemmatization-es.tsv", false)];
}

let shared: Lexicon | undefined;

export function lexicon(): Lexicon {
	shared ??= createLexicon(lemmaPairs());
	return shared;
}

/** SUBTLEX-ESP word forms with their counts. */
export function* subtlexCounts(): Generator<[string, number]> {
	for (const [word, count] of tsvRows("subtlex-esp.tsv", true)) {
		yield [word, Number(count)];
	}
}

/** Lemmas ranked by frequency, exactly as the seed writes them to D1. */
export function rankedLemmas() {
	return rankLemmas(subtlexCounts(), lexicon());
}
