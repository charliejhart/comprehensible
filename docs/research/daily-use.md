# How much Leer is enough?

Question: how much daily use of Leer gives meaningful Spanish vocabulary growth, and what growth should the learner expect?

Researched 29 September 2026 against Leer at `main` (`src/domain/session-plan.ts`, `src/domain/scheduling.ts`, ts-fsrs 5.4.2).

## Short answer

A session takes about 7 minutes (my estimate: 5 to 10) and introduces 5 new lemmas. The scale is linear: each extra session a day adds 5 new lemmas a day.

| Pace | Sessions a day | Minutes a day (est.) | New lemmas introduced | Retained after a year: model | Retained after a year: conservative |
|---|---|---|---|---|---|
| Minimum meaningful | 1 | ~7 | 150 a month, 1,825 a year | ~1,550 | ~1,250 |
| Solid | 2 | ~15 | 300 a month, 3,650 a year | ~3,100 | ~2,550 |
| Ambitious | 3 | ~20 to 25 | 450 a month, 5,475 a year | ~4,700 | ~3,800 |

These are all my estimates, not study results:

- **Introduced** is plain arithmetic: 5 new lemmas × sessions × days.
- **Model** comes from a simulation of Leer's own scheduler: ts-fsrs with FSRS-6 default weights, retention 0.9, and the 18-due-word cap. It assumes the learner's memory behaves like FSRS's default forgetting curve.
- **Conservative** assumes 70% of introduced words stay recognisable. I chose that figure because the FSRS defaults were fitted to flashcard data, while Leer's "Good" grade only means "not tapped".

"Retained" means the learner recognises the meaning in context. Recalling the word or producing it is much less (see Caveats).

**Milestones**, starting from the seeded 1,000 lemmas (model to conservative):

| Pace | 2,000 lemmas | 3,000 lemmas | 5,000 lemmas |
|---|---|---|---|
| 1 a day | 7.5 to 9.5 months | 16 to 19 months | 2.8 to 3.1 years |
| 2 a day | 3.5 to 5 months | 7.5 to 9.5 months | 16 to 19 months |
| 3 a day | 2.5 to 3 months | 5 to 6.5 months | 10 to 12.5 months |

**Recommendation.** Treat two sessions a day (about 15 minutes) as the default. One session a day is the floor that still gives steady growth. Three or more sessions a day pay off only once the review cap is dealt with (see "The review cap").

For comparison, the same 7 minutes spent reading natural Spanish would give tens to a few hundred words a year (see "Wide reading for the same time").

Beyond about 3,000 to 5,000 lemmas, the returns per word shrink. At that point the literature points towards adding large amounts of natural input rather than more Leer.

## Evidence

Almost every study below is about English as a second language. Transfer to Spanish is discussed at the end of this section.

### How many encounters it takes to learn a word from reading

The encounter studies:

- **Waring & Takaki (2003)** used 15 Japanese learners reading a 5,872-word graded reader with substitute words.
  - Words met 8 or more times "had a 54% chance of being learned but a less than 40% chance of being retained after three months" (p. 149). Words met fewer than 5 times had "next to zero" chance (p. 150).
  - For meaning recall (translation), words met 15 to 18 times scored 42% immediately and 6% at three months (Table 8, p. 147).
  - About half of what was gained was lost within three months (p. 149).
  - Multiple-choice scores ran about twice the translation scores (p. 150).
  - The authors suggest that most words need "well over 20 or even 30 meetings" (p. 151).
- **Pellicer-Sánchez & Schmitt (2010)** used 20 Spanish-L1 advanced learners of English reading an authentic novel of about 67,000 words, tested on Igbo words (Table 2, p. 42).
  - Words met 1 to 8 times: meaning recognition 36%, meaning recall 7%.
  - Words met 10 or more times: meaning recognition 84%, meaning recall 55%.
  - The big jump comes at 10 to 17 encounters. Gains continue at 28 or more, "but not at the same rate" (pp. 41–42).
  - There was no delayed test.
- **Horst, Cobb & Meara (1998)** used 34 Arabic-L1 learners with a simplified 21,232-word novel. They picked up about "one new word in every five" of the unknown words available: a multiple-choice gain of 4.62 (Table 2, p. 213).
  - "Sizable learning gains" came consistently only for words repeated 8 or more times (p. 215), and even those averaged about 50% (p. 220).
  - Their projection for extensive reading is about 250 words a year from 50 novels (p. 221).
- **Webb (2007)** found that each step up from 1 to 3, 7 and 10 encounters improved at least one aspect of word knowledge, and that "sizeable learning gains may occur" at 10 (abstract).
  - Pellicer-Sánchez & Schmitt (2010, p. 34) summarise the full results as receptive knowledge for about 7 in 10 words by 10 exposures, with productive knowledge at about 3 to 4 in 10. This summary is secondhand; I could not reach the full text.
- **Pellicer-Sánchez (2016)**, an eye-tracking study, found 86% form recognition, 75% meaning recognition and 55% meaning recall after 8 exposures (abstract only).
- **Rott (1999)**, with L2 German, found that two encounters already had an effect and six gave significantly more. Receptive knowledge held over four weeks; productive knowledge held for only half the participants (abstract only).

The meta-analyses:

- **Uchihara, Webb & Yanagisawa (2019)**: 26 studies, 45 effect sizes. The correlation between frequency of encounter and learning is medium, r = .34. Spacing, engagement and visual support are among the moderators (abstract).
- **Webb, Uchihara & Yanagisawa (2023)**: 24 studies. Mean effect sizes were g = 1.14 immediately and 0.93 at follow-up, but only "9–18%" of target words were learned on immediate post-tests and "less than 20%" on delayed ones.
  - Spaced encounters beat massed ones at delay, g = 1.71 against 0.58.

**Reading of the evidence.** From reading alone:

- Around 8 to 10 encounters give roughly an even chance of lasting meaning recognition.
- Meaning recall needs more, 20 or more.
- Under about 5 encounters, little survives.
- Spacing the encounters matters.

### Coverage and comprehension

The studies:

- **Hu & Nation (2000)**: 66 adults read a 673-word story at different coverage levels. Adequate comprehension (12 or more out of 14) was reached by:
  - 15 of 17 learners at 100% coverage;
  - 6 of 17 at 95%;
  - 4 of 16 at 90%;
  - none at 80% (Table 4, p. 415).

  They conclude "around 98% coverage may be needed for most learners" (p. 419).
- **Laufer & Ravenhorst-Kalovski (2010)**: 745 Israeli students.
  - Reading scores rose about 10 points for each extra 1,000 word families, even as coverage gains shrank (Table 3, p. 23).
  - They set 95% coverage (4,000 to 5,000 families) as the minimum for reading with support, and 98% (8,000 families) as optimal for reading alone (pp. 25–26).
- **Schmitt, Jiang & Grabe (2011)**: 661 learners in 8 countries. From 90% to 100% coverage the relationship with comprehension is "essentially linear", with no threshold (p. 35). 98% coverage gave about 68% comprehension of academic texts (Table 2, p. 34).
- **Kremmel et al. (2023)** tried to replicate Hu & Nation and "could not fully replicate" it (abstract). The 98% figure is a guide, not a hard threshold.

### How much reading it takes to meet each band often enough

- **Nation (2014)** estimates how much reading gives an average of 12 or more repetitions for each 1,000-family band of English (Table 4, p. 8, at 150 wpm over 40 five-day weeks):

  | Band | Words to read | Time |
  |---|---|---|
  | 2nd 1,000 | 200,000 | 7 min a day |
  | 3rd 1,000 | 300,000 | 10 min |
  | 4th 1,000 | 500,000 | 17 min |
  | 5th 1,000 | 1,000,000 | 33 min |
  | 9th 1,000 | 3,000,000 | 1 hour 40 min |

  - He calls 12 repetitions "moderately safe" and says no minimum guarantees learning (pp. 2–3).
  - He warns that at mid-frequency levels the gaps between meetings are long enough for the previous meeting to be forgotten (p. 11).
  - He says the argument does not rule out deliberate learning (pp. 13–14).
- **Nation & Wang (1999)**: for graded readers, learners should read "at least one graded reader a week", so that repetitions come before the previous meeting is forgotten (p. 369). New words should make up no more than 1 in 20 running words, and preferably 1 in 50 (p. 376).
- **For Spanish lemmas**, the second fork applied the same logic to SUBTLEX-ESP, using Leer's own lemma ranking (`data/subtlex-esp.tsv`). This is my calculation, not a study. Meeting the average lemma 12 times takes about:

  | Band | Running words |
  |---|---|
  | 1,001–2,000 | 271,000 |
  | 2,001–3,000 | 621,000 |
  | 3,001–4,000 | 1.1 million |
  | 4,001–5,000 | 1.7 million |

  - That is roughly 1.5 to 2 times Nation's English family figures. This is expected, because lemmas are narrower units than families.
  - Frequency per million falls from 72.5 at rank 1,000 to 26.7 at rank 2,000 and 5.6 at rank 5,000.

### Reading rate

- **Brysbaert (2019)**, a meta-analysis of 190 studies: adult L1 English silent reading averages 238 wpm for non-fiction and 260 wpm for fiction (abstract). L2 reading is "considerably slower… rates below 100 wpm are not uncommon" (p. 19). The L1 Spanish studies in his tables range from 203 to 314 wpm.
- **Waring & Takaki (2003)**: their learners read a graded reader at 96% coverage at a mean of 104.8 wpm (p. 141).
- **Beglar & Hunt (2014)**: most participants in year-long extensive-reading studies started below 100 wpm (Table 1, pp. 30–31). Their top gainers read 208,607 words in a year and went from 97 to 130 wpm (p. 37).
- **Beglar, Hunt & Kite (2012)** found pleasure-reading groups gained 8 to 17 wpm in a year. These figures come secondhand via Huffman (2014, pp. 21–22); the abstract says reading a book every two weeks or more was most effective.

### Extensive reading overall

- **Jeon & Day (2016)**: 49 studies. Extensive reading beat comparison groups with d = 0.57 (Table 3, pp. 254–255), and d = 0.47 for vocabulary outcomes (p. 258). Adults showed larger effects than adolescents (d = 0.70 against 0.35, p. 257).
- **Nakanishi (2015)**: 34 studies. d = 0.46 against comparison groups and 0.71 pre–post (abstract).
- **Sangers et al. (2025)**: vocabulary d = 0.50 (Table 1, p. 15). Programme length did not predict the effect, and time on task was rarely reported (pp. 17–20).

These show reliable but moderate gains. None of the meta-analyses turns reading time into words learned.

### Vocabulary size and coverage

**English, in word families.** Nation (2006) puts 98% coverage at 8,000 to 9,000 families for written text and 6,000 to 7,000 for spoken text (abstract). Coverage added by each band, written / spoken (Table 14, p. 79):

| Band | Written | Spoken |
|---|---|---|
| 1st 1,000 | 78–81% | 81–84% |
| 2nd 1,000 | 8–9% | 5–6% |
| 3rd 1,000 | 3–5% | 2–3% |
| 4th–5th, each | 3% | 1.5–3% |

**Spanish, in lemmas.** Davies (2005, Table 3, p. 109) gives the coverage of non-fiction / fiction / spoken Spanish:

- first 1,000 lemmas: 76.0 / 79.6 / 87.8%;
- first 3,000 lemmas: 88.2 / 89.6 / 94.0%.

He describes "a law of 'diminishing returns'". For the first 2,000 words, Spanish lemmas and English families give similar coverage (Table 4).

**SUBTLEX-ESP.** My calculation, with names and noise excluded, which is spoken-like subtitle register:

| Top lemmas | Coverage |
|---|---|
| 1,000 | 89.8% |
| 2,000 | 94.4% |
| 3,000 | 96.3% |
| 4,000 | 97.5% |
| 5,000 | 98.2% |

Written prose will be several points lower: compare Davies' 76 to 80% for 1,000 written lemmas.

### Spaced repetition and FSRS

- **FSRS-6**, from the FSRS algorithm wiki (open-spaced-repetition):
  - Retrievability is R(t, S) = (1 + factor · t/S)^(−w20), with the factor chosen so that R(S, S) = 0.9.
  - Initial stability is w0 to w3, one per first grade.
  - Same-day reviews change stability through w17 to w19.
  - ts-fsrs 5.4.2 ships default w20 = 0.1542, learning steps of 1 and 10 minutes, and a maximum interval of 36,500 days (`node_modules/ts-fsrs/dist/index.mjs`).
- **The FSRS benchmark** (open-spaced-repetition/srs-benchmark) uses 10,000 Anki collections with 519 million reviews. FSRS-6 with optimised parameters scores log loss 0.384 and AUC 0.683.
  - Its defaults are therefore fitted to Anki flashcard users, not to reading.
- **The research lineage**:
  - Ye, Su & Cao (2022, KDD) built the memory model from 220 million MaiMemo review logs and scheduled by stochastic shortest path. They report a 12.6% improvement over earlier methods (abstract).
  - Su et al. (2023, TKDE) report 64% less prediction error and 17% less review cost (abstract).
- **The spacing effect**:
  - Cepeda et al. (2006) synthesised 839 assessments from 317 experiments. The best gap grows with the retention interval (abstract).
  - Cepeda et al. (2008) found the optimal gap falls from 20–40% of a one-week test delay to 5–10% of a one-year delay (abstract).
  - In L2 learning specifically, Kim & Webb (2022; 48 experiments) found a medium-to-large spacing effect. They found expanding and equal spacing statistically equivalent (abstract).
  - Nakata (2015) found a small advantage for expanding spacing, and a larger effect from spacing at all (abstract).

No FSRS source gives a figure for reviews per learned word. The review-load figures below come from simulating ts-fsrs directly.

### How far this transfers to Spanish

**Evidence from Spanish itself is thin.**

- **Pulido (2003, 2007)** studied adult L2 Spanish readers. Reading proficiency and the share of known words in a passage strongly affected how well learners inferred and kept new words (abstracts only). Neither study gives encounter-count figures.
- **Pellicer-Sánchez & Schmitt (2010)** used Spanish-L1 readers, but they were reading English.

**Why the English results transfer only roughly:**

- **Units differ.** Spanish lemmas are not English word families, although Davies finds similar coverage at 1,000 to 2,000 words.
- **Cognates help.** The nonword designs above remove cognates, so an English-L1 learner of Spanish should, if anything, learn faster than those studies show. This is an inference, not a finding.
- **Word length varies.** Reading rates differ by language because word length differs (Brysbaert 2019).

## Leer arithmetic

### Minutes per session (estimate)

- **Running words:** 3 passages × 120 to 180 words = 360 to 540, about 450 on average. The demo session has 323.
- **Reading time:** at 100 wpm, about the rate of the L2 readers above, that is 3.6 to 5.4 minutes. At 150 wpm it is 2.4 to 3.6.
- **Lookups:** a tap and a multiple-choice check take perhaps 10 to 15 seconds. A session has about 5 lookups for new words in the first passage, plus about 2 misses among 18 due words at 90% retention. That comes to 1.5 to 2 minutes.
- **Context check:** about half a minute.
- **Total:** about 6 to 8 minutes, so I use 7 in this document. No study measures this; time a week of sessions to replace it.

The time a session takes does not grow as the review load grows, because due words are folded into passages of fixed length.

### Encounters per new word

**Day one.** Each new word is met at least twice in each of three passages, so at least 6 times. The demo session gives 6 to 9. That falls in the 5-to-8 band where Pellicer-Sánchez & Schmitt found 45% meaning recognition and 11% recall, and just below Waring & Takaki's 8-meeting mark. On its own, day one is not enough.

**Leer adds three things reading alone does not:**

1. **A meaning check with feedback on the first tap.** This is intentional learning, which the incidental studies exclude.
2. **Spaced re-encounters scheduled by FSRS.** For a word looked up at first sight and then read cleanly, ts-fsrs schedules reviews on days 1, 3, 10, 29, 77, 188 and 427 (my trace).

   | Period | Encounters |
   |---|---|
   | First month | about 10 (6 on day one, 4 reviews) |
   | First year | about 13 to 14 (simulated) |

   The first month already reaches the 10+ band where Pellicer-Sánchez & Schmitt found 84% recognition and 55% recall, and the encounters are spaced. Webb et al. (2023) found spaced encounters roughly three times as effective as massed ones at delay.
3. **Unscheduled meetings.** Words being learned are allowed in every passage, so they turn up without being graded. I cannot size this effect.

### The review cap

`planSession` takes at most 18 due words and always adds 5 new ones.

In the simulation, due words per session reach:

| Point | Due words per session |
|---|---|
| Day 30 | ~14 |
| One year | ~40 |
| Two years | ~53 |

Steady demand is about 8 to 10 due words for each new word a session introduces. The cap starts to bind from about week 3:

| Point | Sessions over the cap |
|---|---|
| Day 30 | 23% |
| Day 60 | 62% |

Because both numbers are per session, doing more sessions a day does not help.

With the cap, words become overdue:

| Point | 1 a day | 2 a day | 3 a day |
|---|---|---|---|
| After one year | ~900 | ~1,800 | ~2,700 |

Retention at one year drops from about 95% (uncapped) to 85% (capped). It holds up that well only because FSRS-6's forgetting curve has a long, flat tail, which is optimistic for words met only a few times.

At the current cap, about 2 new words per session would keep the queue bounded for the first year.

This is the main reason the "ambitious" row should be read as an upper bound.

### Wide reading for the same time (estimate)

At 100 wpm, 7 minutes a day is about 700 words a day, or 255,000 a year. By the lemma frequencies above:

- a rank-2,000 lemma turns up about once every 53 days;
- a rank-5,000 lemma turns up about once every 8 months.

Applying the published pick-up rates to that volume gives, at best, a few hundred words a year:

| Source of rate | Rate | Per year |
|---|---|---|
| Horst et al. (1998) | about 1 word per 4,600 words read | ~55 words |
| Waring & Takaki (2003), 3-month meaning recognition | about 1 per 1,000 words, with engineered repetition | ~250 words |
| Horst et al.'s own projection | 50 novels | ~250 words |

Leer's session design delivers each new word 6 or more times in about 450 words, and then brings it back on schedule. For the same minutes, that is roughly 5 to 25 times the word count. This fits Nation (2014, pp. 13–14) and Horst et al. (1998, p. 221), who both advise deliberate work on high-frequency words.

### What each milestone buys

| Lemmas | Subtitle-like speech | Written Spanish | What that allows |
|---|---|---|---|
| 1,000 | ~90% | 76–80% | Leer-style controlled text |
| 2,000 | ~94% | ~84–86% | Graded readers and easy conversation. Below the 95% floor for unassisted reading |
| 3,000 | ~96% | ~88–90% | Most TV dialogue with some help. Upper graded readers |
| 5,000 | ~98% | about 94–96% | Laufer & Ravenhorst-Kalovski's minimum for authentic reading with support |

The written figure at 5,000 is by analogy with English: Laufer & Ravenhorst-Kalovski's 5,000 families gave 94%, plus about 2% for proper nouns.

The subtitle column is from SUBTLEX-ESP, my calculation. Written figures are from Davies (2005) at 1,000 and 3,000 lemmas; the 2,000 figure is from Davies' Table 4.

98% of written text needs about 8,000 to 9,000 English families (Nation 2006), which is beyond what Leer's plan reaches.

### How the simulation works

`docs/research/daily-use-sim.mjs` (run with `node docs/research/daily-use-sim.mjs`). It uses ts-fsrs 5.4.2 with retention 0.9 and fuzz on.

- **Sessions:** 1 to 3 a day. Each session has three passages 4 minutes apart.
- **Due words:** those due within the next 24 hours, most overdue first, capped at 18 and dealt out once each.
- **New words, graded in every passage:**
  - First passage: Hard or Again, 50/50.
  - Later passages: Good 90% of the time, otherwise Hard.
- **Due words:** recalled with probability equal to FSRS retrievability, which gives Good. A miss gives Hard or Again, 50/50.

A sensitivity run with the learner's true stability halved lowered the one-year totals by 8 to 9%.

## Caveats

- **Recognition, not use.**
  - Leer measures whether a meaning is recognised in context.
  - Recall and production lag well behind recognition. In Waring & Takaki, multiple-choice scores were about double the translation scores (p. 150). In Pellicer-Sánchez & Schmitt, words met 10 or more times reached 84% recognition but 55% recall (Table 2).
  - Treat the table as reading vocabulary.
- **Lenient grading.**
  - "Read without a lookup" counts as Good, even if the learner skimmed past the word or guessed it from context.
  - FSRS defaults were fitted to Anki flashcard reviews, where Good means recalled.
  - The `/insights` page, which compares lookups with context checks, is the right place to check the model and the 70% conservative figure against this learner.
- **Denser than natural text.**
  - The first passage of each session carries 5 new words twice each. That is 10 unknown tokens in about 150, so coverage is roughly 93%, not the 98% the design aims for. Coverage rises in passages 2 and 3.
  - At that density, Hu & Nation found only a third of learners understood adequately without help. The tap check provides the help.
  - LLM passages written round target words are also less natural than the texts in any of these studies. Webb (2007) and Chen & Truscott (2010) suggest short contrived contexts can overstate learning.
- **Diminishing returns.**
  - Each extra 1,000 lemmas adds less coverage: the 2nd 1,000 adds about 5 to 8%, the 3rd about 2 to 4%, and the 4th and 5th about 1.5 to 3% each (Davies 2005; Nation 2006).
  - Words beyond about 3,000 to 5,000 are rare enough that meeting them in natural reading takes 0.5 to 3 million running words per band (Nation 2014; my SUBTLEX estimate).
  - At that stage the literature favours large amounts of natural input (graded readers, then authentic reading at about 98% coverage), alongside or instead of more targeted sessions.
  - Word knowledge also deepens through varied contexts that Leer cannot supply on its own.
- **Word list quality.** Past a few thousand lemmas, the SUBTLEX-ESP ranking reflects subtitles translated mostly from English. The README also notes that the lemma list cannot tell nouns from verbs. Later new words will be noisier.
- **Mostly English-L2 evidence.** See "How far this transfers to Spanish".

## References

- Beglar, D., & Hunt, A. (2014). Pleasure reading and reading rate gains. *Reading in a Foreign Language*, 26(1), 29–48. https://files.eric.ed.gov/fulltext/EJ1031315.pdf
- Beglar, D., Hunt, A., & Kite, Y. (2012). The effect of pleasure reading on Japanese university EFL learners' reading rates. *Language Learning*, 62(3), 665–703. https://doi.org/10.1111/j.1467-9922.2011.00651.x (abstract only; group gains via Huffman 2014)
- Brysbaert, M. (2019). How many words do we read per minute? A review and meta-analysis of reading rate. *Journal of Memory and Language*, 109, 104047. https://doi.org/10.1016/j.jml.2019.104047
- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. *Psychological Bulletin*, 132(3), 354–380. https://doi.org/10.1037/0033-2909.132.3.354 (abstract only)
- Cepeda, N. J., Vul, E., Rohrer, D., Wixted, J. T., & Pashler, H. (2008). Spacing effects in learning: A temporal ridgeline of optimal retention. *Psychological Science*, 19(11), 1095–1102. https://doi.org/10.1111/j.1467-9280.2008.02209.x (abstract only)
- Chen, C., & Truscott, J. (2010). The effects of repetition and L1 lexicalization on incidental vocabulary acquisition. *Applied Linguistics*, 31(5), 693–713. https://doi.org/10.1093/applin/amq031 (abstract only)
- Cuetos, F., Glez-Nosti, M., Barbón, A., & Brysbaert, M. (2011). SUBTLEX-ESP: Spanish word frequencies based on film subtitles. *Psicológica*, 32, 133–143. https://files.eric.ed.gov/fulltext/EJ954706.pdf
- Davies, M. (2005). Vocabulary range and text coverage: Insights from the forthcoming Routledge Frequency Dictionary of Spanish. In *Selected Proceedings of the 7th Hispanic Linguistics Symposium* (pp. 106–115). Cascadilla. http://www.lingref.com/cpp/hls/7/paper1091.pdf
- Davies, M., & Face, T. L. (2006). Vocabulary coverage in Spanish textbooks: How representative is it? In *Selected Proceedings of the 9th Hispanic Linguistics Symposium* (pp. 132–143). Cascadilla. http://www.lingref.com/cpp/hls/9/paper1373.pdf
- Elgort, I., Brysbaert, M., Stevens, M., & Van Assche, E. (2018). Contextual word learning during reading in a second language: An eye-movement study. *Studies in Second Language Acquisition*, 40(2), 341–366. https://doi.org/10.1017/S0272263117000109 (abstract only)
- Horst, M., Cobb, T., & Meara, P. (1998). Beyond *A Clockwork Orange*: Acquiring second language vocabulary through reading. *Reading in a Foreign Language*, 11(2), 207–223. https://scholarspace.manoa.hawaii.edu/items/bffcb396-4dfd-4b3e-92eb-dc6b1d880bd7
- Hu, M. H.-c., & Nation, I. S. P. (2000). Unknown vocabulary density and reading comprehension. *Reading in a Foreign Language*, 13(1), 403–430. https://scholarspace.manoa.hawaii.edu/items/dfe724c0-c66f-4afe-9164-d6c6a59585d4
- Huffman, J. (2014). Reading rate gains during a one-semester extensive reading course. *Reading in a Foreign Language*, 26(2), 17–33. https://files.eric.ed.gov/fulltext/EJ1044344.pdf
- Jeon, E.-Y., & Day, R. R. (2016). The effectiveness of ER on reading proficiency: A meta-analysis. *Reading in a Foreign Language*, 28(2), 246–265. https://files.eric.ed.gov/fulltext/EJ1117026.pdf
- Kim, S. K., & Webb, S. (2022). The effects of spaced practice on second language learning: A meta-analysis. *Language Learning*, 72(1), 269–319. https://doi.org/10.1111/lang.12479 (abstract only)
- Kremmel, B., Indrarathne, B., Kormos, J., & Suzuki, S. (2023). Unknown vocabulary density and reading comprehension: Replicating Hu and Nation (2000). *Language Learning*, 73(4), 1127–1163. https://doi.org/10.1111/lang.12622 (abstract only)
- Laufer, B., & Ravenhorst-Kalovski, G. C. (2010). Lexical threshold revisited: Lexical text coverage, learners' vocabulary size and reading comprehension. *Reading in a Foreign Language*, 22(1), 15–30. https://scholarspace.manoa.hawaii.edu/items/eaead47e-853e-4797-ba6f-596df150c1d7
- Nakanishi, T. (2015). A meta-analysis of extensive reading research. *TESOL Quarterly*, 49(1), 6–37. https://doi.org/10.1002/tesq.157 (abstract only)
- Nakata, T. (2015). Effects of expanding and equal spacing on second language vocabulary learning. *Studies in Second Language Acquisition*, 37(4), 677–711. https://doi.org/10.1017/S0272263114000825 (abstract only)
- Nation, I. S. P. (2006). How large a vocabulary is needed for reading and listening? *Canadian Modern Language Review*, 63(1), 59–82. https://doi.org/10.3138/cmlr.63.1.59 (author PDF: https://www.wgtn.ac.nz/__data/assets/pdf_file/0018/1626120/2006-How-large-a-vocab.pdf)
- Nation, I. S. P. (2014). How much input do you need to learn the most frequent 9,000 words? *Reading in a Foreign Language*, 26(2), 1–16. https://files.eric.ed.gov/fulltext/EJ1044345.pdf
- Nation, P., & Wang Ming-tzu, K. (1999). Graded readers and vocabulary. *Reading in a Foreign Language*, 12(2), 355–380. https://scholarspace.manoa.hawaii.edu/bitstreams/629c518f-7515-496a-b26e-bc635829519d/download
- open-spaced-repetition. The Algorithm (FSRS wiki). https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
- open-spaced-repetition. srs-benchmark. https://github.com/open-spaced-repetition/srs-benchmark
- Pellicer-Sánchez, A. (2016). Incidental L2 vocabulary acquisition from and while reading: An eye-tracking study. *Studies in Second Language Acquisition*, 38(1), 97–130. https://doi.org/10.1017/S0272263115000224 (abstract only)
- Pellicer-Sánchez, A., & Schmitt, N. (2010). Incidental vocabulary acquisition from an authentic novel: Do *Things Fall Apart*? *Reading in a Foreign Language*, 22(1), 31–55. https://scholarspace.manoa.hawaii.edu/items/76a5c5bd-9566-44e8-89db-d69637dbb0e2
- Pulido, D. (2003). Modeling the role of second language proficiency and topic familiarity in second language incidental vocabulary acquisition through reading. *Language Learning*, 53(2), 233–284. https://doi.org/10.1111/1467-9922.00217 (abstract only)
- Pulido, D. (2007). The effects of topic familiarity and passage sight vocabulary on L2 lexical inferencing and retention through reading. *Applied Linguistics*, 28(1), 66–86. https://doi.org/10.1093/applin/aml049 (abstract only)
- Rott, S. (1999). The effect of exposure frequency on intermediate language learners' incidental vocabulary acquisition and retention through reading. *Studies in Second Language Acquisition*, 21(4), 589–619. https://doi.org/10.1017/S0272263199004039 (abstract only)
- Sangers, N. L., van der Sande, L., Welie, C., Dobber, M., & van Steensel, R. (2025). Learning a language through reading: A meta-analysis. *Educational Psychology Review*, 37, 96. https://doi.org/10.1007/s10648-025-10068-6
- Schmitt, N., Jiang, X., & Grabe, W. (2011). The percentage of words known in a text and reading comprehension. *The Modern Language Journal*, 95(1), 26–43. https://doi.org/10.1111/j.1540-4781.2011.01146.x
- Su, J., Ye, J., Nie, L., Cao, Y., & Chen, Y. (2023). Optimizing spaced repetition schedule by capturing the dynamics of memory. *IEEE Transactions on Knowledge and Data Engineering*, 35(10), 10085–10097. https://doi.org/10.1109/TKDE.2023.3251721 (abstract only)
- Uchihara, T., Webb, S., & Yanagisawa, A. (2019). The effects of repetition on incidental vocabulary learning: A meta-analysis of correlational studies. *Language Learning*, 69(3), 559–599. https://doi.org/10.1111/lang.12343 (abstract only)
- Waring, R., & Takaki, M. (2003). At what rate do learners learn and retain new vocabulary from reading a graded reader? *Reading in a Foreign Language*, 15(2), 130–163. https://scholarspace.manoa.hawaii.edu/items/ccb7d92d-dd93-4d44-897f-1a147b667202
- Webb, S. (2007). The effects of repetition on vocabulary knowledge. *Applied Linguistics*, 28(1), 46–65. https://doi.org/10.1093/applin/aml048 (abstract only; detailed results via Pellicer-Sánchez & Schmitt 2010)
- Webb, S., Uchihara, T., & Yanagisawa, A. (2023). How effective is second language incidental vocabulary learning? A meta-analysis. *Language Teaching*, 56(2), 161–180. https://doi.org/10.1017/S0261444822000507
- Ye, J., Su, J., & Cao, Y. (2022). A stochastic shortest path algorithm for optimizing spaced repetition scheduling. In *Proceedings of the 28th ACM SIGKDD Conference on Knowledge Discovery and Data Mining* (pp. 4381–4390). https://doi.org/10.1145/3534678.3539081 (abstract only)
