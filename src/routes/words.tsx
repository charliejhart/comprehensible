import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { wordsQuery } from "#/api/queries";
import { Page } from "#/components/Page";
import { RelativeTime } from "#/components/RelativeTime";

export const Route = createFileRoute("/words")({
	loader: ({ context }) => context.queryClient.ensureQueryData(wordsQuery),
	component: Words,
});

function Words() {
	const { data: words } = useSuspenseQuery(wordsQuery);

	return (
		<Page title="Words">
			<p className="mb-6 text-muted">
				Every word FSRS is scheduling, soonest first. Words you already knew
				join the list the first time you look one up.
			</p>
			{words.length === 0 ? (
				<p className="text-muted">None yet. Read a session to start.</p>
			) : (
				<ul className="divide-y divide-line rounded-2xl border border-line bg-card">
					{words.map((w) => (
						<li key={w.lemma} className="flex items-baseline gap-3 px-4 py-3">
							<span className="font-reading text-lg">{w.lemma}</span>
							<span className="text-xs text-muted">
								{w.state} · {w.reviews} seen
								{w.lapses > 0 && ` · ${w.lapses} forgotten`}
							</span>
							<span className="ml-auto text-sm text-muted">
								<RelativeTime date={w.due} />
							</span>
						</li>
					))}
				</ul>
			)}
		</Page>
	);
}
