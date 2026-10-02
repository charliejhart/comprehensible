import type { Judgement } from "./graders";
import type { CaseResult } from "./measure";

export const POINTS = ["natural", "coherent", "targetsNatural"] as const;
export type Point = (typeof POINTS)[number];

/** The learner's blind pass or fail on each judged point of one passage. */
export type Rating = { id: string; marks: Record<Point, boolean> };

/** How often the judge's verdicts match the learner's, point by point. */
export function agreement(
	results: CaseResult[],
	ratings: Rating[],
): { rate: number; compared: number } {
	const judged = new Map(
		results.flatMap((r) =>
			r.judgement ? [[r.id, r.judgement] as [string, Judgement]] : [],
		),
	);
	let compared = 0;
	let agreed = 0;
	for (const rating of ratings) {
		const judgement = judged.get(rating.id);
		if (!judgement) continue;
		for (const point of POINTS) {
			compared++;
			if (judgement[point].pass === rating.marks[point]) agreed++;
		}
	}
	return { rate: compared === 0 ? 0 : agreed / compared, compared };
}
