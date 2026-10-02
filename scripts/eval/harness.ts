/**
 * Shared set-up for eval commands: the configuration under test, its
 * dependencies, and somewhere to keep each run.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { DESIRED_RETENTION } from "#/domain/scheduling";
import { openAiModel } from "#/server/llm.server";
import { PROMPT_VERSION } from "#/server/writing/prompts.server";
import { lexicon, rankedLemmas } from "../data";
import type { EvalCase } from "./cases";
import { seeded } from "./cases";
import { claudeGraders } from "./graders";
import { grammarProblems } from "./languagetool";
import { type CaseResult, type MeasureDeps, measureCase } from "./measure";
import { formatVerdict, type ThresholdVerdict, verdict } from "./threshold";

config({ path: [".env.local", ".env"], quiet: true });

/** What is being evaluated: the writer's model, version and effort. */
export type Configuration = { model: string; effort: string };

export function parseArgs(argv: string[]) {
	const flags = new Map<string, string | true>();
	for (let i = 0; i < argv.length; i++) {
		if (!argv[i].startsWith("--")) continue;
		const next = argv[i + 1];
		const value = next && !next.startsWith("--") ? next : true;
		flags.set(argv[i].slice(2), value);
		if (value !== true) i++;
	}
	const text = (name: string) => {
		const v = flags.get(name);
		return typeof v === "string" ? v : undefined;
	};
	return {
		configuration: {
			model: text("model") ?? process.env.OPENAI_MODEL ?? "gpt-5.6-luna",
			effort: text("effort") ?? process.env.OPENAI_REASONING_EFFORT ?? "high",
		} satisfies Configuration,
		text,
		has: (name: string) => flags.has(name),
	};
}

let ranks: Map<string, number> | undefined;

/** Real lemmas ranked above a learner's known rank, most frequent first. */
export function lemmasAbove(knownUpToRank: number): string[] {
	return rankedLemmas()
		.filter((w) => w.isLemma && w.rank > knownUpToRank)
		.map((w) => w.lemma);
}

export function deps(
	configuration: Configuration,
	options: { judge: boolean },
): MeasureDeps {
	ranks ??= new Map(rankedLemmas().map((w) => [w.lemma, w.rank]));
	return {
		model: openAiModel({
			apiKey: process.env.OPENAI_API_KEY,
			model: configuration.model,
			effort: configuration.effort,
		}),
		lexiconFor: async () => lexicon(),
		ranks,
		graders: options.judge ? claudeGraders : undefined,
		grammar: options.judge ? grammarProblems : undefined,
		random: seeded(1),
	};
}

/** Measures cases a few at a time, reporting progress as it goes. */
export async function measureAll(
	cases: EvalCase[],
	measureDeps: MeasureDeps,
	concurrency = 3,
): Promise<CaseResult[]> {
	const results: CaseResult[] = [];
	let next = 0;
	async function worker() {
		while (next < cases.length) {
			const testCase = cases[next++];
			const result = await measureCase(testCase, measureDeps);
			results.push(result);
			console.log(
				`${results.length}/${cases.length} ${testCase.id}${result.rejected ? " (rejected)" : ""}`,
			);
		}
	}
	await Promise.all(Array.from({ length: concurrency }, worker));
	return results.sort((a, b) => a.id.localeCompare(b.id));
}

export type Run = {
	label: string;
	configuration: Configuration;
	/** The prompts' fingerprint, as recorded on production passages. */
	promptVersion: string;
	desiredRetention: number;
	judged: boolean;
	results: CaseResult[];
	verdict: ThresholdVerdict;
};

export function saveRun(
	run: Omit<Run, "verdict" | "desiredRetention" | "promptVersion">,
): Run {
	const full: Run = {
		...run,
		promptVersion: PROMPT_VERSION,
		desiredRetention: DESIRED_RETENTION,
		verdict: verdict(run.results),
	};
	mkdirSync("eval/runs", { recursive: true });
	const file = join(
		"eval/runs",
		`${new Date().toISOString().replace(/[:.]/g, "-")}-${run.label}.json`,
	);
	writeFileSync(file, `${JSON.stringify(full, null, "\t")}\n`);
	console.log(`\n${formatVerdict(full.verdict)}\n\nSaved ${file}`);
	return full;
}
