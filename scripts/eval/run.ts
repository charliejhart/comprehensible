/**
 * Runs the eval set against a configuration and says whether it meets the
 * quality threshold (ADR 0002).
 *
 *   mise run eval                                  # every case, judged
 *   mise run eval -- --set real --model gpt-5.6-luna --effort medium
 *   mise run eval -- --no-judge --limit 3          # code measures only, quick
 */
import { type CaseKind, loadCases } from "./cases";
import { deps, measureAll, parseArgs, saveRun } from "./harness";

const args = parseArgs(process.argv.slice(2));
const set = (args.text("set") ?? "all") as CaseKind | "all";
const judge = !args.has("no-judge");
const limit = Number(args.text("limit") ?? Number.POSITIVE_INFINITY);

const kinds: CaseKind[] = set === "all" ? ["real", "generated"] : [set];
const cases = kinds.flatMap(loadCases).slice(0, limit);
if (cases.length === 0) {
	console.log("No cases. Run `mise run eval:generate` or `mise run eval:pull` first.");
	process.exit(1);
}

console.log(
	`Evaluating ${args.configuration.model} at ${args.configuration.effort} effort on ${cases.length} ${set} cases${judge ? "" : " (not judged)"}.`,
);
const results = await measureAll(cases, deps(args.configuration, { judge }));
saveRun({
	label: args.text("label") ?? `${set}-${args.configuration.model}-${args.configuration.effort}`,
	configuration: args.configuration,
	judged: judge,
	results,
});
