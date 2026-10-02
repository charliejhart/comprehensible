import { describe, expect, it } from "vitest";
import type { CaseResult } from "./measure";
import { agreement } from "./ratings";
import { verdict } from "./threshold";

const pass = { pass: true, reason: "" };
const fail = { pass: false, reason: "Stilted." };

function result(overrides: Partial<CaseResult> = {}): CaseResult {
	return {
		id: "c",
		kind: "generated",
		dueWords: 6,
		text: "…",
		rejected: null,
		passageAttempts: 1,
		coverage: 0.99,
		missingTargets: [],
		grammarProblems: [],
		checks: { total: 10, withinVocabulary: 10 },
		answerability: [0.95],
		guessability: [0.25],
		revealing: 0.3,
		judgement: { natural: pass, coherent: pass, targetsNatural: pass },
		...overrides,
	};
}

describe("verdict", () => {
	it("passes when every measure is within its limit", () => {
		expect(verdict(Array.from({ length: 10 }, () => result())).pass).toBe(true);
	});

	it("fails when more than 10% of passages fail a judged point", () => {
		const results = [
			...Array.from({ length: 8 }, () => result()),
			result({ judgement: { natural: fail, coherent: pass, targetsNatural: pass } }),
			result({ judgement: { natural: pass, coherent: pass, targetsNatural: fail } }),
		];
		const failed = verdict(results).measures.filter((m) => !m.pass);
		expect(failed.map((m) => m.name)).toEqual(["Passes every judged point"]);
	});

	it("fails a measure that could not be measured, such as an unjudged run", () => {
		const v = verdict([result({ judgement: null, answerability: [] })]);
		expect(v.pass).toBe(false);
		expect(v.measures.find((m) => m.name === "Answerable")?.value).toBeNull();
	});
});

describe("agreement", () => {
	it("compares the judge with the learner point by point", () => {
		const results = [
			result({ id: "a" }),
			result({ id: "b", judgement: { natural: fail, coherent: pass, targetsNatural: pass } }),
		];
		const marks = { natural: true, coherent: true, targetsNatural: true };
		expect(
			agreement(results, [
				{ id: "a", marks },
				{ id: "b", marks },
			]),
		).toEqual({ rate: 5 / 6, compared: 6 });
	});
});
