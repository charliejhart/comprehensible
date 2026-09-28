import { useState } from "react";
import type { WordCheck } from "#/domain/passage";
import { WordQuestion } from "../WordQuestion";
import { Sentence } from "./Sentence";

/**
 * Opens over the passage when a word is tapped. The check comes first, so a
 * lookup is also a chance to recall; the explanation follows either way.
 */
export function TapSheet(props: {
	form: string;
	sentence: string;
	check: WordCheck | undefined;
	chosen: number | null | undefined;
	onChoose: (chosen: number | null) => void;
	onClose: () => void;
}) {
	const [showEnglish, setShowEnglish] = useState(false);
	const answered = props.chosen !== undefined || !props.check;

	return (
		<div className="fixed inset-0 z-20 flex flex-col justify-end">
			<button
				type="button"
				aria-label="Back to the text"
				onClick={props.onClose}
				className="absolute inset-0 bg-black/30"
			/>
			<div className="relative max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-line bg-paper px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] shadow-2xl">
				<div className="mx-auto max-w-xl">
					<Sentence text={props.sentence} highlight={props.form} />

					{props.check ? (
						<>
							<h2 className="mt-5 mb-3 text-sm font-medium text-muted">
								What does <strong className="text-ink">{props.form}</strong>{" "}
								mean here?
							</h2>
							<WordQuestion
								options={props.check.options}
								answer={props.check.answer}
								chosen={props.chosen}
								escapeLabel="Just tell me"
								onChoose={props.onChoose}
							/>
						</>
					) : (
						<p className="mt-5 text-muted">
							No explanation was written for this word.
						</p>
					)}

					{answered && props.check && (
						<div className="mt-3 rounded-xl bg-card p-4">
							<p className="font-reading text-lg">{props.check.explanation}</p>
							{showEnglish ? (
								<p className="mt-2 text-muted">{props.check.english}</p>
							) : (
								<button
									type="button"
									onClick={() => setShowEnglish(true)}
									className="mt-2 text-sm font-medium text-accent"
								>
									Show in English
								</button>
							)}
						</div>
					)}

					{answered && (
						<button
							type="button"
							onClick={props.onClose}
							className="mt-4 w-full rounded-xl border border-line px-5 py-3 font-semibold"
						>
							Back to the text
						</button>
					)}
				</div>
			</div>
		</div>
	);
}
