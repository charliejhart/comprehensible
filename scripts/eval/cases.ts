/**
 * Eval test cases: the inputs to writing one passage. Real cases come from
 * the learner's sessions; generated ones cover situations real use has not
 * reached yet, such as dense reviews. The two are kept apart (ADR 0002).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Target } from "#/domain/passage";
import { shuffled } from "#/domain/session-plan";

export type CaseKind = "real" | "generated";

export type EvalCase = {
	id: string;
	kind: CaseKind;
	knownUpToRank: number;
	/** Words with cards when the passage was written. */
	scheduled: string[];
	targets: Target[];
	theme: string;
};

const CASES_DIR = "eval/cases";

export function loadCases(kind: CaseKind): EvalCase[] {
	const dir = join(CASES_DIR, kind);
	let files: string[];
	try {
		files = readdirSync(dir).filter((f) => f.endsWith(".json"));
	} catch {
		return [];
	}
	return files
		.sort()
		.map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as EvalCase);
}

export function saveCase(testCase: EvalCase) {
	const dir = join(CASES_DIR, testCase.kind);
	mkdirSync(dir, { recursive: true });
	writeFileSync(
		join(dir, `${testCase.id}.json`),
		`${JSON.stringify(testCase, null, "\t")}\n`,
	);
}

/** A deterministic random source, so generated cases can be regenerated exactly. */
export function seeded(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

/**
 * A learner who knows the `knownUpToRank` most frequent words and is
 * scheduling the next 300 real lemmas; due words are drawn from those, and
 * new words are the next unmet ones, as the session planner would pick them.
 */
export function generateCase(input: {
	id: string;
	/** Real lemmas ranked above `knownUpToRank`, most frequent first. */
	lemmasAboveKnown: readonly string[];
	knownUpToRank: number;
	dueWords: number;
	newWords: number;
	theme: string;
	seed: number;
}): EvalCase {
	const random = seeded(input.seed);
	const scheduled = input.lemmasAboveKnown.slice(0, 300);
	const due = shuffled(scheduled, random).slice(0, input.dueWords);
	const fresh = input.lemmasAboveKnown.slice(300, 300 + input.newWords);
	return {
		id: input.id,
		kind: "generated",
		knownUpToRank: input.knownUpToRank,
		scheduled,
		targets: [
			...fresh.map((lemma) => ({ lemma, kind: "new" as const })),
			...due.map((lemma) => ({ lemma, kind: "due" as const })),
		],
		theme: input.theme,
	};
}
