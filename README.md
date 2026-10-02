# Leer

Spanish vocabulary through reading. Each session is a few short passages written by an LLM using only words you know, plus a handful of new ones met several times in context. Reading a word is the review: FSRS (FSRS-6, via `ts-fsrs`) schedules when you next meet it.

## Running it

Leer is a Cloudflare Worker: TanStack Start serves the app, D1 holds everything, and a Queue writes sessions in the background. Locally, `pnpm dev` runs the same Worker in workerd, with local D1 and Queues.

```bash
mise trust && mise install   # Node 24 and pnpm, pinned in mise.toml
pnpm install
cp .env.example .env.local   # then add OPENAI_API_KEY; wrangler reads it as a secret
pnpm db:setup                # local D1: migrations, ranked lemmas, the lemma list
pnpm dev                     # http://localhost:3000
```

The first visit asks how many of the most common words you know, then queues a session. With Luna on high reasoning, writing one takes a few minutes; later sessions are queued as soon as the previous one ends, so they are usually ready when you open the app.

To try the reader without an API key, `pnpm demo` loads a session Luna wrote in advance with the same prompts. It won't replace a session that's waiting unless you pass `--replace`.

Other commands: `pnpm test`, `pnpm typecheck`, `pnpm check` (Biome), `pnpm cf-typegen` after changing `wrangler.jsonc`.

## Evals

Which model, version, effort and prompts write the passages is decided by an eval threshold ([ADR 0002](docs/adr/0002-configurations-chosen-by-eval-threshold.md)): the cheapest configuration that meets it is used. Evals run on demand and need `OPENAI_API_KEY` and, for the judge and solver, `ANTHROPIC_API_KEY` in `.env.local`.

```bash
mise run eval:generate                       # the generated cases (already committed)
mise run eval:pull                           # freeze thumbs-down and recent passages as real cases
mise run eval                                # every case against the current configuration
mise run eval -- --model gpt-5.6-luna --effort medium --set real
mise run eval:capacity                       # due words a passage can carry; prints the appearance budget
mise run eval:calibrate -- export eval/runs/<run>.json   # blind-rate the judge's passages
mise run eval:calibrate -- score eval/runs/<run>.json    # trust the judge at 80% agreement or more
```

Each run is saved to `eval/runs/` with its configuration and prompt version, which is also recorded on every production passage. The limits are in `scripts/eval/threshold.ts`. A thumbs down on a passage in the reader marks it for `eval:pull`.

## Deploying

mise puts the project's own wrangler on your PATH, the same version the Vite plugin uses, so `wrangler` in this directory needs no global install. Once per Cloudflare account:

```bash
wrangler login
mise run cf:provision   # creates D1 (in western Europe) and the queue, writes the
                        # database id into wrangler.jsonc, asks for the OpenAI key,
                        # then migrates and seeds the remote D1
```

Then `mise run deploy` (or `pnpm run deploy`; plain `pnpm deploy` is a built-in pnpm command) whenever you want to ship. On an iPhone, open the Worker's URL in Safari, then Share → Add to Home Screen.

Leer has no login of its own, so Cloudflare Access guards it: in the dashboard, Workers & Pages → leer → Settings → Domains & Routes, enable Cloudflare Access on the `workers.dev` route and allow only your email. Preview URLs are off in `wrangler.jsonc`, so that route is the only way in.

The Workers Paid plan ($5 a month) is the realistic choice. Seeding writes about 525,000 rows, over the free plan's 100,000 a day, and preparing a session makes around 40 model calls and is likely to need more than the free plan's 10 ms of CPU time per invocation.

## How a session works

1. **Plan** (`domain/session-plan.ts`): a session has an appearance budget, the target appearances its passages can carry ([ADR 0003](docs/adr/0003-session-room-from-measured-capacity.md)). Words FSRS has due in the next day take their room first. New words get what is left, at most as many as the first passage can carry at 95% known (3 today), and go in every passage; due words are dealt out once each. Each passage has a different theme.
2. **Write** (`server/writing/`): everything the learner reads goes through `writeWithin`, which takes an allowed word list and sends back any word outside it until the answer is clean or the revisions run out. Callers choose the list:

   | Text | Allowed words |
   |---|---|
   | Passage | known words plus today's targets (the +1) |
   | Tap check | known words plus the passage's targets and names |
   | Context check | known words plus the word being checked |

   Rules that aren't about vocabulary, such as each new word appearing twice, are passed in as extra problems and revised in the same loop.

   A passage is also revised until its expected coverage reaches 98%: seeded words count as known, scheduled words at the 85% desired retention, and today's new words are left out ([ADR 0001](docs/adr/0001-measured-expected-coverage.md)).
3. **Checks**: every distinct word gets a multiple-choice check for when you tap it. Two due words per session, chosen at random from different passages, also get a context check: a fresh sentence whose context should not give the meaning away. Luna answers it with the word hidden, and if it still guesses right, the sentence is rewritten.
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

`CONTEXT.md` defines the project's terms (passage, due word, expected coverage and so on), and `docs/adr/` records the decisions behind them.


```
src/domain/      Pure rules: lexicon, lemmatising, grading, scheduling, planning. No I/O.
src/server.ts    The Worker: Start's request handler plus the queue consumer that writes sessions.
src/server/      Server-only services (*.server.ts): learner, sessions, insights, writers, Luna client.
                 platform.server.ts is the one module that touches Cloudflare bindings.
src/api/         createServerFn endpoints and the queryOptions the routes use.
src/routes/      Screens: setup, home, session reader, words, insights.
src/components/  UI, including WordQuestion, the one multiple-choice check used everywhere.
src/db/          Drizzle schema and D1 client. Migrations in drizzle/, applied by wrangler.
scripts/         Seed SQL, demo session, fixture checkers. They read data/ directly.
data/            SUBTLEX-ESP frequencies and the Spanish lemma list.
```

`/insights` tracks the two questions the experiment is testing: how often lookup grades agree with context checks, and whether "read without a lookup" on review words tracks FSRS's 85% retention target.

## Data

- `data/subtlex-esp.tsv`: SUBTLEX-ESP (Cuetos, Glez-Nosti, Barbón & Brysbaert, 2011), subtitle word frequencies, from [OSF](https://osf.io/xp6sz/). CC BY-NC-SA 4.0.
- `data/lemmatization-es.tsv`: Michal Měchura's [lemmatization-lists](https://github.com/michmech/lemmatization-lists). ODbL.

In D1 the lemma list is the `forms` table; each text loads only the rows its words need, because the whole list is too big for a Worker's memory. The list leaves out function words and cannot tell nouns from verbs (`casa` appears only under `casar`), so `domain/function-words.ts` adds closed-class words and `domain/frequency.ts` shares ambiguous counts by evidence.
