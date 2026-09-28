/**
 * The comprehension check: pick the meaning, or admit you don't know.
 * Used both when a word is tapped and at the end of a passage.
 * Controlled: the parent keeps the answer so a reopened check stays answered.
 */
export function WordQuestion(props: {
	options: string[];
	answer: number;
	/** The option chosen, `null` for the escape hatch, `undefined` if unanswered. */
	chosen: number | null | undefined;
	escapeLabel: string;
	onChoose: (chosen: number | null) => void;
}) {
	const answered = props.chosen !== undefined;

	return (
		<div className="flex flex-col gap-2">
			{props.options.map((option, i) => {
				const isAnswer = i === props.answer;
				const isChosen = i === props.chosen;
				const tone = !answered
					? "border-line bg-card active:bg-accent-soft"
					: isAnswer
						? "border-right bg-right-soft text-ink"
						: isChosen
							? "border-wrong bg-wrong-soft text-ink"
							: "border-line bg-card opacity-50";
				return (
					<button
						key={option}
						type="button"
						disabled={answered}
						onClick={() => props.onChoose(i)}
						className={`rounded-xl border px-4 py-3 text-left font-reading text-lg leading-snug transition ${tone}`}
					>
						{option}
					</button>
				);
			})}
			<button
				type="button"
				disabled={answered}
				onClick={() => props.onChoose(null)}
				className={`self-center px-4 py-2 text-sm font-medium text-muted underline-offset-4 ${
					answered ? "invisible" : "hover:underline"
				}`}
			>
				{props.escapeLabel}
			</button>
		</div>
	);
}

export function outcomeOf(
	chosen: number | null,
	answer: number,
): "correct" | "wrong" | "told" {
	if (chosen === null) return "told";
	return chosen === answer ? "correct" : "wrong";
}
