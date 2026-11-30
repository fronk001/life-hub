// Brings a record written by older code up to the shape this code expects.
// The starting set only applies to a brand-new record, so a change to a
// ritual's schedule or steps reaches Fred's live record through here.
//
// Every device runs this on whatever it loads (engine.js), so each step
// must be pure and idempotent: two devices doing it must agree, and a step
// only touches what is still in its old shape. Bump VERSION with each step.

import { addDays } from './dates.js';
import { defaultPenalty } from './penalty.js';

export const VERSION = 10;

const clone = (x) => JSON.parse(JSON.stringify(x));

export const GYM_LAUNCHER = {
  id: 'gym', label: 'Open Gym app', short: 'Open app', where: 'everywhere',
  url: 'https://fronk001.github.io/gym/', phoneUrl: 'x-safari-https://fronk001.github.io/gym/',
};
// The fast portfolio app (../portfolio-app): the tracker's figures, worked out
// ahead, opening at once. The full Streamlit tracker, where trades, imports
// and edits are made, is linked at the bottom of every screen there.
export const PORTFOLIO_LAUNCHER = {
  id: 'portfolio', label: 'Portfolio tracker', where: 'everywhere',
  url: 'https://fronk001.github.io/portfolio-app/', phoneUrl: 'x-safari-https://fronk001.github.io/portfolio-app/',
};
export const GYM_FEATURED = {
  title: 'Gym, 4× a week',
  phoneTitle: 'Gym · 4× a week',
  blurb: 'Legs, chest and shoulders, back and biceps, in turn. Tick your sets in the Gym app: this ticks itself.',
  doneLabel: 'Mark gym done',
};
// 30 Nov 2026, Fred: Mongolian twice a week, longer sessions, instead of
// five minutes every day.
export const MONGOLIAN_HABIT = {
  freq: { type: 'weekly', times: 2 },
  sub: '2× per week · 30 min each',
  featured: {
    title: 'Mongolian, 2× a week',
    phoneTitle: 'Mongolian · 2× a week',
    blurb: 'Two proper sessions a week, 30 minutes each. Open the app and settle in: a finished lesson ticks this by itself.',
    doneLabel: 'Mark session done',
  },
};
// The weeks Fred says he kept to riding and reading, which weren't all ticked:
// Monday 28 September up to the week ending Sunday 29 November.
const FILLED_WEEKS = { first: '2026-09-28', last: '2026-11-23' };

// Which screen each weekly review step opens (the `does` a step can have).
const REVIEW_DOES = { score: 'score', goals: 'week-goals', plan: 'plan', check: 'check-goals' };

const STEPS = {
  // 29 Sep 2026, Fred: groceries move to Mondays (the run and the Bonus week
  // start then), the money review to "between the 25th and the end of the
  // month", and the weekly review's steps open the screens that do them.
  // `since` keeps the move from making anything overdue retroactively:
  // Monday 28 September, the day before, was never a groceries day.
  2(s) {
    const ritual = (id) => (s.rituals || []).find((r) => r.id === id);
    const groceries = ritual('groceries');
    if (groceries && groceries.schedule.type === 'weekly' && groceries.schedule.weekday === 7) {
      groceries.schedule = { type: 'weekly', weekday: 1, since: '2026-09-29' };
      groceries.scheduleLabel = 'Weekly · Monday';
    }
    const money = ritual('money');
    if (money && money.schedule.type === 'monthly' && !money.schedule.from) {
      money.schedule = { type: 'monthly', from: 25, since: '2026-09-29' };
      money.scheduleLabel = 'Monthly · 25th to end';
    }
    const review = ritual('review');
    for (const step of (review && review.steps) || []) {
      if (REVIEW_DOES[step.id] && !step.does) step.does = REVIEW_DOES[step.id];
    }
  },
  // 29 Sep 2026, Fred: every week goal missed costs 5 euros for Luna, from
  // this week on (Monday 28 September).
  3(s) {
    if (!s.penalty) s.penalty = defaultPenalty();
  },
  // 16 Oct 2026, Fred: a finished Mongolian lesson ticks the Mongolian habit
  // by itself (core/links.js), from today on: earlier days stay as they are.
  4(s) {
    const mn = (s.habits || []).find((h) => h.launcherId === 'mongolian' || h.id === 'mn');
    if (mn && !mn.link) mn.link = { app: 'mongolian', since: '2026-10-16' };
  },
  // 16 Oct 2026, Fred: on the phone, "Open app" opens Mongolian in Safari
  // itself, not in the browser sheet an installed web app opens links in.
  // x-safari-https: is iOS's own scheme for that (iOS 17 and later).
  5(s) {
    const mn = (s.launchers || []).find((l) => l.id === 'mongolian');
    if (mn && !mn.phoneUrl && /^https:\/\//i.test(mn.url || '')) mn.phoneUrl = `x-safari-${mn.url}`;
  },
  // 16 Oct 2026, Fred: the new Gym app (../gym) ticks the Gym habit by
  // itself, on any day a set is ticked there, from today on.
  6(s) {
    const gym = (s.habits || []).find((h) => h.id === 'gym');
    if (gym && !gym.link) gym.link = { app: 'gym', since: '2026-10-16' };
  },
  // 16 Oct 2026, Fred: Gym gets what Mongolian has, its own green card with
  // an "Open app" button (on the phone in Safari itself, like Mongolian's).
  7(s) {
    s.launchers = s.launchers || [];
    if (!s.launchers.some((l) => l.id === 'gym')) s.launchers.push(GYM_LAUNCHER);
    const gym = (s.habits || []).find((h) => h.id === 'gym');
    if (gym && !gym.launcherId) gym.launcherId = 'gym';
    if (gym && !gym.featured) gym.featured = { ...GYM_FEATURED };
  },
  // 26 Oct 2026, Fred: the Portfolio tracker button opens the fast app instead
  // of the slow Streamlit copy (or the laptop-only one before 29 Sep); on the
  // phone in Safari itself, like Mongolian's and Gym's.
  8(s) {
    const portfolio = (s.launchers || []).find((l) => l.id === 'portfolio');
    if (portfolio && /^https:\/\/[^/]+\.streamlit\.app\/|^http:\/\/localhost:8510\//i.test(portfolio.url || '')) {
      Object.assign(portfolio, { url: PORTFOLIO_LAUNCHER.url, phoneUrl: PORTFOLIO_LAUNCHER.phoneUrl, where: 'everywhere' });
    }
  },
  // 30 Nov 2026, Fred: he never missed a dressage lesson and kept to his
  // reading, he just didn't tick them all, so every week up to now is filled
  // to its quota (a lesson on the planned Saturday; reading on the first
  // unticked evenings). And Mongolian becomes twice a week, longer sessions,
  // counted that way from the start (no pastFreq): every day was the wrong
  // target, not a target he fell short of.
  9(s) {
    s.checks = s.checks || {};
    const tick = (day, id) => { (s.checks[day] = s.checks[day] || {})[id] = true; };
    const habit = (id) => (s.habits || []).find((h) => h.id === id);
    const ride = habit('ride');
    const read = habit('read');
    for (let w = FILLED_WEEKS.first; w <= FILLED_WEEKS.last; w = addDays(w, 7)) {
      const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(w, i));
      const done = (id) => days.filter((d) => s.checks[d] && s.checks[d][id]);
      if (ride && !done('ride').length) tick(addDays(w, ((ride.plannedWeekdays || [6])[0]) - 1), 'ride');
      if (read && read.freq.type === 'weekly') {
        for (const d of days) if (done('read').length < read.freq.times && !(s.checks[d] && s.checks[d].read)) tick(d, 'read');
      }
    }
    const mn = habit('mn');
    if (mn && mn.freq.type === 'daily') mongolianTwiceAWeek(s);
  },
  // 30 Nov 2026, Fred: Mongolian still said 5× a week. He had set that quota
  // himself before step 9, which only moved a daily one. Whatever it is now,
  // it becomes 2× a week, counted that way from the start.
  10(s) {
    mongolianTwiceAWeek(s);
  },
};

// Mongolian twice a week, 30 minutes each, from the start (no pastFreq), and
// goals that state the old quota say the new one. A Mongolian goal's own
// target goes too: it follows the habit's 2 a week.
function mongolianTwiceAWeek(s) {
  const mn = (s.habits || []).find((h) => h.id === 'mn');
  if (!mn) return;
  mn.freq = { ...MONGOLIAN_HABIT.freq };
  delete mn.pastFreq;
  mn.sub = MONGOLIAN_HABIT.sub;
  mn.featured = { ...MONGOLIAN_HABIT.featured };
  for (const g of s.goals || []) {
    if (!g.measure || g.measure.habitId !== 'mn') continue;
    delete g.measure.target;
    g.title = String(g.title || '')
      .replace(/every day this month/i, '2× a week, all month')
      .replace(/every day/i, '2× a week')
      .replace(/\b\d+\s*(?:×|x|times)(?: (?:a|per) week)?/i, '2× a week');
  }
}

export function migrate(state) {
  if (!state || (state.version || 1) >= VERSION) return state;
  const s = clone(state);
  for (let v = (s.version || 1) + 1; v <= VERSION; v += 1) STEPS[v](s);
  s.version = VERSION;
  return s;
}
