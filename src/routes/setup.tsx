import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useDeferredValue, useState } from "react";
import { setKnownUpToRank } from "#/api/learner.functions";
import { homeQuery, wordsAroundRankQuery } from "#/api/queries";
import { Card, Page, PrimaryButton } from "#/components/Page";

export const Route = createFileRoute("/setup")({
	loader: async ({ context }) => {
		const home = await context.queryClient.ensureQueryData(homeQuery);
		const rank = home.knownUpToRank ?? 1000;
		await context.queryClient.ensureQueryData(wordsAroundRankQuery(rank));
		return { rank };
	},
	component: Setup,
});

function Setup() {
	const { rank: initialRank } = Route.useLoaderData();
	const [rank, setRank] = useState(initialRank);
	const shownRank = useDeferredValue(rank);
	const { data: nearby } = useQuery({
		...wordsAroundRankQuery(shownRank),
		placeholderData: keepPreviousData,
	});
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const save = useMutation({
		mutationFn: () => setKnownUpToRank({ data: { rank } }),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: homeQuery.queryKey });
			await navigate({ to: "/" });
		},
	});

	return (
		<Page title="How much Spanish do you know?">
			<p className="mb-6 text-muted">
				Pick roughly how many of the most common Spanish words you already know.
				Passages will be written using only those, plus a few new ones each day.
			</p>

			<Card className="mb-6">
				<label className="block">
					<span className="text-sm font-medium text-muted">
						The most common
					</span>
					<span className="block font-reading text-4xl font-semibold">
						{rank.toLocaleString("en-GB")} words
					</span>
					<input
						type="range"
						min={200}
						max={6000}
						step={100}
						value={rank}
						onChange={(e) => setRank(Number(e.target.value))}
						className="mt-4 w-full accent-accent"
					/>
				</label>
			</Card>

			{nearby && (
				<div className="mb-8 grid gap-4 sm:grid-cols-2">
					<WordList
						heading="You'd already know words like"
						words={nearby.known}
					/>
					<WordList heading="You'd meet next" words={nearby.next} />
				</div>
			)}

			<PrimaryButton
				onClick={() => save.mutate()}
				disabled={save.isPending}
				className="mt-auto"
			>
				Start with {rank.toLocaleString("en-GB")} words
			</PrimaryButton>
		</Page>
	);
}

function WordList(props: { heading: string; words: string[] }) {
	return (
		<div>
			<h2 className="mb-2 text-sm font-medium text-muted">{props.heading}</h2>
			<p className="font-reading text-lg leading-relaxed">
				{props.words.join(", ")}
			</p>
		</div>
	);
}
