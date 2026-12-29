// Filling in past weeks: which runs belong to a week, and that a change there
// stays in that week.
import { test, eq, ok } from './harness.js';
import { groceriesMonday, moneyWindow, rituals, state, ticks } from './fixtures.js';
import { setPastGoal, togglePastRun } from '../src/core/actions.js';
import { goalsFor, measure } from '../src/core/goals.js';
import { firstWeek } from '../src/core/habits.js';
import { defaultPenalty, owing } from '../src/core/penalty.js';
import { status, weekRuns } from '../src/core/rituals.js';

const TODAY = '2026-12-29'; // Tuesday, week 53
const review = rituals[2];
const mk = (extra = {}) => state({ rituals: [groceriesMonday, moneyWindow, review], ...extra });
const ids = (s, monday, today = TODAY) => weekRuns(s, monday, today).map((x) => `${x.r.id} ${x.due}`);

test('looking back starts at the week the first habit began', () => {
  eq(firstWeek(state(), TODAY), '2026-09-28');
  eq(firstWeek({ habits: [{ id: 'x' }], checks: ticks('x', ['2026-10-08']) }, TODAY), '2026-10-05', 'no start day: the first tick');
  eq(firstWeek({ habits: [], checks: {} }, TODAY), '2026-12-28');
});

test('a past week lists the runs that were due, never ones still ahead or never owed', () => {
  eq(ids(mk(), '2026-12-07'), ['groceries 2026-12-07', 'review 2026-12-13']);
  eq(ids(mk(), '2026-11-23'), ['groceries 2026-11-23', 'money 2026-11-30', 'review 2026-11-29'], 'the money window touches it');
  eq(ids(mk(), '2026-11-30'), ['groceries 2026-11-30', 'money 2026-11-30', 'review 2026-12-06'], 'a week over two months');
  eq(ids(mk(), '2026-12-21'), ['groceries 2026-12-21', 'review 2026-12-27'], 'December’s money review isn’t due yet');
  eq(ids(mk(), '2026-09-28', '2026-10-20'), ['money 2026-09-30', 'review 2026-10-04'], 'groceries moved to Mondays later that week');
});

test('a past run is filed on its due day, ticks its required steps, and can be undone', () => {
  const s = togglePastRun(mk(), 'money', '2026-11-23');
  eq(s.runs.money['2026-11'], { steps: { numbers: true, wealth: true }, done: true, doneDay: '2026-11-30' });
  eq(togglePastRun(s, 'money', '2026-11-23').runs.money['2026-11'], { steps: {}, done: false });
});

test('last week’s missed review, filled in, is no longer overdue', () => {
  const s = mk();
  eq(status(review, s.runs, TODAY).kind, 'overdue');
  ok(status(review, togglePastRun(s, 'review', '2026-12-21').runs, TODAY).kind !== 'overdue');
});

const goals = [
  { id: 'run', level: 'week', period: '2026-W49', title: 'Run', measure: { type: 'count', target: 3, n: 3 } },
  { id: 'tidy', level: 'week', period: '2026-W49', title: 'Tidy', measure: { type: 'manual', pct: 40 } },
];
const reads = (s, day) => goalsFor(s.goals, 'week', day).goals.map((g) => measure(g, s, day).label);

test('a past week’s goal changes that week only, carried over or not', () => {
  const s = state({ goals });
  const id = goalsFor(goals, 'week', '2026-12-13').goals[1].id;
  const a = setPastGoal(s, id, 100, '2026-12-13'); // week 50, showing week 49's goals
  eq([reads(a, '2026-12-06'), reads(a, '2026-12-13'), reads(a, '2026-12-20'), reads(a, TODAY)],
    [['3/3', '40%'], ['0/3', '100%'], ['0/3', '40%'], ['0/3', '40%']]);
  const b = setPastGoal(s, 'tidy', 90, '2026-12-06'); // week 49's own
  eq([reads(b, '2026-12-06'), reads(b, '2026-12-13'), reads(b, TODAY)], [['3/3', '90%'], ['0/3', '40%'], ['0/3', '40%']]);
  const c = setPastGoal(s, 'run', 2, '2026-12-13');
  eq([reads(c, '2026-12-06'), reads(c, '2026-12-13'), reads(c, '2026-12-20')], [['3/3', '40%'], ['2/3', '40%'], ['0/3', '40%']]);
});

test('ticks filled in later lower what is owed for that week', () => {
  const gym = [{ id: 'g', level: 'week', period: '2026-W50', title: 'Gym', measure: { type: 'habit', habitId: 'gym' } }];
  const s = state({ goals: gym, penalty: { ...defaultPenalty(), since: '2026-12-07' } });
  eq(owing(s, '2026-12-14').length, 1);
  s.checks = ticks('gym', ['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-12']);
  eq(owing(s, '2026-12-14').length, 0);
});
