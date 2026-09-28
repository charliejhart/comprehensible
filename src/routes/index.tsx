import {
	useMutation,
	useQueryClient,
	useSuspenseQuery,
} from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { retryPreparing } from "#/api/learner.functions";
import { homeQuery } from "#/api/queries";
import { Card, Page, PrimaryButton, primaryAction } from "#/components/Page";

export const Route = createFileRoute("/")({
	loader: async ({ context }) => {
		// Fetched fresh: it decides whether setup is still needed.
		const home = await context.queryClient.fetchQuery(homeQuery);
		if (home.knownUpToRank === null) throw redirect({ to: "/setup" });
	},
	component: Home,
});

function Home() {
	const { data: home } = useSuspenseQuery(homeQuery);
	const session = home.session;

	return (
		<Page title="Hoy">
			<p className="mb-6 text-muted">
				{home.dueCount === 0
					? "Nothing is due for review. Today's reading introduces new words."
					: `${home.dueCount} ${home.dueCount === 1 ? "word is" : "words are"} due for review.`}
			</p>

			{session?.status === "ready" && (
				<Card>
					<p className="mb-1 font-reading text-xl font-semibold">
						{session.completedCount > 0
							? "Pick up where you left off"
							: "Your next session is ready"}
					</p>
					<p className="mb-5 text-muted">
						{session.completedCount > 0
							? `${session.completedCount} of ${session.passageCount} passages read.`
							: `${session.passageCount} short passages. Tap any word you're unsure of.`}
					</p>
					<Link
						to="/session/$sessionId"
						params={{ sessionId: session.id }}
						className={primaryAction}
					>
						{session.completedCount > 0 ? "Continue reading" : "Start reading"}
					</Link>
				</Card>
			)}

			{session?.status === "preparing" && (
				<Card>
					<p className="mb-1 flex items-center gap-3 font-reading text-xl font-semibold">
						<span className="size-3 animate-pulse rounded-full bg-accent" />
						Writing your next session…
					</p>
					<p className="text-muted">
						Each passage is written and checked against the words you know. This
						can take a few minutes; the page updates by itself.
					</p>
				</Card>
			)}

			{session?.status === "failed" && (
				<PreparationFailed error={session.error} />
			)}

			<p className="mt-8 text-center text-sm text-muted">
				Passages use the {home.knownUpToRank?.toLocaleString("en-GB")} most
				common words plus the ones you're learning.{" "}
				<Link to="/setup" className="underline underline-offset-4">
					Change
				</Link>
			</p>
		</Page>
	);
}

function PreparationFailed(props: { error: string | null }) {
	const queryClient = useQueryClient();
	const retry = useMutation({
		mutationFn: () => retryPreparing(),
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: homeQuery.queryKey }),
	});
	return (
		<Card>
			<p className="mb-1 font-reading text-xl font-semibold">
				The next session couldn't be written
			</p>
			<p className="mb-5 break-words text-sm text-wrong">{props.error}</p>
			<PrimaryButton onClick={() => retry.mutate()} disabled={retry.isPending}>
				Try again
			</PrimaryButton>
		</Card>
	);
}
