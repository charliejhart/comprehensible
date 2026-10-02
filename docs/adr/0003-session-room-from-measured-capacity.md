# A session's room comes from measured writing capacity

Each target word has to appear in a session's passages, and passages only read naturally with so many required words in them. So a session holds a fixed **appearance budget**, measured rather than chosen: the highest number of due words per passage at which writing still meets the quality threshold (ADR 0002), times three passages. Due words take their room first, because a skipped review is forgetting the learner never sees. New words get what is left, and never more than the first passage can carry. That passage is where every new word is still unknown, so it is held to the 95% coverage that readers need when reading with help (Laufer & Ravenhorst-Kalovski 2010). New words per session are therefore the smaller of (budget − due words) ÷ appearances per new word, and 5% of passage length ÷ appearances per passage: 3 today.

## Considered options

- **Fixed counts** (5 new and 18 due words): the review queue outgrew the 18 within weeks in simulation, and forgetting went unnoticed.
- **Introduce new words only while reviews fit**: in simulation this settled at about 2 new words a session, leaving room unused whenever reviews were light.
- **A daily new-word setting, or a forecast of review load**: unnecessary, because putting due words first already keeps reviews in check, and the learner's daily time is simply how many sessions they read.

## Consequences

- The budget is re-measured only when the configuration changes. Until the first capacity test runs, it is provisional: six due words per passage plus room for the most new words.
- A new word appears twice in each passage, six times on its first day, following the reading research on numbers of encounters. If more than about 90% of new words pass their first review, drop to once per passage: half the room per new word, and up to seven new words allowed by the readability limit. This is a documented rule, not automated.
- Readability (expected coverage, ADR 0001) and room are separate limits: room counts appearances, not how well the words are known.
