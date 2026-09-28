import { useState } from "react";
import type { ContextCheck } from "#/domain/passage";
import { PrimaryButton } from "../Page";
import { WordQuestion } from "../WordQuestion";
import { Sentence } from "./Sentence";

/** The end-of-passage check on one due word, in a fresh sentence. */
export function ContextCheckView(props: {
	check: ContextCheck;
	onDone: (correct: boolean) => void;
}) {
	const [chosen, setChosen] = useState<number | null | undefined>(undefined);
	const { form } = props.check;

	return (
		<div className="flex flex-1 flex-col">
			<p className="mb-2 text-sm font-medium tracking-wide text-muted uppercase">
				One quick check
			</p>
			<Sentence text={props.check.sentence} highlight={form} />
			<h2 className="mt-5 mb-3 text-sm font-medium text-muted">
				What does <strong className="text-ink">{form}</strong> mean here?
			</h2>
			<WordQuestion
				options={props.check.options}
				answer={props.check.answer}
				chosen={chosen}
				escapeLabel="I don't know"
				onChoose={setChosen}
			/>
			{chosen !== undefined && (
				<PrimaryButton
					className="mt-auto"
					onClick={() => props.onDone(chosen === props.check.answer)}
				>
					Continue
				</PrimaryButton>
			)}
		</div>
	);
}
