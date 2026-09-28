import {
	useMutation,
	useQueryClient,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { homeQuery, sessionQuery } from "#/api/queries";
import { PrimaryButton, primaryAction } from "#/components/Page";
import { ContextCheckView } from "#/components/reader/ContextCheckView";
import { PassageText } from "#/components/reader/PassageText";
import { TapSheet } from "#/components/reader/TapSheet";
import { outcomeOf } from "#/components/WordQuestion";
import {
	type GradedWord,
	gradePassage,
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

type Answer = { lemma: string; chosen: number | null; outcome: TapOutcome };

function Reading() {
	const { sessionId } = Route.useParams();
	const { data: session } = useSuspenseQuery(sessionQuery(sessionId));
	const record = useMutation<unknown, Error, RecordPassageVariables>({
		mutationKey: RECORD_PASSAGE,
	});

	const firstUnread = session.passages.findIndex((p) => !p.completed);
	const [index, setIndex] = useState(
		firstUnread === -1 ? session.passages.length : firstUnread,
	);
	const [phase, setPhase] = useState<"reading" | "check">("reading");
	const [answers, setAnswers] = useState<Map<string, Answer>>(new Map());
	const [open, setOpen] = useState<WordToken | null>(null);
	const [graded, setGraded] = useState<GradedWord[]>([]);

	const passage = session.passages[index];
	// biome-ignore lint/correctness/useExhaustiveDependencies: scroll on each new passage or phase
	useEffect(() => window.scrollTo({ top: 0 }), [index, phase]);

	if (!passage) return <Summary graded={graded} />;
	const { content } = passage;
	const check = content.contextCheck;

	const finish = (contextCheck: { lemma: string; correct: boolean } | null) => {
		const taps = [...answers.values()].map(({ lemma, outcome }) => ({
			lemma,
			outcome,
		}));
		// Sent in the background: it waits for a connection if there is none.
		record.mutate({ passageId: passage.id, taps, contextCheck });
		setGraded((all) => [
			...all,
			...gradePassage(
				content.targets.map((t) => t.lemma),
				{ taps, contextCheck },
			),
		]);
		setAnswers(new Map());
		setPhase("reading");
		setIndex((i) => i + 1);
	};

	const openCheck = open ? content.wordChecks[open.lemma] : undefined;
	const openAnswer = open ? answers.get(open.lemma) : undefined;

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
					<PrimaryButton
						className="mt-6"
						onClick={() => (check ? setPhase("check") : finish(null))}
					>
						{index + 1 === session.passages.length && !check
							? "Finish"
							: "Next"}
					</PrimaryButton>
				</>
			)}

			{open && (
				<TapSheet
					key={open.lemma}
					form={open.text}
					sentence={content.sentences[open.sentence]}
					check={openCheck}
					chosen={openAnswer?.chosen}
					onChoose={(chosen) => {
						const outcome = openCheck
							? outcomeOf(chosen, openCheck.answer)
							: "told";
						setAnswers((all) =>
							new Map(all).set(open.lemma, {
								lemma: open.lemma,
								chosen,
								outcome,
							}),
						);
					}}
					onClose={() => {
						// Opening a word with no check still counts as a lookup.
						if (!openCheck && !answers.has(open.lemma)) {
							setAnswers((all) =>
								new Map(all).set(open.lemma, {
									lemma: open.lemma,
									chosen: null,
									outcome: "told",
								}),
							);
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

function Summary(props: { graded: GradedWord[] }) {
	const queryClient = useQueryClient();
	useEffect(() => {
		queryClient.invalidateQueries({ queryKey: homeQuery.queryKey });
	}, [queryClient]);

	// One line per word, keeping its worst moment in the session.
	const byWord = new Map<string, GradedWord>();
	const rank = { good: 0, hard: 1, again: 2 };
	for (const g of props.graded) {
		const seen = byWord.get(g.lemma);
		if (!seen || rank[g.grade] > rank[seen.grade]) byWord.set(g.lemma, g);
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
