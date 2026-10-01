import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { insightsQuery } from "#/api/queries";
import { Card, Page } from "#/components/Page";

export const Route = createFileRoute("/insights")({
	loader: ({ context }) => context.queryClient.ensureQueryData(insightsQuery),
	component: Insights,
});

const percent = (rate: number | null) =>
	rate === null ? "–" : `${Math.round(rate * 100)}%`;

function Insights() {
	const { data } = useSuspenseQuery(insightsQuery);
	const target = percent(data.desiredRetention);

	return (
		<Page title="Insights">
			<p className="mb-6 text-muted">
				Is a lookup a good enough grade for FSRS? These numbers answer that
				after a few weeks of reading.
			</p>

			<div className="grid gap-4">
				<Stat
					label="Lookups agree with checks"
					value={percent(data.agreement.rate)}
					detail={`Across ${data.agreement.checks} context checks. Aim for 80% or more.`}
				/>
				<Stat
					label="Review words read without a lookup"
					value={percent(data.readWithoutLookup.rate)}
					detail={`Across ${data.readWithoutLookup.reviews} reviews. FSRS aims for ${target}; within about 10 points is healthy.`}
				/>
				<Stat
					label="Passages you could expect to know"
					value={percent(data.coverage.average)}
					detail={`Average across ${data.coverage.passages} passages read, counting words you're learning at ${target}. Passages aim for at least ${percent(data.coverage.target)}.`}
				/>
				<Stat
					label="Review words recalled"
					value={percent(data.recalled.rate)}
					detail="Anything but Again, including checks."
				/>
			</div>

			<h2 className="mt-8 mb-3 font-reading text-xl font-semibold">Words</h2>
			<Breakdown counts={data.cardsByState} />

			<h2 className="mt-8 mb-3 font-reading text-xl font-semibold">
				Where grades came from
			</h2>
			<Breakdown
				counts={{
					"Read through": data.reviewsBySource["no-tap"],
					"Looked up": data.reviewsBySource.tap,
					Checked: data.reviewsBySource.check,
				}}
			/>
		</Page>
	);
}

function Stat(props: { label: string; value: string; detail: string }) {
	return (
		<Card>
			<p className="text-sm font-medium text-muted">{props.label}</p>
			<p className="my-1 font-reading text-4xl font-semibold">{props.value}</p>
			<p className="text-sm text-muted">{props.detail}</p>
		</Card>
	);
}

function Breakdown(props: { counts: Record<string, number> }) {
	const entries = Object.entries(props.counts);
	if (entries.length === 0) return <p className="text-muted">Nothing yet.</p>;
	return (
		<dl className="grid grid-cols-2 gap-3">
			{entries.map(([label, n]) => (
				<div
					key={label}
					className="rounded-xl border border-line bg-card px-4 py-3"
				>
					<dt className="text-sm text-muted">{label}</dt>
					<dd className="font-reading text-2xl font-semibold">{n}</dd>
				</div>
			))}
		</dl>
	);
}
