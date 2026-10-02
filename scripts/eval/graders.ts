/**
 * What the eval asks a model: the judged points, which only a reader can
 * assess, and the solver questions, which turn "is this check any good?" into
 * probabilities. Swappable so tests can stand in for Claude.
 */
import { z } from "zod";
import type { Target } from "#/domain/passage";
import { askClaude } from "./claude";

export type Verdict = { pass: boolean; reason: string };

export type Judgement = {
	natural: Verdict;
	coherent: Verdict;
	targetsNatural: Verdict;
};

export interface Graders {
	judgePassage(text: string, targets: Target[]): Promise<Judgement>;
	/** Probability the solver gives each option, in order. */
	choose(question: string, options: string[]): Promise<number[]>;
}

const verdict = z.object({ pass: z.boolean(), reason: z.string() });

const JUDGE_SYSTEM = `You review short reading passages written for an adult learning Spanish from Spain. Judge each point strictly and independently, pass or fail, with a one-sentence reason. A pass means a careful native speaker from Spain would have no complaint.`;

const SOLVER_SYSTEM = `You answer multiple-choice questions about Spanish. Give the probability that each option is the right answer; the probabilities must add up to 1. If the question does not give you enough to tell, spread the probability evenly rather than guessing.`;

export const claudeGraders: Graders = {
	async judgePassage(text, targets) {
		return askClaude(
			z.object({
				natural: verdict,
				coherent: verdict,
				targetsNatural: verdict,
			}),
			JUDGE_SYSTEM,
			[
				`Passage:\n${text}`,
				`Target words the writer had to include: ${targets.map((t) => t.lemma).join(", ")}`,
				"Points:",
				"- natural: natural, error-free European Spanish.",
				"- coherent: a coherent piece of writing that makes sense from start to finish.",
				"- targetsNatural: every target word is used naturally, not crammed in or used oddly.",
			].join("\n\n"),
		);
	},
	async choose(question, options) {
		const { probabilities } = await askClaude(
			z.object({ probabilities: z.array(z.number()) }),
			SOLVER_SYSTEM,
			[question, ...options.map((o, i) => `${i}. ${o}`)].join("\n"),
		);
		return normalise(probabilities, options.length);
	},
};

/** Probabilities padded or trimmed to the options, scaled to sum to 1. */
function normalise(probabilities: number[], length: number): number[] {
	const fitted = Array.from({ length }, (_, i) =>
		Math.max(0, probabilities[i] ?? 0),
	);
	const sum = fitted.reduce((a, b) => a + b, 0);
	return sum === 0 ? fitted.map(() => 1 / length) : fitted.map((p) => p / sum);
}

/** The questions each solver measure asks. */
export const SOLVER_QUESTIONS = {
	/** With the word and its sentence: a good check is easy for someone who knows it. */
	answerability: (word: string, sentence: string) =>
		`In this sentence, what does "${word}" mean?\n\n${sentence}`,
	/** Options alone: a good check gives nothing away without the word. */
	guessability: () =>
		"One of these is the meaning of a Spanish word you have not been shown. Which is it?",
	/** The word hidden: a good context check needs the word, not the sentence. */
	revealing: (masked: string) =>
		`A word in this sentence has been hidden as "____". What does the hidden word mean?\n\n${masked}`,
};
