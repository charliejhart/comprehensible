/**
 * Runs one test case through Leer's own writers and measures the result:
 * counted in code where possible, then the solver questions, then the judge.
 */
import type { LexiconFor } from "#/domain/lexicon";
import {
	lemmatise,
	missingTargets,
	tappableLemmas,
	unknownWords,
	type WordCheck,
	words,
} from "#/domain/passage";
import { DESIRED_RETENTION } from "#/domain/scheduling";
import { SESSION, shuffled } from "#/domain/session-plan";
import { createVocabulary } from "#/domain/vocabulary";
import type { LanguageModel } from "#/server/llm.server";
import { writeContextCheck, writeWordChecks } from "#/server/writing/checks.server";
import { writePassage } from "#/server/writing/passage.server";
import type { EvalCase } from "./cases";
import { type Graders, type Judgement, SOLVER_QUESTIONS } from "./graders";

/** Checks per passage put to the solver; the rest are only counted. */
const SOLVER_SAMPLE = 6;

export type CaseResult = {
	id: string;
	kind: EvalCase["kind"];
	dueWords: number;
	text: string;
	/** Why the writer gave up, if it did. */
	rejected: string | null;
	passageAttempts: number;
	coverage: number | null;
	missingTargets: string[];
	grammarProblems: string[];
	checks: { total: number; withinVocabulary: number };
	/** The solver's probability for the right meaning, per sampled check. */
	answerability: number[];
	guessability: number[];
	/** The solver's probability for the right meaning with the word hidden. */
	revealing: number | null;
	judgement: Judgement | null;
};

export type MeasureDeps = {
	model: LanguageModel;
	lexiconFor: LexiconFor;
	ranks: ReadonlyMap<string, number>;
	/** Absent for a code-only run. */
	graders?: Graders;
	grammar?: (text: string) => Promise<string[]>;
	random: () => number;
};

export async function measureCase(
	testCase: EvalCase,
	deps: MeasureDeps,
): Promise<CaseResult> {
	const vocabulary = createVocabulary({
		knownUpToRank: testCase.knownUpToRank,
		ranks: deps.ranks,
		cardLemmas: testCase.scheduled,
		cardRecall: DESIRED_RETENTION,
	});
	const { model, passageAttempts } = countingPassages(deps.model);
	const due = testCase.targets.filter((t) => t.kind === "due");
	const base = {
		id: testCase.id,
		kind: testCase.kind,
		dueWords: due.length,
	};

	let written: Awaited<ReturnType<typeof writePassage>>;
	try {
		written = await writePassage({
			model,
			lexiconFor: deps.lexiconFor,
			vocabulary,
			targets: testCase.targets,
			theme: testCase.theme,
		});
	} catch (error) {
		return {
			...base,
			text: "",
			rejected: error instanceof Error ? error.message : String(error),
			passageAttempts: passageAttempts(),
			coverage: null,
			missingTargets: [],
			grammarProblems: [],
			checks: { total: 0, withinVocabulary: 0 },
			answerability: [],
			guessability: [],
			revealing: null,
			judgement: null,
		};
	}

	const text = written.tokens.map((t) => t.text).join("");
	const [wordChecks, contextCheck] = await Promise.all([
		writeWordChecks({
			model,
			lexiconFor: deps.lexiconFor,
			vocabulary,
			targets: testCase.targets,
			tokens: written.tokens,
			sentences: written.sentences,
		}),
		due.length > 0
			? writeContextCheck({
					model,
					lexiconFor: deps.lexiconFor,
					vocabulary,
					lemma: due[Math.floor(deps.random() * due.length)].lemma,
				})
			: null,
	]);

	const checks = Object.values(wordChecks);
	const names = words(written.tokens)
		.filter((w) => w.isName)
		.map((w) => w.lemma);
	const allowed = new Set([...testCase.targets.map((t) => t.lemma), ...names]);
	const lexicon = await deps.lexiconFor(
		checks.flatMap((c) => [...c.options, c.explanation]),
	);
	const withinVocabulary = checks.filter((check) =>
		[...check.options, check.explanation].every(
			(part) =>
				unknownWords(
					lemmatise(part, [], lexicon, vocabulary.rankOf).tokens,
					(l) => allowed.has(l) || l === check.lemma || vocabulary.isKnown(l),
				).length === 0,
		),
	).length;

	const sampled = sampleChecks(checks, testCase, deps.random);
	const sentenceOf = new Map(
		tappableLemmas(written.tokens, written.sentences).map((t) => [t.lemma, t]),
	);
	const [answerability, guessability, revealing, judgement, grammarProblems] =
		await Promise.all([
			deps.graders
				? solveAll(deps.graders, sampled, (c) =>
						SOLVER_QUESTIONS.answerability(
							sentenceOf.get(c.lemma)?.form ?? c.lemma,
							sentenceOf.get(c.lemma)?.sentence ?? "",
						),
					)
				: [],
			deps.graders
				? solveAll(deps.graders, sampled, () => SOLVER_QUESTIONS.guessability())
				: [],
			deps.graders && contextCheck
				? solve(
						deps.graders,
						SOLVER_QUESTIONS.revealing(
							mask(contextCheck.sentence, contextCheck.form),
						),
						contextCheck.options,
						contextCheck.answer,
					)
				: null,
			deps.graders?.judgePassage(text, testCase.targets) ?? null,
			deps.grammar?.(text) ?? [],
		]);

	return {
		...base,
		text,
		rejected: null,
		passageAttempts: passageAttempts(),
		coverage: written.coverage,
		missingTargets: missingTargets(
			written.tokens,
			testCase.targets,
			SESSION.newWordRepeatsPerPassage,
		).map((t) => t.lemma),
		grammarProblems,
		checks: { total: checks.length, withinVocabulary },
		answerability,
		guessability,
		revealing,
		judgement,
	};
}

/** Every target word's check, then random others, up to the sample size. */
function sampleChecks(
	checks: WordCheck[],
	testCase: EvalCase,
	random: () => number,
): WordCheck[] {
	const targets = new Set(testCase.targets.map((t) => t.lemma));
	const first = checks.filter((c) => targets.has(c.lemma));
	const rest = shuffled(
		checks.filter((c) => !targets.has(c.lemma)),
		random,
	);
	return [...first, ...rest].slice(0, Math.max(SOLVER_SAMPLE, first.length));
}

async function solve(
	graders: Graders,
	question: string,
	options: string[],
	answer: number,
): Promise<number> {
	const probabilities = await graders.choose(question, options);
	return probabilities[answer] ?? 0;
}

function solveAll(
	graders: Graders,
	checks: WordCheck[],
	question: (check: WordCheck) => string,
): Promise<number[]> {
	return Promise.all(
		checks.map((c) => solve(graders, question(c), c.options, c.answer)),
	);
}

function mask(sentence: string, form: string): string {
	return sentence.replace(form, "____");
}

/** Counts first drafts and revisions of the passage. */
function countingPassages(inner: LanguageModel) {
	let attempts = 0;
	const model: LanguageModel = {
		generate(request) {
			if (request.name === "passage") attempts++;
			return inner.generate(request);
		},
	};
	return { model, passageAttempts: () => attempts };
}
