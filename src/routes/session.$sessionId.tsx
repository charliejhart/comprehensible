import {
	useMutation,
	useQueryClient,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { homeQuery, sessionQuery } from "#/api/queries";
import type { SessionView } from "#/api/session.functions";
import { PrimaryButton, primaryAction } from "#/components/Page";
import { ContextCheckView } from "#/components/reader/ContextCheckView";
import { PassageRating } from "#/components/reader/PassageRating";
import { PassageText } from "#/components/reader/PassageText";
import { TapSheet } from "#/components/reader/TapSheet";
import { outcomeOf } from "#/components/WordQuestion";
import {
	type GradedWord,
	gradePassage,
	type PassageOutcome,
	type TapOutcome,
} from "#/domain/grading";
import type { WordToken } from "#/domain/passage";
import {
	RECORD_PASSAGE,
	type RecordPassageVariables,
} from "#/integrations/tanstack-query/root-provider";

export const Route = createFileRoute("/session/$sessionId")({
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(sessionQuery(params.sessionId)),
	component: Reading,
});

type Answer = { chosen: number | null; outcome: TapOutcome };

/**
 * The session in the query cache is the reader's only progress state: a
 * finished passage is marked complete there straight away, so a reload or a
 * remount carries on from the right place.
 */
function Reading() {
	const { sessionId } = Route.useParams();
	const { queryKey } = sessionQuery(sessionId);
	const { data: session } = useSuspenseQuery(sessionQuery(sessionId));
	const queryClient = useQueryClient();
	const record = useMutation<unknown, Error, RecordPassageVariables>({
		mutationKey: RECORD_PASSAGE,
	});

	const index = session.passages.findIndex((p) => !p.completed);
	const passage = index === -1 ? undefined : session.passages[index];
	const [phase, setPhase] = useState<"reading" | "check">("reading");
	const [answers, setAnswers] = useState<Map<string, Answer>>(new Map());
	const [open, setOpen] = useState<WordToken | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: scroll on each new passage or phase
	useEffect(() => {
		window.scrollTo({ top: 0 });
	}, [index, phase]);

	if (!passage) return <Summary session={session} />;
	const { content } = passage;
	const check = content.contextCheck;

	const finish = (contextCheck: PassageOutcome["contextCheck"]) => {
		const outcome: PassageOutcome = {
			taps: [...answers].map(([lemma, a]) => ({ lemma, outcome: a.outcome })),
			contextCheck,
		};
		// Sent in the background: it waits for a connection if there is none.
		record.mutate({ passageId: passage.id, ...outcome });
		queryClient.setQueryData<SessionView>(queryKey, (cached) =>
			cached
				? {
						...cached,
						passages: cached.passages.map((p) =>
							p.id === passage.id ? { ...p, completed: true, outcome } : p,
						),
					}
				: cached,
		);
		setAnswers(new Map());
		setPhase("reading");
	};

	const answer = (lemma: string, chosen: number | null) => {
		const wordCheck = content.wordChecks[lemma];
		const outcome = wordCheck ? outcomeOf(chosen, wordCheck.answer) : "told";
		setAnswers((all) => new Map(all).set(lemma, { chosen, outcome }));
	};

	const isLast = index + 1 === session.passages.length;

	return (
		<div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
			<header className="flex items-center justify-between py-3 text-sm font-medium text-muted">
				<Link to="/" aria-label="Stop reading" className="-ml-2 px-2 text-xl">
					×
				</Link>
				<span>
					{index + 1} / {session.passages.length}
				</span>
			</header>

			{phase === "check" && check ? (
				<ContextCheckView
					key={passage.id}
					check={check}
					onDone={(correct) => finish({ lemma: check.lemma, correct })}
				/>
			) : (
				<>
					<h1 className="mt-4 mb-6 font-reading text-3xl font-semibold">
						{content.title}
					</h1>
					<PassageText
						tokens={content.tokens}
						tapped={new Set(answers.keys())}
						onTap={setOpen}
					/>
					<PassageRating
						key={passage.id}
						passageId={passage.id}
						rating={passage.rating}
					/>
					<PrimaryButton
						className="mt-4"
						onClick={() => (check ? setPhase("check") : finish(null))}
					>
						{isLast && !check ? "Finish" : "Next"}
					</PrimaryButton>
				</>
			)}

			{open && (
				<TapSheet
					key={open.lemma}
					form={open.text}
					sentence={content.sentences[open.sentence]}
					check={content.wordChecks[open.lemma]}
					chosen={answers.get(open.lemma)?.chosen}
					onChoose={(chosen) => answer(open.lemma, chosen)}
					onClose={() => {
						// Opening a word with no check still counts as a lookup.
						if (!answers.has(open.lemma) && !content.wordChecks[open.lemma]) {
							answer(open.lemma, null);
						}
						setOpen(null);
					}}
				/>
			)}
		</div>
	);
}

function describe(g: GradedWord): string {
	if (g.source === "check") {
		return g.grade === "good" ? "Passed the check" : "Missed the check";
	}
	if (g.source === "tap") {
		return g.grade === "hard" ? "Looked up, got it" : "Looked up";
	}
	return "Read";
}

/** Worse grades first; on a tie, the more telling source. */
const WEIGHT = {
	grade: { good: 0, hard: 10, again: 20 },
	source: { "no-tap": 0, tap: 1, check: 2 },
};
const weight = (g: GradedWord) =>
	WEIGHT.grade[g.grade] + WEIGHT.source[g.source];

function Summary(props: { session: SessionView }) {
	const queryClient = useQueryClient();
	useEffect(() => {
		queryClient.invalidateQueries({ queryKey: homeQuery.queryKey });
	}, [queryClient]);

	// One line per word, showing its most telling moment in the session.
	const byWord = new Map<string, GradedWord>();
	for (const passage of props.session.passages) {
		if (!passage.outcome) continue;
		const graded = gradePassage(
			passage.content.targets.map((t) => t.lemma),
			passage.outcome,
		);
		for (const g of graded) {
			const seen = byWord.get(g.lemma);
			if (!seen || weight(g) > weight(seen)) byWord.set(g.lemma, g);
		}
	}

	return (
		<div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
			<h1 className="mt-10 mb-2 font-reading text-3xl font-semibold">
				¡Bien hecho!
			</h1>
			<p className="mb-6 text-muted">
				That's the session done. The next one is being written now.
			</p>
			{byWord.size > 0 && (
				<ul className="mb-8 divide-y divide-line rounded-2xl border border-line bg-card">
					{[...byWord.values()].map((g) => (
						<li
							key={g.lemma}
							className="flex items-center justify-between px-4 py-3"
						>
							<span className="font-reading text-lg">{g.lemma}</span>
							<span
								className={`text-sm font-medium ${
									g.grade === "again" ? "text-wrong" : "text-muted"
								}`}
							>
								{describe(g)}
							</span>
						</li>
					))}
				</ul>
			)}
			<Link to="/" className={`${primaryAction} mt-auto`}>
				Done
			</Link>
		</div>
	);
}
