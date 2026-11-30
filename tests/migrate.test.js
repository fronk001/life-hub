import { test, eq, ok } from './harness.js';
import { rituals, state } from './fixtures.js';
import { VERSION, migrate } from '../src/core/migrate.js';

// Fred's record as the laptop first uploaded it (28 Sep 2026), in the parts step 2 touches.
const v1 = () => state({
  version: 1,
  rituals: [
    { ...rituals[0], scheduleLabel: 'Weekly · Sunday' },
    { ...rituals[1], scheduleLabel: 'Monthly · first weekend' },
    {
      ...rituals[2],
      steps: [{ id: 'score', label: 'Score' }, { id: 'goals', label: 'Goals' }, { id: 'plan', label: 'Plan' }, { id: 'check', label: 'Check' }],
    },
  ],
});
const find = (s, id) => s.rituals.find((r) => r.id === id);

test('step 2: groceries to Mondays, the money review to the 25th, review steps open their screens', () => {
  const s = migrate(v1());
  eq(s.version, VERSION);
  eq(find(s, 'groceries').schedule, { type: 'weekly', weekday: 1, since: '2026-09-29' });
  eq(find(s, 'groceries').scheduleLabel, 'Weekly · Monday');
  eq(find(s, 'money').schedule, { type: 'monthly', from: 25, since: '2026-09-29' });
  eq(find(s, 'money').scheduleLabel, 'Monthly · 25th to end');
  eq(find(s, 'review').steps.map((x) => x.does), ['score', 'week-goals', 'plan', 'check-goals']);
  eq(find(s, 'review').schedule, rituals[2].schedule, 'the review stays on Sunday');
});

test('step 5: on the phone, the Mongolian launcher opens in Safari itself', () => {
  const url = 'https://fronk001.github.io/mongolian/';
  const s = migrate(state({ version: 4, launchers: [{ id: 'mongolian', url }, { id: 'portfolio', url: 'https://x.test/' }] }));
  eq(s.launchers.slice(0, 2).map((l) => l.phoneUrl), [`x-safari-${url}`, undefined], 'only Mongolian');
  const own = migrate(state({ version: 4, launchers: [{ id: 'mongolian', url, phoneUrl: 'https://other.test/' }] }));
  eq(own.launchers[0].phoneUrl, 'https://other.test/', 'a phone link already set stays');
});

test('the upgrade leaves the record it was given alone, and a second run changes nothing', () => {
  const before = v1();
  const once = migrate(before);
  eq(before.version, 1, 'not changed in place');
  ok(migrate(once) === once, 'already current: the very same record back');
  eq(migrate(null), null);
});

test('a ritual already moved some other way is left where it is', () => {
  const s = v1();
  find(s, 'groceries').schedule = { type: 'weekly', weekday: 3 };
  eq(find(migrate(s), 'groceries').schedule, { type: 'weekly', weekday: 3 });
  const bare = migrate(state({ version: 1, rituals: [] }));
  eq([bare.version, bare.rituals], [VERSION, []], 'a record without these rituals just gets the version');
});

test('step 7: Gym gets its own card and an Open app button, like Mongolian', () => {
  const s = migrate(state({ version: 6, launchers: [{ id: 'mongolian', url: 'https://fronk001.github.io/mongolian/' }],
    habits: [{ id: 'gym', name: 'Gym', freq: { type: 'weekly', times: 4 } }] }));
  const l = s.launchers.find((x) => x.id === 'gym');
  eq([l.url, l.phoneUrl, l.where], ['https://fronk001.github.io/gym/', 'x-safari-https://fronk001.github.io/gym/', 'everywhere']);
  eq(s.habits[0].launcherId, 'gym');
  ok(s.habits[0].featured && s.habits[0].featured.title);
  eq(migrate(s), s, 'done once');
  const mine = migrate(state({ version: 6, habits: [{ id: 'gym', freq: { type: 'weekly', times: 4 }, featured: { title: 'Mine' } }] }));
  eq(mine.habits[0].featured, { title: 'Mine' }, 'a card already set stays');
});

test('step 8: the Portfolio tracker button opens the fast app, on the phone in Safari itself', () => {
  const app = 'https://fronk001.github.io/portfolio-app/';
  for (const url of ['https://portfolio-tracker-fronk.streamlit.app/?app=portfolio&window=last12', 'http://localhost:8510/?app=portfolio&window=last12']) {
    const s = migrate(state({ version: 7, launchers: [{ id: 'portfolio', label: 'Portfolio tracker', url, where: 'laptop' }] }));
    const l = s.launchers[0];
    eq([l.label, l.url, l.phoneUrl, l.where], ['Portfolio tracker', app, `x-safari-${app}`, 'everywhere'], url);
    eq(migrate(s), s, 'done once');
  }
  const other = migrate(state({ version: 7, launchers: [{ id: 'portfolio', url: 'https://other.test/' }, { id: 'mongolian', url: 'https://x.streamlit.app/' }] }));
  eq(other.launchers.map((l) => [l.url, l.phoneUrl]), [['https://other.test/', undefined], ['https://x.streamlit.app/', undefined]],
    'a button set some other way, and other buttons, stay');
});

test('step 9: riding and reading filled to quota up to 29 Nov, Mongolian twice a week from the start', () => {
  const s = migrate(state({
    version: 8,
    habits: [
      { id: 'mn', freq: { type: 'daily' }, pastFreq: [], sub: 'Daily', featured: { title: 'Mongolian, 5 minutes', note: 'every day' } },
      { id: 'read', freq: { type: 'weekly', times: 5 } },
      { id: 'ride', freq: { type: 'weekly', times: 1 }, plannedWeekdays: [6] },
    ],
    goals: [
      { id: 'w-mn', level: 'week', period: '2026-W40', title: 'Mongolian every day', measure: { type: 'habit', habitId: 'mn' } },
      { id: 'm-mn', level: 'month', period: '2026-10', title: 'Mongolian every day this month', measure: { type: 'habit', habitId: 'mn' } },
      { id: 'mine', level: 'week', period: '2026-W41', title: 'My own words', measure: { type: 'habit', habitId: 'mn' } },
    ],
    checks: { '2026-10-11': { ride: true }, '2026-10-06': { read: true }, '2026-10-07': { read: true, mn: true } },
  }));
  const ticks = (id) => Object.keys(s.checks).filter((d) => s.checks[d][id]).sort();
  const rides = ticks('ride');
  eq(rides.length, 9, 'one lesson in each of the 9 weeks');
  ok(rides.includes('2026-10-11') && !rides.includes('2026-10-10'), 'a week already ticked keeps its own day');
  eq(rides[0], '2026-10-03', 'otherwise the planned Saturday');
  eq(rides[rides.length - 1], '2026-11-28');
  eq(ticks('read').length, 45, 'five evenings each week');
  eq(ticks('read').filter((d) => d >= '2026-10-05' && d <= '2026-10-11'), ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09'],
    'ticked evenings stay, the rest filled from Monday');
  ok(!ticks('read').some((d) => d >= '2026-11-30'), 'this week is left alone');
  const mn = s.habits[0];
  eq([mn.freq, mn.pastFreq, mn.sub, mn.featured.title, mn.featured.note], [{ type: 'weekly', times: 2 }, undefined, '2× per week · 30 min each', 'Mongolian, 2× a week', undefined]);
  eq(s.goals.map((g) => g.title), ['Mongolian 2× a week', 'Mongolian 2× a week, all month', 'My own words']);
  eq(s.checks['2026-10-07'].mn, true, 'Mongolian ticks stay');
  eq(migrate(s), s, 'done once');
});

test('step 10: a Mongolian quota Fred set himself (5× a week) also becomes 2× a week', () => {
  const s = migrate(state({
    version: 9,
    habits: [{ id: 'mn', freq: { type: 'weekly', times: 5 }, pastFreq: [{ until: '2026-10-12', freq: { type: 'daily' } }],
      featured: { title: 'Mongolian, 5 minutes', note: 'Goal: every day of 2026' } }],
    goals: [
      { id: 'a', level: 'week', period: '2026-W48', title: 'Mongolian 5 times', measure: { type: 'habit', habitId: 'mn', target: 5 } },
      { id: 'b', level: 'month', period: '2026-11', title: 'Mongolian every day this month', measure: { type: 'habit', habitId: 'mn' } },
      { id: 'c', level: 'week', period: '2026-W48', title: 'Gym 4 times', measure: { type: 'habit', habitId: 'gym' } },
    ],
  }));
  const mn = s.habits[0];
  eq([mn.freq, mn.pastFreq, mn.featured.title], [{ type: 'weekly', times: 2 }, undefined, 'Mongolian, 2× a week']);
  eq(s.goals.map((g) => [g.title, g.measure.target]), [['Mongolian 2× a week', undefined], ['Mongolian 2× a week, all month', undefined], ['Gym 4 times', undefined]]);
  eq(migrate(s), s, 'done once');
});
