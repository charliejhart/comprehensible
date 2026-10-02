import { describe, expect, it } from "vitest";
import { planSession, SESSION } from "./session-plan";

describe("planSession", () => {
	it("puts every new word in every passage", () => {
		const plan = planSession({ dueLemmas: [], newLemmas: ["gato", "perro"] });
		expect(plan.passages).toHaveLength(SESSION.passages);
		for (const targets of plan.passages) {
			expect(targets).toEqual([
				{ lemma: "gato", kind: "new" },
				{ lemma: "perro", kind: "new" },
			]);
		}
	});

	it("deals due words out so each is read once", () => {
		const plan = planSession({
			dueLemmas: ["a", "b", "c", "d"],
			newLemmas: [],
		});
		expect(plan.passages.map((p) => p.map((t) => t.lemma))).toEqual([
			["a", "d"],
			["b"],
			["c"],
		]);
	});

	it("checks two due words, each in a different passage", () => {
		const plan = planSession({
			dueLemmas: ["a", "b", "c", "d", "e", "f"],
			newLemmas: [],
		});
		const passagesChecked = plan.contextCheckLemmas.map((lemma) =>
			plan.passages.findIndex((p) => p.some((t) => t.lemma === lemma)),
		);

		expect(plan.contextCheckLemmas).toHaveLength(2);
		expect(new Set(passagesChecked).size).toBe(2);
	});

	it("checks fewer words when fewer passages have due words, and none when nothing is due", () => {
		expect(
			planSession({ dueLemmas: ["a"], newLemmas: [] }).contextCheckLemmas,
		).toEqual(["a"]);
		expect(
			planSession({ dueLemmas: [], newLemmas: ["gato"] }).contextCheckLemmas,
		).toEqual([]);
	});

	it("caps how many new and due words one session takes on", () => {
		const many = Array.from({ length: 50 }, (_, i) => `w${i}`);
		const plan = planSession({ dueLemmas: many, newLemmas: many });
		const due = plan.passages.flat().filter((t) => t.kind === "due");
		expect(due).toHaveLength(SESSION.maxDueWords);
		expect(plan.passages[0].filter((t) => t.kind === "new")).toHaveLength(
			SESSION.newWords,
		);
	});
});
