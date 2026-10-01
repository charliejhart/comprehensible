import { fsrs, generatorParameters, createEmptyCard, Rating, State } from "ts-fsrs";

const args = Object.fromEntries(process.argv.slice(2).map(a => a.split("=")));
const PER_DAY = Number(args.perDay ?? 1);
const DAYS = Number(args.days ?? 365);
const SEED = Number(args.seed ?? 1);
// "memory": multiply the learner's true stability relative to what FSRS believes (1 = calibrated).
const MEMORY = Number(args.memory ?? 1);
const NEW = Number(args.newWords ?? 5);
const CAP = Number(args.cap ?? 18);

let s = SEED;
const rand = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
Math.random = rand; // ts-fsrs fuzz uses its own seeded alea, fine either way

const f = fsrs(generatorParameters({ request_retention: 0.9, enable_fuzz: true }));
const DAY = 86400000;
const t0 = Date.UTC(2026, 0, 1, 8, 0);
// Sessions spread over a 12-hour waking day; any number per day.
const offsets = Array.from({ length: PER_DAY }, (_, i) => (PER_DAY === 1 ? 0 : (i * 12) / (PER_DAY - 1))).map(h => h * 3600000);

const cards = []; // {card, trueS, lastReview, reviews, lapses}
// True memory: we track the learner's "true" state as FSRS's own model with stability scaled by MEMORY.
function trueR(c, now) {
  if (!c.card.last_review) return 0;
  const elapsedDays = (now - c.card.last_review.getTime()) / DAY;
  return f.forgetting_curve(elapsedDays, c.card.stability * MEMORY);
}
function grade(c, now, rating) {
  const { card } = f.next(c.card, new Date(now), rating);
  c.card = card; c.reviews++;
}
let totalReviews = 0, sessionsRun = 0;
const dueCounts = [];
const perDayLog = [];
let backlogMax = 0; const timeline=[];
for (let d = 0; d < DAYS; d++) {
  let dayReviews = 0;
  for (const off of offsets) {
    const t = t0 + d * DAY + off;
    const planTime = t - 60000; // planned just before (app plans at end of previous session)
    const horizon = planTime + DAY;
    const dueAll = cards.filter(c => c.card.due.getTime() <= horizon).sort((a, b) => a.card.due - b.card.due);
    backlogMax = Math.max(backlogMax, dueAll.length);
    const due = dueAll.slice(0, CAP);
    dueCounts.push(dueAll.length);
    const fresh = [];
    for (let i = 0; i < NEW; i++) { const c = { card: createEmptyCard(new Date(t)), reviews: 0, lapses: 0, born: d }; cards.push(c); fresh.push(c); }
    // three passages, 4 minutes apart; due words dealt round-robin
    for (let p = 0; p < 3; p++) {
      const now = t + p * 4 * 60000;
      for (const c of fresh) {
        if (p === 0) grade(c, now, rand() < 0.5 ? Rating.Hard : Rating.Again);
        else grade(c, now, rand() < 0.9 ? Rating.Good : Rating.Hard);
        dayReviews++;
      }
      due.forEach((c, i) => {
        if (i % 3 !== p) return;
        const r = trueR(c, now);
        if (rand() < r) grade(c, now, Rating.Good);
        else { c.lapses++; grade(c, now, rand() < 0.5 ? Rating.Hard : Rating.Again); }
        dayReviews++;
      });
    }
    sessionsRun++;
  }
  totalReviews += dayReviews;
  if ([30,90,180,365,547,730].includes(d+1)) { const nowT=t0+(d+1)*DAY; timeline.push([d+1, Math.round(cards.reduce((a,c)=>a+trueR(c,nowT),0)), cards.filter(c=>c.card.due.getTime()<=nowT).length]); }
  perDayLog.push(dayReviews);
}
const end = t0 + DAYS * DAY;
const introduced = cards.length;
const expectedKnown = cards.reduce((a, c) => a + trueR(c, end), 0);
const mature = cards.filter(c => c.card.stability * MEMORY >= 21).length;
const matureStrict = cards.filter(c => c.card.stability * MEMORY >= 90).length;
const reviewsPerWord = cards.reduce((a, c) => a + c.reviews, 0) / introduced;
const firstYearCohort = cards.filter(c => c.born < 30);
const reviewsFirstCohort = firstYearCohort.reduce((a, c) => a + c.reviews, 0) / firstYearCohort.length;
const lapsesFirstCohort = firstYearCohort.reduce((a, c) => a + c.lapses, 0) / firstYearCohort.length;
const last30 = dueCounts.slice(-30 * PER_DAY);
const avgDueLast30 = last30.reduce((a, b) => a + b, 0) / last30.length;
const capped = dueCounts.filter(x => x > CAP).length / dueCounts.length;
const month = (m) => { const upto = t0 + m * 30 * DAY; const cs = cards.filter(c => c.card.last_review && c.born < m*30); return cs.reduce((a,c)=>a+trueR(c, upto),0); };
console.log(JSON.stringify({
  perDay: PER_DAY, days: DAYS, memory: MEMORY, introduced,
  expectedKnownAtEnd: Math.round(expectedKnown),
  retainedShare: +(expectedKnown / introduced).toFixed(3),
  stability21plus: mature, stability90plus: matureStrict,
  reviewsPerWordIncludingDay0: +reviewsPerWord.toFixed(2),
  reviewsPerWordFirst30DayCohort: +reviewsFirstCohort.toFixed(2),
  lapsesPerWordFirst30DayCohort: +lapsesFirstCohort.toFixed(2),
  avgDueWordsPerSessionLast30Days: +avgDueLast30.toFixed(1),
  shareOfSessionsOverCap: +capped.toFixed(3),
  backlogMax,
  timeline: timeline.map(x=>x.join(':')).join(' '),
  reviewsPerDayLast30: +(perDayLog.slice(-30).reduce((a,b)=>a+b,0)/30).toFixed(1),
}));
