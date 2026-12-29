// The phone check-in (mockup 2): one tap per habit, the Mongolian card on
// top, any ritual that needs attention, then all rituals, the goals and
// the week so far.

import { shortLabel, weekStart } from '../core/dates.js';
import { habitStreak, isDone, phoneHint, todaySummary, weekCount, weeklyTarget } from '../core/habits.js';
import { activeRun, dueWords, minutesLeft, needsAttention, progress, status } from '../core/rituals.js';
import { CHECK, esc, launchLink, launcher, launcherVisible } from './html.js';
import { goalCard } from './goals.js';
import { lunaCard } from './luna.js';
import { phoneWeek } from './past.js';
import { stepButton } from './steps.js';

function headline({ done, total }) {
  if (done === 0) return 'Nothing ticked yet';
  if (done >= total) return 'All done today';
  return `${done} of ${total} done`;
}

const streakText = (st) => `${st.current}-${st.unit} streak`;

function featureCard(s, h, day, phone) {
  const f = h.featured;
  const done = isDone(s.checks, day, h.id);
  const l = launcher(s, h.launcherId);
  return `
  <section class="ph-feature">
    <div class="top">
      <div class="main"><div class="t">${esc(f.phoneTitle || h.name)}</div><div class="s">${streakText(habitStreak(s.checks, h, day))}</div></div>
      <div class="c">${weekCount(s.checks, h, day)}/${weeklyTarget(h, day)}</div>
    </div>
    <div class="row">
      ${launcherVisible(l, phone) ? launchLink(l, 'btn light', l.short || l.label, { phone }) : ''}
      <button class="btn ghost-light${done ? ' on' : ''}" data-act="habit" data-id="${esc(h.id)}" data-day="${day}" aria-pressed="${done}">${done ? 'Done' : 'Mark done'}</button>
    </div>
  </section>`;
}

function habitRow(s, h, day) {
  const done = isDone(s.checks, day, h.id);
  return `
  <button class="ph-row${done ? ' on' : ''}" data-act="habit" data-id="${esc(h.id)}" data-day="${day}" aria-pressed="${done}">
    <span class="box">${done ? CHECK : ''}</span>
    <span class="main"><span class="n">${esc(h.name)}</span><span class="s">${esc(phoneHint(s.checks, h, day))}</span></span>
    <span class="c">${weekCount(s.checks, h, day)}/${weeklyTarget(h, day)}</span>
  </button>`;
}

function ritualBanner(s, r, day, phone, open, calm = false) {
  const st = status(r, s.runs, day);
  const run = activeRun(s.runs, r, day);
  const steps = r.steps || [];
  let line;
  if (steps.length) {
    const p = progress(r, run);
    const left = minutesLeft(r, run);
    line = `${p.done} of ${p.total} steps done${left ? ` · about ${left} min left` : ''}`;
  } else {
    line = calm ? st.label : `Due ${shortLabel(st.due)} · tap to open`;
  }
  if (calm && steps.length && st.kind !== 'done') line = `${st.label} · ${line}`;
  let body = '';
  if (open) {
    const stepsHtml = steps.map((x) => stepButton(s, r, x, run, day)).join('');
    const links = (r.launcherIds || []).map((id) => launcher(s, id)).filter((l) => launcherVisible(l, phone))
      .map((l) => launchLink(l, 'btn outline', l.short || l.label, { phone, ritualId: r.id })).join('');
    const doneBtn = steps.length ? '' : `<button class="btn outline" data-act="ritual-done" data-id="${esc(r.id)}">${run && run.done ? 'Undo' : 'Mark done'}</button>`;
    const desc = calm && r.description ? `<p class="desc">${esc(r.description)}</p>` : '';
    body = `<div class="ph-ritual-body">${desc}${stepsHtml ? `<div class="steps">${stepsHtml}</div>` : ''}${links || doneBtn ? `<div class="buttons">${links}${doneBtn}</div>` : ''}</div>`;
  }
  return `
  <section class="ph-ritual${calm ? ' calm' : ''}${st.kind === 'overdue' ? ' overdue' : ''}">
    <button class="ph-ritual-head" data-act="expand" data-id="${esc(r.id)}" aria-expanded="${open}">
      <span class="t">${esc(r.name)}${calm ? '' : ` ${dueWords(st)}`}</span><span class="s">${line}</span>
    </button>
    ${body}
  </section>`;
}

export function renderPhone({ s, day, week, phone, ui, footer = '', sync = '' }) {
  if (week) return phoneWeek({ s, day, week, footer, sync });
  const habits = s.habits.filter((h) => !h.archived);
  const featured = habits.filter((h) => h.featured);
  const rest = habits.filter((h) => !h.featured);
  const live = s.rituals.filter((r) => !r.archived);
  const urgent = live.filter((r) => needsAttention(r, s.runs, day));
  const calm = live.filter((r) => !urgent.includes(r));
  const tiles = habits.map((h) => `<div class="tile"><div class="v">${weekCount(s.checks, h, day)}/${weeklyTarget(h, day)}</div><div class="l">${esc(h.short || h.name)}</div></div>`).join('');
  return `
  <div class="ph">
    ${sync}
    <div class="ph-head">
      <div class="eyebrow">${shortLabel(day)} · Check-in</div>
      <h1>${headline(todaySummary(s.checks, habits, day))}</h1>
    </div>
    ${featured.map((h) => featureCard(s, h, day, phone)).join('')}
    <div class="ph-list">${rest.map((h) => habitRow(s, h, day)).join('')}</div>
    <div class="ph-links">
      <button class="btn text" data-act="week" data-week="${weekStart(day)}">Past days and weeks</button>
      <button class="btn text" data-act="habits">Edit habits</button>
    </div>
    ${urgent.map((r) => ritualBanner(s, r, day, phone, ui.expanded.has(r.id))).join('')}
    ${calm.length ? `<div class="ph-block"><div class="k">Rituals</div>${calm.map((r) => ritualBanner(s, r, day, phone, ui.expanded.has(r.id), true)).join('')}</div>` : ''}
    <div class="ph-block"><div class="k">What I’m working towards</div>${['week', 'month', 'year'].map((l) => goalCard(s, l, day)).join('')}</div>
    ${lunaCard(s, day, 'ph-luna')}
    <div class="ph-week">
      <div class="k">This week so far</div>
      <div class="tiles">${tiles}</div>
    </div>
    ${footer}
  </div>`;
}
