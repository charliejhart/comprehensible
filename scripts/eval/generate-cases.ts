/**
 * Writes the generated half of the eval set: learners at three levels, with
 * a session's worth of due and new words, each on a different theme.
 * Deterministic, so regenerating produces the same cases.
 *
 *   mise run eval:generate
 */
import { SESSION } from "#/domain/session-plan";
import { THEMES } from "#/server/writing/prompts.server";
import { generateCase, saveCase } from "./cases";
import { lemmasAbove } from "./harness";

const LEVELS = [1000, 2000, 3000];
const COUNT = 20;
/** About a session's worth of reviews in one passage at today's budget. */
const DUE_PER_PASSAGE = Math.floor(
	(SESSION.appearanceBudget - SESSION.maxNewWords * SESSION.newWordAppearances) /
		SESSION.passages,
);

const above = new Map(LEVELS.map((level) => [level, lemmasAbove(level)]));
for (let i = 0; i < COUNT; i++) {
	const level = LEVELS[i % LEVELS.length];
	const id = `level-${level}-${String(i + 1).padStart(2, "0")}`;
	saveCase(
		generateCase({
			id,
			lemmasAboveKnown: above.get(level) ?? [],
			knownUpToRank: level,
			dueWords: DUE_PER_PASSAGE,
			newWords: SESSION.maxNewWords,
			theme: THEMES[i % THEMES.length],
			seed: i + 1,
		}),
	);
}
console.log(`Wrote ${COUNT} generated cases to eval/cases/generated.`);
