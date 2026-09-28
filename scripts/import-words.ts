/**
 * Fills the `words` table with lemmas ranked by SUBTLEX-ESP frequency.
 * Safe to re-run: it replaces the table's contents.
 */
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });
import { db } from "#/db/client.server";
import { words } from "#/db/schema";
import { rankLemmas } from "#/domain/frequency";
import { lexicon, subtlexCounts } from "#/server/lexicon.server";

const ranked = rankLemmas(subtlexCounts(), lexicon());

db().transaction((tx) => {
	tx.delete(words).run();
	for (let i = 0; i < ranked.length; i += 500) {
		tx.insert(words)
			.values(ranked.slice(i, i + 500))
			.run();
	}
});

console.log(`Imported ${ranked.length} lemmas.`);
console.log(
	"Most common:",
	ranked
		.slice(0, 20)
		.map((w) => w.lemma)
		.join(", "),
);
