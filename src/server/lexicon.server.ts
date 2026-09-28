import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createLexicon, type Lexicon } from "#/domain/lexicon";

function dataFile(name: string): string {
	return join(process.env.DATA_DIR ?? join(process.cwd(), "data"), name);
}

function* tsvRows(name: string, skipHeader: boolean) {
	const lines = readFileSync(dataFile(name), "utf8").split("\n");
	for (const line of lines.slice(skipHeader ? 1 : 0)) {
		if (!line) continue;
		const [a, b] = line.split("\t");
		yield [a, b] as [string, string];
	}
}

let shared: Lexicon | undefined;

/** The Spanish form-to-lemma list, loaded once per process. */
export function lexicon(): Lexicon {
	shared ??= createLexicon(tsvRows("lemmatization-es.tsv", false));
	return shared;
}

/** SUBTLEX-ESP word forms with their counts. */
export function* subtlexCounts(): Generator<[string, number]> {
	for (const [word, count] of tsvRows("subtlex-esp.tsv", true)) {
		yield [word, Number(count)];
	}
}
