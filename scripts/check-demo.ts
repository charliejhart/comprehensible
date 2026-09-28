/**
 * Checks the demo fixture against the rules real sessions follow: passages,
 * tap checks and the context check may only use known words plus the words
 * each is allowed. Prints what fails; exits non-zero if anything does.
 *
 *   pnpm tsx scripts/check-demo.ts
 */
import { readFileSync } from "node:fs";
import { config } from "dotenv";
import { db } from "#/db/client.server";
import { words as wordsTable } from "#/db/schema";
import {
	coverage,
	lemmatise,
	type Token,
	unknownWords,
	type WrittenWord,
	words,
} from "#/domain/passage";
import { createVocabulary } from "#/domain/vocabulary";
import { lexicon } from "#/server/lexicon.server";

config({ path: [".env.local", ".env"], quiet: true });

type Fixture = {
	knownUpToRank: number;
	passages: Array<{
		targets: string[];
		title: string;
		text: string;
		words: WrittenWord[];
		contextCheck: {
			lemma: string;
			sentence: string;
			words: WrittenWord[];
			meaning: string;
			distractors: string[];
		} | null;
	}>;
	wordChecks: Array<{
		lemma: string;
		meaning: string;
		distractors: string[];
		explanation: string;
	}>;
};

const fixture: Fixture = JSON.parse(
	readFileSync("scripts/fixtures/demo-session.json", "utf8"),
);
const vocabulary = createVocabulary({
	knownUpToRank: fixture.knownUpToRank,
	ranks: new Map(
		db()
			.select({ lemma: wordsTable.lemma, rank: wordsTable.rank })
			.from(wordsTable)
			.all()
			.map((w) => [w.lemma, w.rank]),
	),
	cardLemmas: [],
});

const tokensOf = (text: string, written: WrittenWord[] = []): Token[] =>
	lemmatise(text, written, lexicon(), vocabulary.rankOf).tokens;

function unknownIn(
	text: string,
	extra: Iterable<string>,
	written?: WrittenWord[],
) {
	const also = new Set(extra);
	const allowed = (l: string) => also.has(l) || vocabulary.isKnown(l);
	return [
		...new Set(
			unknownWords(tokensOf(text, written), allowed).map((w) =>
				w.text.toLocaleLowerCase("es"),
			),
		),
	];
}

const failures: string[] = [];

const names = new Set<string>();
const targets = new Set<string>();
for (const [i, passage] of fixture.passages.entries()) {
	const tokens = tokensOf(passage.text, passage.words);
	for (const w of words(tokens)) if (w.isName) names.add(w.lemma);
	for (const t of passage.targets) targets.add(t);
	const allowed = (l: string) =>
		passage.targets.includes(l) || vocabulary.isKnown(l);
	const share = coverage(tokens, allowed);
	if (share < 1) {
		failures.push(
			`Passage ${i + 1} is ${Math.round(share * 100)}% known: ${unknownIn(passage.text, passage.targets, passage.words).join(", ")}`,
		);
	}
	const title = unknownIn(passage.title, passage.targets);
	if (title.length > 0) {
		failures.push(`Passage ${i + 1}'s title: ${title.join(", ")}`);
	}
}

const checkAllowed = [...targets, ...names];
for (const check of fixture.wordChecks) {
	const parts: Array<[string, string, string[]]> = [
		["meaning", check.meaning, checkAllowed],
		...check.distractors.map(
			(d, i) => [`wrong meaning ${i + 1}`, d, checkAllowed] as [string, string, string[]],
		),
		["explanation", check.explanation, [...checkAllowed, check.lemma]],
	];
	for (const [part, text, extra] of parts) {
		const unknown = unknownIn(text, extra);
		if (unknown.length > 0) {
			failures.push(`Check "${check.lemma}", ${part}: ${unknown.join(", ")}`);
		}
	}
	if (check.distractors.length !== 3) {
		failures.push(`Check "${check.lemma}" needs exactly three wrong meanings.`);
	}
	const options = [check.meaning, ...check.distractors].map((o) =>
		o.trim().toLocaleLowerCase("es"),
	);
	if (new Set(options).size !== options.length) {
		failures.push(`Check "${check.lemma}" repeats an option.`);
	}
}

for (const passage of fixture.passages) {
	const context = passage.contextCheck;
	if (!context) continue;
	const allowed = [context.lemma];
	for (const [part, text, written] of [
		["sentence", context.sentence, context.words],
		["meaning", context.meaning, undefined],
		...context.distractors.map((d, i) => [`wrong meaning ${i + 1}`, d, undefined]),
	] as Array<[string, string, WrittenWord[] | undefined]>) {
		const unknown = unknownIn(text, allowed, written);
		if (unknown.length > 0) {
			failures.push(`Context check, ${part}: ${unknown.join(", ")}`);
		}
	}
}

console.log(
	failures.length === 0
		? `All clear: ${fixture.wordChecks.length} checks keep to known words.`
		: `${failures.length} problems:\n${failures.join("\n")}`,
);
process.exit(failures.length === 0 ? 0 : 1);
