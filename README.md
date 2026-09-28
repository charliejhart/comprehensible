# Leer

Spanish vocabulary through reading. Each session is a few short passages written by an LLM using only words you know, plus a handful of new ones met several times in context. Reading a word is the review: FSRS (FSRS-6, via `ts-fsrs`) schedules when you next meet it.

## Running it

```bash
pnpm install
cp .env.example .env.local   # then add OPENAI_API_KEY
pnpm db:setup                # creates dev.db and imports the ranked Spanish lemmas
pnpm dev                     # http://localhost:3000
```

The first visit asks how many of the most common words you know, then starts writing a session. With Luna on high reasoning that takes a few minutes; later sessions are written as soon as the previous one ends, so they are usually ready when you open the app.

To try the reader without an API key, `pnpm demo` loads a session Luna wrote in advance with the same prompts.

On an iPhone: run `pnpm dev --host`, open `http://<your-mac>.local:3000` in Safari, then Share → Add to Home Screen.

Other commands: `pnpm test`, `pnpm typecheck`, `pnpm check` (Biome), `pnpm build && pnpm start`.

## How a session works

1. **Plan** (`domain/session-plan.ts`): words FSRS has due in the next day, plus the next five most frequent words you have not met. New words go in every passage; due words are dealt out once each.
2. **Write** (`server/writing/`): everything the learner reads goes through `writeWithin`, which takes an allowed word list and sends back any word outside it until the answer is clean or the revisions run out. Callers choose the list:

   | Text | Allowed words |
   |---|---|
   | Passage | known words plus today's targets (the +1) |
   | Tap check | known words plus the passage's targets and names |
   | Context check | known words plus the word being checked |

   Rules that aren't about vocabulary, such as each new word appearing twice, are passed in as extra problems and revised in the same loop.
3. **Checks**: every distinct word gets a multiple-choice check for when you tap it. One due word per session also gets a context check: a fresh sentence whose context should not give the meaning away. Luna answers it with the word hidden, and if it still guesses right, the sentence is rewritten.
4. **Read**: tap any word to see its check, then the explanation.
5. **Grade** (`domain/grading.ts`), one grade per word per passage:

   | What happened | FSRS grade |
   |---|---|
   | Target word, not tapped | Good |
   | Tapped, then chose the right meaning | Hard |
   | Tapped, then chose wrong or "Just tell me" | Again |
   | Any other word, not tapped | not graded |
   | Context check | Good or Again, replacing the reading grade |

   A word gets an FSRS card the first time it is graded, so words you already knew only join once you look one up.

What you did in each passage is stored raw (`passages.outcome`), so grades can be re-derived if the rules change. Results are sent through a persisted TanStack Query mutation, so a passage finished offline is sent when the connection returns, even after closing the app.

## Where things live

```
src/domain/      Pure rules: lexicon, lemmatising, grading, scheduling, planning. No I/O.
src/server/      Server-only services (*.server.ts): learner, sessions, insights, writers, Luna client.
src/api/         createServerFn endpoints and the queryOptions the routes use.
src/routes/      Screens: setup, home, session reader, words, insights.
src/components/  UI, including WordQuestion, the one multiple-choice check used everywhere.
src/db/          Drizzle schema and client. Migrations in drizzle/.
scripts/         Word import, demo session, passage checker.
data/            SUBTLEX-ESP frequencies and the Spanish lemma list.
```

`/insights` tracks the two questions the experiment is testing: how often lookup grades agree with context checks, and whether "read without a lookup" on review words tracks FSRS's 90% retention target.

## Data

- `data/subtlex-esp.tsv`: SUBTLEX-ESP (Cuetos, Glez-Nosti, Barbón & Brysbaert, 2011), subtitle word frequencies, from [OSF](https://osf.io/xp6sz/). CC BY-NC-SA 4.0.
- `data/lemmatization-es.tsv`: Michal Měchura's [lemmatization-lists](https://github.com/michmech/lemmatization-lists). ODbL.

The lemma list leaves out function words and cannot tell nouns from verbs (`casa` appears only under `casar`), so `domain/function-words.ts` adds closed-class words and `domain/frequency.ts` shares ambiguous counts by evidence.
