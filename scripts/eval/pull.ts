/**
 * Freezes real passages as eval cases (ADR 0002): every passage given a
 * thumbs down, plus the most recent other passages read. Only passages from
 * sessions that recorded the learner's vocabulary can be replayed.
 *
 *   mise run eval:pull                  # from the deployed database
 *   mise run eval:pull -- --local --recent 20
 */
import { execFileSync } from "node:child_process";
import type { Target } from "#/domain/passage";
import type { VocabularySnapshot } from "#/domain/vocabulary";
import { type EvalCase, saveCase } from "./cases";
import { parseArgs } from "./harness";

type Row = {
	id: string;
	rating: string | null;
	targets: string;
	theme: string | null;
	vocabulary: string;
};

const args = parseArgs(process.argv.slice(2));
const where = args.has("local") ? "--local" : "--remote";
const recent = Number(args.text("recent") ?? 10);

function query(sql: string): Row[] {
	const output = execFileSync(
		"wrangler",
		["d1", "execute", "DB", where, "--json", "--command", sql],
		{ encoding: "utf8" },
	);
	return JSON.parse(output.slice(output.indexOf("[")))[0].results;
}

const columns = `p.id, p.rating, json_extract(p.content, '$.targets') AS targets,
	json_extract(p.content, '$.theme') AS theme, s.vocabulary
	FROM passages p JOIN sessions s ON s.id = p.session_id
	WHERE s.vocabulary IS NOT NULL`;
const rows = [
	...query(`SELECT ${columns} AND p.rating = 'down'`),
	...query(
		`SELECT ${columns} AND p.completed_at IS NOT NULL AND (p.rating IS NULL OR p.rating != 'down')
		ORDER BY p.completed_at DESC LIMIT ${recent}`,
	),
];

for (const row of rows) {
	const vocabulary: VocabularySnapshot = JSON.parse(row.vocabulary);
	const testCase: EvalCase = {
		id: `${row.rating === "down" ? "down" : "read"}-${row.id.slice(0, 8)}`,
		kind: "real",
		knownUpToRank: vocabulary.knownUpToRank,
		scheduled: vocabulary.scheduled,
		targets: JSON.parse(row.targets) as Target[],
		theme: row.theme ?? "anything",
	};
	saveCase(testCase);
}
console.log(
	`Saved ${rows.length} real cases to eval/cases/real (${rows.filter((r) => r.rating === "down").length} thumbs down).`,
);
