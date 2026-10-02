# Models, prompts and effort are chosen by an eval threshold

Leer's quality depends on the model, its version, the reasoning effort and the prompts, so a configuration is adopted only if it meets a quality threshold on a fixed set of test cases, and the cheapest one that does is used. Cost and time are tie-breakers, not limits: the expectation is that cheaper models reach the threshold over time.

The threshold is as objective as possible. Code checks what can be counted: expected coverage, targets present, revisions needed, rejection rate, vocabulary in checks, and grammar errors from LanguageTool. A solver picking from fixed answers measures how well checks work: whether the right meaning is clearly right (answerability), whether the options alone give it away (guessability), and whether a sentence reveals a hidden word. Only what cannot be measured is judged, pass or fail with reasons, by a powerful model from a different family from the writer: natural European Spanish, a coherent piece of writing, and target words used naturally. A configuration passes when every measure meets its limit and at least 90% of passages pass every judged point.

## Considered options

- **One weighted score** across quality, cost and time: harder to explain, and it lets a cheap configuration trade away quality.
- **The writer's own model as judge**: rejected, because models favour their own style.
- **Jev** as the decision model: its advantages are cost and speed, which don't matter here, and its accuracy is mid-tier.

## Consequences

- The judge is trusted only once it agrees with the learner's blind ratings at least about 80% of the time, and is re-calibrated when its rubric or model changes.
- Test cases come from real sessions and from generated inputs, kept separate and labelled; a thumbs down in the reader adds that passage's inputs.
- Every passage records the model, version, effort and prompt version it was written with, so real outcomes can be compared between configurations.
- The solver measures use OpenAI's Decisions API once it is generally available, after checking its confidence is calibrated. Answerability is cross-checked against another model family, because the API shares a family with the writer.
- Evals run on demand. Nothing watches for new models, and nothing requires an eval before a change, while prompts are still changing quickly.
- The per-measure limits live in `scripts/eval/threshold.ts`. Only the 90% of passages passing every judged point was agreed; the others are starting values to tighten as the eval set grows.
- Until the Decisions API is generally available, the solver is the same Claude model as the judge, asked for a probability for each option. Those probabilities are self-reported, not calibrated.
