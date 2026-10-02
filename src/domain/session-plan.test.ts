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

	const lemmas = (n: number, prefix: string) =>
		Array.from({ length: n }, (_, i) => `${prefix}${i}`);
	const count = (plan: ReturnType<typeof planSession>, kind: "new" | "due") =>
		kind === "due"
			? plan.passages.flat().filter((t) => t.kind === "due").length
			: plan.passages[0].filter((t) => t.kind === "new").length;

	it("never introduces more new words than the first passage can carry", () => {
		const plan = planSession({ dueLemmas: [], newLemmas: lemmas(20, "n") });
		// 5% of a 120-word passage, at two appearances each.
		expect(SESSION.maxNewWords).toBe(3);
		expect(count(plan, "new")).toBe(3);
	});

	it("gives due words their room first and new words what is left", () => {
		const due = SESSION.appearanceBudget - SESSION.newWordAppearances;
		const plan = planSession({
			dueLemmas: lemmas(due, "d"),
			newLemmas: lemmas(20, "n"),
		});
		expect(count(plan, "due")).toBe(due);
		expect(count(plan, "new")).toBe(1);
	});

	it("introduces no new words when reviews fill the budget", () => {
		const plan = planSession({
			dueLemmas: lemmas(SESSION.appearanceBudget + 10, "d"),
			newLemmas: lemmas(20, "n"),
		});
		expect(count(plan, "due")).toBe(SESSION.appearanceBudget);
		expect(count(plan, "new")).toBe(0);
	});
});
