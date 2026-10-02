import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ratePassageQuality } from "#/api/session.functions";

type Rating = "up" | "down" | null;

/**
 * A thumbs up or down on how a passage read. A thumbs down turns the
 * passage into an eval case, so problems become tests (ADR 0002).
 */
export function PassageRating(props: { passageId: string; rating: Rating }) {
	const [rating, setRating] = useState<Rating>(props.rating);
	const save = useMutation({
		mutationFn: (next: Rating) =>
			ratePassageQuality({
				data: { passageId: props.passageId, rating: next },
			}),
	});
	const choose = (choice: "up" | "down") => {
		const next = rating === choice ? null : choice;
		setRating(next);
		save.mutate(next);
	};

	return (
		<div className="mt-2 flex items-center justify-end gap-1 text-sm text-muted">
			<span className="mr-1">How did this read?</span>
			{(["up", "down"] as const).map((choice) => (
				<button
					key={choice}
					type="button"
					aria-label={choice === "up" ? "Read well" : "Read badly"}
					aria-pressed={rating === choice}
					onClick={() => choose(choice)}
					className={`rounded-lg px-2.5 py-1.5 text-lg transition ${
						rating === choice ? "bg-accent-soft" : "opacity-60"
					}`}
				>
					{choice === "up" ? "👍" : "👎"}
				</button>
			))}
		</div>
	);
}
