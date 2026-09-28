import { tokenise } from "#/domain/passage";

/** A sentence with one word picked out. */
export function Sentence(props: { text: string; highlight: string }) {
	let done = false;
	return (
		<p className="font-reading text-xl leading-relaxed">
			{tokenise(props.text).map((segment, i) => {
				const match =
					!done &&
					segment.kind === "word" &&
					segment.text.toLocaleLowerCase("es") ===
						props.highlight.toLocaleLowerCase("es");
				if (match) done = true;
				return match ? (
					<mark
						// biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
						key={i}
						className="rounded bg-accent-soft px-1 font-semibold text-ink"
					>
						{segment.text}
					</mark>
				) : (
					// biome-ignore lint/suspicious/noArrayIndexKey: segments never reorder
					<span key={i}>{segment.text}</span>
				);
			})}
		</p>
	);
}
