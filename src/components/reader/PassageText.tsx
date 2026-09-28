import type { Token, WordToken } from "#/domain/passage";

/**
 * Splits tokens into paragraphs at blank lines. A gap like `".\n\n"` keeps
 * its full stop in the paragraph it ends.
 */
function paragraphs(tokens: Token[]) {
	type Piece = { token: Token; key: string };
	const result: Piece[][] = [[]];
	tokens.forEach((token, index) => {
		const parts = token.kind === "gap" ? token.text.split(/\n\s*\n/) : [];
		if (parts.length < 2) {
			result[result.length - 1].push({ token, key: `${index}` });
			return;
		}
		parts.forEach((text, part) => {
			if (part > 0) result.push([]);
			if (text.trim()) {
				result[result.length - 1].push({
					token: { kind: "gap", text },
					key: `${index}.${part}`,
				});
			}
		});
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
				<p key={paragraph[0].key} className="mb-5">
					{paragraph.map(({ token, key }) =>
						token.kind === "gap" || token.isName ? (
							<span key={key}>{token.text}</span>
						) : (
							// A span, not a button: buttons lay out as inline blocks, which
							// lets a line break fall between a word and its full stop.
							// biome-ignore lint/a11y/useSemanticElements: see above
							<span
								key={key}
								role="button"
								tabIndex={0}
								onClick={() => props.onTap(token)}
								onKeyDown={(e) => {
									if (e.key === "Enter" || e.key === " ") props.onTap(token);
								}}
								className={`cursor-pointer rounded-sm active:bg-accent-soft ${
									props.tapped.has(token.lemma)
										? "underline decoration-accent decoration-dotted decoration-2 underline-offset-4"
										: ""
								}`}
							>
								{token.text}
							</span>
						),
					)}
				</p>
			))}
		</div>
	);
}
