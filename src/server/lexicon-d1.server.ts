import { inArray } from "drizzle-orm";
import { type Db, inChunks } from "#/db/client.server";
import { forms } from "#/db/schema";
import { FUNCTION_WORDS } from "#/domain/function-words";
import { createLexicon, type LexiconFor, lookupForms } from "#/domain/lexicon";
import { tokenise } from "#/domain/passage";

/**
 * The lemma list is too big to hold in a Worker's memory, so each text gets
 * a lexicon of just the rows its words could need.
 */
export function d1LexiconFor(db: Db): LexiconFor {
	return async (texts) => {
		const lookups = [
			...new Set(
				texts.flatMap((text) =>
					tokenise(text)
						.filter((segment) => segment.kind === "word")
						.flatMap((segment) => lookupForms(segment.text)),
				),
			),
		];
		const [pairs, lemmas] = await Promise.all([
			inChunks(lookups, (chunk) =>
				db
					.select({ lemma: forms.lemma, form: forms.form })
					.from(forms)
					.where(inArray(forms.form, chunk)),
			),
			// Whether a looked-up form is itself a lemma, as `casa` is.
			inChunks(lookups, (chunk) =>
				db
					.selectDistinct({ lemma: forms.lemma })
					.from(forms)
					.where(inArray(forms.lemma, chunk)),
			),
		]);
		return createLexicon(
			pairs.map((p) => [p.lemma, p.form]),
			[...FUNCTION_WORDS, ...lemmas.map((l) => l.lemma)],
		);
	};
}
