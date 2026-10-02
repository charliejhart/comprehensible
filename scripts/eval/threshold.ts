/**
 * The quality threshold a configuration must meet (ADR 0002): every measure
 * within its limit, and at least 90% of passages passing every judged point.
 * The 90% judged figure was agreed; the other limits are starting values,
 * to be tightened as the eval set grows.
 */
import { SESSION } from "#/domain/session-plan";
import type { CaseResult } from "./measure";

export type Measure = {
	name: string;
	/** The share that met the per-item condition, or null if nothing was measured. */
	value: number | null;
	limit: string;
	count: number;
	pass: boolean;
};

export type ThresholdVerdict = { pass: boolean; measures: Measure[] };

function share<T>(
	items: T[],
	ok: (item: T) => boolean,
): { value: number | null; count: number } {
	if (items.length === 0) return { value: null, count: 0 };
	return { value: items.filter(ok).length / items.length, count: items.length };
}

function atLeast(
	name: string,
	measured: { value: number | null; count: number },
	min: number,
	condition: string,
): Measure {
	return {
		name,
		...measured,
		limit: `${condition}: at least ${Math.round(min * 100)}%`,
		pass: measured.value !== null && measured.value >= min,
	};
}

export function verdict(results: CaseResult[]): ThresholdVerdict {
	const written = results.filter((r) => !r.rejected);
	const checks = written.flatMap((r) =>
		Array.from({ length: r.checks.total }, (_, i) => i < r.checks.withinVocabulary),
	);
	const answerability = written.flatMap((r) => r.answerability);
	const guessability = written.flatMap((r) => r.guessability);
	const revealing = written.flatMap((r) =>
		r.revealing === null ? [] : [r.revealing],
	);
	const judged = results.filter((r) => r.rejected || r.judgement);

	const measures: Measure[] = [
		atLeast("Written without rejection", share(results, (r) => !r.rejected), 0.95, "passages"),
		atLeast("All targets present", share(written, (r) => r.missingTargets.length === 0), 0.95, "passages"),
		atLeast(
			"Expected coverage reached",
			share(written, (r) => (r.coverage ?? 0) >= SESSION.targetCoverage),
			0.9,
			`passages at ${Math.round(SESSION.targetCoverage * 100)}% or more`,
		),
		atLeast("Checks within vocabulary", share(checks, (ok) => ok), 0.95, "checks"),
		atLeast("No spelling or grammar problems", share(written, (r) => r.grammarProblems.length === 0), 0.9, "passages"),
		atLeast("Answerable", share(answerability, (p) => p >= 0.8), 0.9, "checks the solver gets right with at least 80%"),
		atLeast("Not guessable from the options", share(guessability, (p) => p <= 0.5), 0.9, "checks at 50% or less"),
		atLeast("Context check not given away", share(revealing, (p) => p <= 0.5), 0.8, "context checks at 50% or less"),
		atLeast(
			"Passes every judged point",
			share(judged, (r) =>
				Boolean(
					r.judgement &&
						r.judgement.natural.pass &&
						r.judgement.coherent.pass &&
						r.judgement.targetsNatural.pass,
				),
			),
			0.9,
			"passages",
		),
	];
	return { pass: measures.every((m) => m.pass), measures };
}

export function formatVerdict(v: ThresholdVerdict): string {
	const rows = v.measures.map((m) => {
		const value = m.value === null ? "not measured" : `${Math.round(m.value * 100)}%`;
		return `${m.pass ? "PASS" : "FAIL"}  ${m.name}: ${value} of ${m.count} (${m.limit})`;
	});
	return [...rows, "", v.pass ? "Meets the threshold." : "Does not meet the threshold."].join("\n");
}
