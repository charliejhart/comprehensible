import { describe, expect, it } from "vitest";
import { gradePassage } from "./grading";

const noEvents = { taps: [], contextCheck: null };

describe("gradePassage", () => {
	it("grades a target read without a lookup as good", () => {
		expect(gradePassage(["gato"], noEvents)).toEqual([
			{ lemma: "gato", grade: "good", source: "no-tap", readingGrade: null },
		]);
	});

	it("grades a tap answered correctly as hard, and a wrong answer or asking as again", () => {
		const graded = gradePassage(["gato", "perro", "casa"], {
			taps: [
				{ lemma: "gato", outcome: "correct" },
				{ lemma: "perro", outcome: "wrong" },
				{ lemma: "casa", outcome: "told" },
			],
			contextCheck: null,
		});
		expect(graded.map((g) => [g.lemma, g.grade, g.source])).toEqual([
			["gato", "hard", "tap"],
			["perro", "again", "tap"],
			["casa", "again", "tap"],
		]);
	});

	it("leaves words that were not targets ungraded unless they were tapped", () => {
		const graded = gradePassage([], {
			taps: [{ lemma: "mesa", outcome: "correct" }],
			contextCheck: null,
		});
		expect(graded).toEqual([
			{ lemma: "mesa", grade: "hard", source: "tap", readingGrade: null },
		]);
	});

	it("keeps the worst outcome when a word is tapped more than once", () => {
		const graded = gradePassage(["gato"], {
			taps: [
				{ lemma: "gato", outcome: "told" },
				{ lemma: "gato", outcome: "correct" },
			],
			contextCheck: null,
		});
		expect(graded[0].grade).toBe("again");
	});

	it("lets the context check override the reading grade and remembers what reading said", () => {
		const graded = gradePassage(["gato"], {
			taps: [],
			contextCheck: { lemma: "gato", correct: false },
		});
		expect(graded).toEqual([
			{ lemma: "gato", grade: "again", source: "check", readingGrade: "good" },
		]);
	});
});
