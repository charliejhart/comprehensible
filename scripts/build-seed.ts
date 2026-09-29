/**
 * Writes the SQL that fills D1's `words` and `forms` tables, for
 * `wrangler d1 execute`. Re-running replaces both tables' contents.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { normaliseForm } from "#/domain/lexicon";
import { lemmaPairs, rankedLemmas } from "./data";

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** Multi-row inserts, kept well under D1's statement size limit. */
function inserts(table: string, columns: string, rows: string[]): string {
	const statements = [`DELETE FROM ${table};`];
	for (let i = 0; i < rows.length; i += 500) {
		statements.push(
			`INSERT INTO ${table} (${columns}) VALUES ${rows.slice(i, i + 500).join(",")};`,
		);
	}
	return `${statements.join("\n")}\n`;
}

const ranked = rankedLemmas();
const pairs = new Set(
	lemmaPairs().map(
		([lemma, form]) => `(${quote(normaliseForm(form))},${quote(normaliseForm(lemma))})`,
	),
);

mkdirSync(".wrangler/seed", { recursive: true });
writeFileSync(
	".wrangler/seed/words.sql",
	inserts(
		"words",
		"lemma, rank, is_lemma",
		ranked.map((w) => `(${quote(w.lemma)},${w.rank},${w.isLemma ? 1 : 0})`),
	),
);
writeFileSync(
	".wrangler/seed/forms.sql",
	inserts("forms", "form, lemma", [...pairs]),
);
console.log(`Wrote ${ranked.length} lemmas and ${pairs.size} forms.`);
