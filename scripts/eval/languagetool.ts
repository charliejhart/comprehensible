/**
 * LanguageTool's public API: an objective count of spelling and grammar
 * problems in a Spanish text. Style and typography hints are not counted.
 */
const ENDPOINT = "https://api.languagetool.org/v2/check";

type Match = { message: string; rule: { issueType: string } };

export async function grammarProblems(text: string): Promise<string[]> {
	const response = await fetch(ENDPOINT, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({ text, language: "es" }),
	});
	if (!response.ok) {
		throw new Error(`LanguageTool answered ${response.status}.`);
	}
	const { matches } = (await response.json()) as { matches: Match[] };
	return matches
		.filter((m) => ["misspelling", "grammar"].includes(m.rule.issueType))
		.map((m) => m.message);
}
