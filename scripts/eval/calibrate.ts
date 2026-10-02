/**
 * Checks the judge against the learner (ADR 0002): the judge is trusted once
 * it agrees with blind human ratings at least 80% of the time.
 *
 *   mise run eval:calibrate -- export eval/runs/<run>.json
 *     writes eval/ratings/<run>.md to read and <run>.csv to fill in (y or n)
 *   mise run eval:calibrate -- score eval/runs/<run>.json
 *     compares the filled-in ratings with the judge's verdicts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { seeded } from "./cases";
import type { Run } from "./harness";
import { type Rating, agreement, POINTS } from "./ratings";
import { shuffled } from "#/domain/session-plan";

const [command, runFile] = process.argv.slice(2);
if (!runFile || !["export", "score"].includes(command)) {
	console.log("Usage: calibrate export|score eval/runs/<run>.json");
	process.exit(1);
}
const run: Run = JSON.parse(readFileSync(runFile, "utf8"));
const name = basename(runFile, ".json");
const csvFile = join("eval/ratings", `${name}.csv`);

if (command === "export") {
	// Shuffled and stripped of the judge's verdicts, so the rating is blind.
	const judged = shuffled(
		run.results.filter((r) => r.judgement),
		seeded(7),
	).slice(0, 20);
	mkdirSync("eval/ratings", { recursive: true });
	writeFileSync(
		join("eval/ratings", `${name}.md`),
		judged.map((r) => `## ${r.id}\n\n${r.text}\n`).join("\n"),
	);
	writeFileSync(
		csvFile,
		[`id,${POINTS.join(",")}`, ...judged.map((r) => `${r.id},,,`)].join("\n") + "\n",
	);
	console.log(
		`Read eval/ratings/${name}.md and mark each point y or n in ${csvFile}. Points: ${POINTS.join(", ")}.`,
	);
} else {
	// Only rows with every point marked y or n count; blanks are skipped.
	const ratings: Rating[] = readFileSync(csvFile, "utf8")
		.trim()
		.split("\n")
		.slice(1)
		.flatMap((line) => {
			const [id, ...cells] = line.split(",").map((c) => c.trim().toLowerCase());
			const marks = POINTS.map((_, i) => cells[i]);
			if (!marks.every((m) => m === "y" || m === "n")) return [];
			return [
				{
					id,
					marks: Object.fromEntries(
						POINTS.map((p, i) => [p, marks[i] === "y"]),
					) as Rating["marks"],
				},
			];
		});
	const result = agreement(run.results, ratings);
	console.log(
		`Agreement on ${result.compared} judgements: ${Math.round(result.rate * 100)}%. ${
			result.rate >= 0.8 ? "The judge can be trusted." : "Do not trust the judge yet; revise its rubric."
		}`,
	);
}
