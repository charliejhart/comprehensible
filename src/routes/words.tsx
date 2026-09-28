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
						<li key={w.lemma} className="flex items-center gap-3 px-4 py-3">
							<div>
								<p className="font-reading text-lg">{w.lemma}</p>
								<p className="text-xs text-muted">
									{w.state} · seen {w.reviews}×
									{w.lapses > 0 && ` · forgotten ${w.lapses}×`}
								</p>
							</div>
							<span className="ml-auto shrink-0 text-sm text-muted">
								<RelativeTime date={w.due} />
							</span>
						</li>
					))}
				</ul>
			)}
		</Page>
	);
}
