import type { Token, WordToken } from "#/domain/passage";

/** Splits tokens into paragraphs at blank lines, keeping each token's index. */
function paragraphs(tokens: Token[]) {
	const result: Array<Array<{ token: Token; index: number }>> = [[]];
	tokens.forEach((token, index) => {
		if (token.kind === "gap" && /\n\s*\n/.test(token.text)) {
			result.push([]);
			return;
		}
		result[result.length - 1].push({ token, index });
	});
	return result.filter((p) => p.length > 0);
}

export function PassageText(props: {
	tokens: Token[];
	tapped: ReadonlySet<string>;
	onTap: (word: WordToken) => void;
}) {
	return (
		<div className="font-reading text-[1.3rem] leading-[1.75]">
			{paragraphs(props.tokens).map((paragraph) => (
				<p key={paragraph[0].index} className="mb-5">
					{paragraph.map(({ token, index }) =>
						token.kind === "gap" || token.isName ? (
							<span key={index}>{token.text}</span>
						) : (
							<button
								key={index}
								type="button"
								onClick={() => props.onTap(token)}
								className={`inline rounded-sm p-0 text-inherit active:bg-accent-soft ${
									props.tapped.has(token.lemma)
										? "underline decoration-accent decoration-dotted decoration-2 underline-offset-4"
										: ""
								}`}
							>
								{token.text}
							</button>
						),
					)}
				</p>
			))}
		</div>
	);
}
