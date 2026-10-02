# Passages are judged on measured expected coverage

Readers manage text comfortably when about 98% of its words are known (Hu & Nation 2000), so a passage is revised until its **expected coverage** reaches 98%, and rejected below 95%. Seeded words count as known, every scheduled word counts at FSRS's desired retention (85%), anything else counts as unknown, and today's new words are left out because they are the deliberate unknowns that taps support. This replaces a yes-or-no check that treated every word with a card as known, which let half-known words pile up as background while the passage still looked 98% known.

## Considered options

- **Each word's own FSRS recall** at the expected reading time: more accurate, but it depends on FSRS's default parameters until the optimiser is fitted, and on guessing when a pre-written session will be read. The flat desired retention is right on average for due words by construction. Revisit once the optimiser has run.
- **Only allowing solid words as context** (recall above about 95%): dropped to keep the rule simple. The coverage target already limits how many half-known words a passage can lean on.

## Consequences

- Coverage measures readability only. How much a session can hold, counted as appearances of required words (a review is one, a new word about six), is a separate limit on writing room and review load, and is not derived from these numbers.
- Seeded words are treated as fully known, which overstates coverage for the rarer ones near the learner's chosen rank.
- Passages written before this change carry no expected coverage, so Insights averages only newer ones.
