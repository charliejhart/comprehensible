/**
 * Measures how much a passage can carry (ADR 0003): writes generated cases
 * at rising numbers of due words per passage and finds the highest density
 * that still meets the quality threshold. The appearance budget is that
 * density across a session's passages, plus room for the most new words.
 *
 *   mise run eval:capacity
 *   mise run eval:capacity -- --densities 4,8,12 --per 5
 */
import { SESSION } from "#/domain/session-plan";
import { THEMES } from "#/server/writing/prompts.server";
import { generateCase } from "./cases";
import { deps, lemmasAbove, measureAll, parseArgs, saveRun } from "./harness";

const args = parseArgs(process.argv.slice(2));
const densities = (args.text("densities") ?? "4,8,12,16,20")
	.split(",")
	.map(Number);
const perDensity = Number(args.text("per") ?? 5);
const level = Number(args.text("level") ?? 1000);
const above = lemmasAbove(level);
const measureDeps = deps(args.configuration, { judge: true });

const passing: number[] = [];
for (const density of densities) {
	console.log(`\n${density} due words per passage`);
	const cases = Array.from({ length: perDensity }, (_, i) =>
		generateCase({
			id: `capacity-${density}-${i + 1}`,
			lemmasAboveKnown: above,
			knownUpToRank: level,
			dueWords: density,
			newWords: SESSION.maxNewWords,
			theme: THEMES[(density + i) % THEMES.length],
			seed: density * 100 + i,
		}),
	);
	const run = saveRun({
		label: `capacity-${density}-${args.configuration.model}-${args.configuration.effort}`,
		configuration: args.configuration,
		judged: true,
		results: await measureAll(cases, measureDeps),
	});
	if (run.verdict.pass) passing.push(density);
}

const capacity = Math.max(0, ...passing);
const budget =
	capacity * SESSION.passages + SESSION.maxNewWords * SESSION.newWordAppearances;
console.log(
	capacity === 0
		? "\nNo density met the threshold; fix the writing before setting a budget."
		: `\nCapacity: ${capacity} due words per passage. Appearance budget: ${capacity} × ${SESSION.passages} passages + ${SESSION.maxNewWords} new words × ${SESSION.newWordAppearances} appearances = ${budget}. Set SESSION.appearanceBudget to ${budget}.`,
);
