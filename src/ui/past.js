// Looking back: the arrows that step through past weeks, and what can be
// filled in for a finished week besides its habits (its rituals and goals).
// The desktop shows it inside the habits card; the phone as its own screen.
// `ui.week` in app.js holds the Monday being shown, null for "now".

import { addDays, isoWeek, longLabel, monthKey, monthName, shortLabel, weekDays, weekKey, weekRangeLabel, weekStart, weekdayName } from '../core/dates.js';
import { goalsFor } from '../core/goals.js';
import { firstWeek, freqOn, freqText, isDone, weekCount, weeklyTarget } from '../core/habits.js';
import { weekMisses } from '../core/penalty.js';
import { weekRuns } from '../core/rituals.js';
import { APPS } from '../data/links.js';
import { studied } from '../data/store.js';
import { goalRow } from './goals.js';
import { CHECK, CHECK_SM, esc, plural } from './html.js';

// The habits that existed in the week of `monday`.
export const habitsIn = (habits, monday) => habits.filter((h) => !(h.createdDay && h.createdDay > addDays(monday, 6)));

export function weekNav(s, monday, day) {
  const arrow = (to, label, sign, off) => `<button class="arrow" data-act="week" data-week="${to}" aria-label="${label}"${off ? ' disabled' : ''}>${sign}</button>`;
  return `<div class="wknav">
    ${arrow(addDays(monday, -7), 'Previous week', '‹', monday <= firstWeek(s, day))}
    <span class="lbl">Week ${isoWeek(monday).week} · ${weekRangeLabel(monday)}</span>
    ${arrow(addDays(monday, 7), 'Next week', '›', monday >= weekStart(day))}
  </div>`;
}

// The seven squares of a habit's week; days ahead and days before the habit
// existed can't be ticked.
export function weekCells(s, h, monday, day) {
  return weekDays(monday).map((d) => {
    if (d > day) return '<div class="cell future"></div>';
    if (h.createdDay && d < h.createdDay) return '<div class="cell before"></div>';
    const done = isDone(s.checks, d, h.id);
    const where = done && studied(h.id, d) && h.link ? APPS[h.link.app] : '';
    const app = where ? `, done in ${where}` : '';
    return `<button class="cell${d === day ? ' today' : ''}${done ? ' done' : ''}" data-act="habit" data-id="${esc(h.id)}" data-day="${d}" aria-pressed="${done}" aria-label="${esc(h.name)}, ${longLabel(d)}${app}"${where ? ` title="Done in ${where}"` : ''}>${done ? CHECK : ''}</button>`;
  }).join('');
}

function jarLine(s, monday) {
  const p = s.penalty;
  if (!p || monday < weekStart(p.since)) return '';
  const who = esc(p.payee || 'Luna');
  const paid = (p.paid || {})[weekKey(monday)];
  if (paid) return `<p class="desc">${who}’s jar: €${paid.amount} already paid for this week. Changes here don’t alter that.</p>`;
  const n = weekMisses(s, monday).missed.length;
  return `<p class="desc">${who}’s jar: ${n ? `${n} ${plural(n, 'goal')} missed, €${n * p.euros}` : 'nothing to pay for this week'}.</p>`;
}

// A finished week's rituals and goals.
export function pastExtras(s, monday, day) {
  const sunday = addDays(monday, 6);
  const runs = weekRuns(s, monday, day).map(({ r, day: d, due, done }) => `
    <button class="step${done ? ' on' : ''}" data-act="past-run" data-id="${esc(r.id)}" data-day="${d}" aria-pressed="${done}">
      <span class="box">${done ? CHECK_SM : ''}</span><span><span class="label">${esc(r.name)}${r.schedule.type === 'monthly' ? `, ${monthName(monthKey(d))}` : ''}</span> <span class="hint">due ${shortLabel(due)}</span></span>
    </button>`).join('');
  const goals = goalsFor(s.goals, 'week', monday).goals.map((g) => goalRow(g, s, sunday, sunday)).join('');
  return `
  <div class="past">
    <div class="col"><h3>Rituals that week</h3>${runs ? `<div class="steps">${runs}</div>` : '<p class="desc">None were due.</p>'}</div>
    <div class="col"><h3>Goals that week</h3>${goals || '<p class="desc">No goals were set.</p>'}${jarLine(s, monday)}</div>
  </div>`;
}

export function phoneWeek({ s, day, week, footer, sync }) {
  const now = week === weekStart(day);
  const heads = weekDays(week).map((d) => `<div${d === day ? ' class="today-col"' : ''}>${weekdayName(d)[0]}</div>`).join('');
  const rows = habitsIn(s.habits.filter((h) => !h.archived), week).map((h) => {
    const count = weekCount(s.checks, h, week);
    const target = weeklyTarget(h, week);
    return `<div class="ph-wk">
      <div class="top"><div><span class="n">${esc(h.name)}</span> <span class="s">${freqText(freqOn(h, week))}</span></div><div class="wk${count >= target ? ' met' : ''}">${count} / ${target}</div></div>
      <div class="cells">${weekCells(s, h, week, day)}</div>
    </div>`;
  }).join('');
  return `
  <div class="ph">
    ${sync}
    <div class="ph-head">
      <div class="eyebrow">${now ? 'This week' : 'Looking back'}</div>
      <h1>Fill in a week</h1>
    </div>
    ${weekNav(s, week, day)}
    <section class="card ph-weekcard"><div class="cells heads">${heads}</div>${rows}</section>
    ${now ? '' : `<section class="card ph-weekcard">${pastExtras(s, week, day)}</section>`}
    <button class="btn dark" data-act="week" data-week="">Back to today</button>
    ${footer}
  </div>`;
}
