import * as D from './data.js';
import * as E from './engine.js';

const KEY = 'registar.state.v2'; // v2: plans start empty. Older saved plans (v1 key) are ignored.
const root = document.getElementById('root');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// All of these keep 4.5:1 contrast against the white calendar-block text.
const PALETTE = ['#13294b', '#2f6f99', '#456f4c', '#9a512b', '#74578a', '#7a6a1f', '#4f5a63'];
const DAYS = ['M', 'T', 'W', 'R', 'F'];
const DAY_NAMES = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri' };
const DAY_FULL = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', R: 'Thursday', F: 'Friday' };

let st = load();
const ui = { det: {}, menu: false, tab: 'plan', term: null, open: null, adding: false, q: '', opt: 0, day: 'M', modal: null, draft: null, saveError: false, returnSel: null, formErr: '', majErr: '', hideDone: false, reqOpen: null, planAdd: null, bq: '' };

function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 ? s : null; } catch { return null; } }
// Saving can fail (private browsing, full storage). Remember that so the UI can say so.
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(st)); ui.saveError = false; } catch { ui.saveError = true; }
}

/* ---------- small ui helpers ---------- */
let toastTimer;
function toast(msg, actionLabel, onAction, ms = 10000) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button type="button">${esc(actionLabel)}</button>` : ''}`;
  el.classList.add('on');
  clearTimeout(toastTimer);
  const hide = () => { el.classList.remove('on'); el.innerHTML = ''; };
  const b = el.querySelector('button');
  if (b) b.onclick = () => { hide(); onAction(); };
  toastTimer = setTimeout(hide, ms);
}
const rateWord = (r) => (r >= 4 ? 'Strong' : r >= 3.3 ? 'Mixed' : 'Weak');
const rateTag = (r) => `<span class="rate ${rateCls(r)}" title="Professor rating ${r.toFixed(1)} out of 5">${r.toFixed(1)}<small>${rateWord(r)}</small></span>`;
// A CSS selector that will find the same control again after a full re-render.
function sig(el) {
  if (!el || el === document.body) return null;
  const q = (v) => String(v).replace(/"/g, '\\"');
  if (el.id) return `#${el.id}`;
  const d = el.dataset;
  if (d.act) return `[data-act="${q(d.act)}"]${d.id ? `[data-id="${q(d.id)}"]` : ''}`;
  if (d.change) return `[data-change="${q(d.change)}"]${d.k ? `[data-k="${q(d.k)}"]` : ''}${d.id ? `[data-id="${q(d.id)}"]` : ''}`;
  return null;
}
const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea, [tabindex]:not([tabindex="-1"])';
function newState(student) {
  const s = { v: 1, student: JSON.parse(JSON.stringify(student)), pins: {}, extras: [], excluded: [], plan: {}, reasons: {}, meta: {}, sectionPins: {}, prefs: { earliest: 480, noFri: false, full: false, goal: 'rating' } };
  return E.blankPlan(s);
}
const rebuild = () => { E.blankPlan(st); save(); render(); };
const rateCls = (r) => (r >= 4 ? 'good' : r >= 3.3 ? 'mid' : 'low');
const termOf = (id) => E.plannedTermOf(st)[id];
const sortedTerms = () => Object.keys(st.plan).sort((a, b) => D.termIdx(a) - D.termIdx(b));
const isAbroad = (t) => st.student.abroadTerms.includes(t);

/* ---------- actions ---------- */
function move(id, to) {
  const from = termOf(id);
  if (!from || from === to) return;
  st.plan[from] = st.plan[from].filter((x) => x !== id);
  st.plan[to].push(id); st.pins[id] = to; delete st.sectionPins[`${from}|${id}`];
  ui.term = to; ui.opt = 0; save(); render();
}
function removeCourse(id) {
  const t = termOf(id);
  if (t) st.plan[t] = st.plan[t].filter((x) => x !== id);
  delete st.pins[id]; st.extras = st.extras.filter((x) => x !== id);
  if (!st.excluded.includes(id)) st.excluded.push(id);
  ui.open = null; ui.opt = 0; save(); render();
}
function addProblem(id, term) {
  if (termOf(id) || E.doneIds(st.student).includes(id)) return 'Already in your plan';
  st.plan[term].push(id);
  const v = E.validate(st);
  st.plan[term].pop();
  return v.byCourse[id]?.[0] || null;
}
function addCourse(id, term) {
  st.excluded = st.excluded.filter((x) => x !== id);
  if (!st.extras.includes(id)) st.extras.push(id);
  const free = st.plan[term].findIndex(E.isFree);
  if (free >= 0) st.plan[term].splice(free, 1); // a free elective makes room
  st.plan[term].push(id); st.pins[id] = term;
  st.reasons[id] = { why: ['Added by you'], unlocks: [] };
  ui.adding = false; ui.q = ''; ui.opt = 0; save(); render();
}

/* ---------- landing ---------- */
function renderLanding() {
  const sample = (s) => `<button class="pick" data-act="start" data-id="${s.id}"><b>${esc(s.name)}</b><span>${esc(s.blurb)}</span></button>`;
  const majors = Object.entries(D.MAJORS).map(([k, m]) => `<label><input type="checkbox" name="m" value="${k}" ${k === 'CS' ? 'checked' : ''}> ${m.name}</label>`).join('');
  root.innerHTML = `<main id="main" tabindex="-1" class="land"><div class="land-l"><div class="brand">Regi<b>STAR</b></div><h1 class="sr">RegiSTAR, semester planner</h1><p>See every semester between now and graduation, and plan around the classes you actually want.</p></div>
    <div class="land-r"><h2>Pick a sample student</h2>${sample(D.STUDENTS.maya)}${sample(D.STUDENTS.jordan)}
      <p class="hint">Sample students stand in until Tar Heel Tracker import is ready.</p>
      <h2 class="sp">Or pick up where you left off</h2>
      <label class="openfile btn"><input type="file" id="openfile" accept="application/json,.json"><span>Open saved plan</span></label>
      <p class="hint" id="openmsg" role="status"></p></div></main>`;
}

/* ---------- overview ---------- */
// Hard limits that block a drop: wrong semester for the class, or an abroad semester it can't be taken in.
function hardBlock(id, term) {
  const co = E.info(id);
  if (!co.terms.includes(term.slice(-1))) return `Only offered in ${co.terms === 'F' ? 'fall' : 'spring'}`;
  if (isAbroad(term) && !co.abroad) return "Can't be taken abroad";
  return '';
}
function renderBank() {
  const s = st.student, planned = E.plannedTermOf(st), done = new Set(E.doneIds(s));
  const avail = (id) => D.COURSES[id] && !done.has(id) && !planned[id];
  const needed = new Set();
  E.requirements(st).forEach((b) => b.groups.forEach((g) => g.slots.forEach((sl) => (sl.options || []).forEach((id) => needed.add(id)))));
  const out = st.excluded.filter(avail);
  const need = [...needed].filter((id) => avail(id) && !out.includes(id));
  const q = ui.bq.trim().toLowerCase();
  const seen = new Set([...out, ...need]);
  const hits = q ? Object.values(D.COURSES).filter((c) => avail(c.id) && !seen.has(c.id) && (c.id + ' ' + c.name).toLowerCase().includes(q)).map((c) => c.id) : [];
  const terms = sortedTerms();
  const item = (id) => {
    const co = D.COURSES[id];
    const opts = terms.filter((x) => !hardBlock(id, x)).map((x) => `<option value="${x}">${D.termLabel(x)}</option>`).join('');
    return `<li class="bi" draggable="true" data-drag="${id}" data-tip="${id}"><span class="grip" aria-hidden="true">⋮⋮</span><span class="bi-t"><b>${id}</b><span class="bi-n">${esc(co.name)}</span></span>
      <select data-change="bankadd" data-id="${id}" aria-label="Add ${id} to a semester"><option value="">+ Add</option>${opts}</select></li>`;
  };
  const group = (title, ids, empty) => ids.length ? `<li class="bank-label" aria-hidden="true">${title}</li>${ids.map(item).join('')}` : (empty ? `<li class="bank-label">${empty}</li>` : '');
  return `<aside class="bank" id="bank" aria-labelledby="bank-h"><div class="bank-top"><h2 id="bank-h">Class bank</h2>
    <label for="bq" class="sr">Search all classes</label><input type="search" id="bq" placeholder="Search all classes" value="${esc(ui.bq)}" data-change="bq" autocomplete="off">
    <p class="hint">Drag a class onto a semester, or use + Add. Drag a planned class here to take it out. Hover any class to see what it needs.</p></div>
    <ul class="bank-row">${q ? group('Search results', hits.slice(0, 12), `No class matches "${esc(ui.bq.trim())}".`) : ''}${group('Taken out of your plan', out)}${group('Still needed', need, q ? '' : 'Everything you need is planned. Search above to add more.')}</ul></aside>`;
}
/* hover details: what a class needs and what it opens up */
function tipHtml(id) {
  const co = E.info(id), planned = E.plannedTermOf(st), prog = new Set(st.student.inProgress), done = new Set(E.doneIds(st.student));
  const stat = (x) => (prog.has(x) ? 'in progress' : done.has(x) ? 'done' : planned[x] ? `planned, ${D.termShort(planned[x])}` : 'not planned');
  const cls = (x) => (done.has(x) ? 'ok' : planned[x] ? 'plan' : 'no');
  const pre = co.prereq.length
    ? co.prereq.map((g) => `<li>${g.map((x) => `<span class="tp ${cls(x)}"><b>${x}</b> ${stat(x)}</span>`).join(' <i>or</i> ')}</li>`).join('')
    : '<li class="muted">None</li>';
  const opens = Object.values(D.COURSES).filter((c) => c.prereq.some((g) => g.includes(id)) && !done.has(c.id)).slice(0, 4).map((c) => c.id);
  const where = planned[id] ? `Planned for ${D.termLabel(planned[id])}.` : '';
  const prob = E.validate(st).byCourse[id]?.[0];
  return `<div class="tip-h"><b>${id}</b> ${esc(co.name)}</div>
    <div class="muted tip-s">${co.credits} credits · ${co.terms === 'FS' ? 'fall or spring' : co.terms === 'F' ? 'fall only' : 'spring only'} ${where}</div>
    ${prob ? `<div class="tip-bad">Problem: ${esc(prob)}</div>` : ''}
    <div class="tip-k">Prerequisites</div><ul>${pre}</ul>
    <div class="tip-k">Co-requisites</div><ul><li class="muted">${co.lab ? 'Lab section meets with this class' : 'None'}</li></ul>
    ${opens.length ? `<div class="tip-k">Opens up</div><div>${opens.join(', ')}</div>` : ''}`;
}
let tipEl = null, tipTimer = null;
function showTip(target) {
  if (document.body.classList.contains('dragging') || !st) return;
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
  tipEl.innerHTML = tipHtml(target.dataset.tip);
  tipEl.classList.add('on');
  const r = target.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = Math.min(Math.max(8, r.left), window.innerWidth - w - 8), y = r.bottom + 6;
  if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
  tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
}
const hideTip = () => { clearTimeout(tipTimer); tipEl?.classList.remove('on'); };
document.addEventListener('mouseover', (e) => { const t = e.target.closest?.('[data-tip]'); if (!t) return; if (t.contains(e.relatedTarget)) return; clearTimeout(tipTimer); tipTimer = setTimeout(() => showTip(t), 180); });
document.addEventListener('mouseout', (e) => { const t = e.target.closest?.('[data-tip]'); if (t && !t.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('focusin', (e) => { const t = e.target.closest?.('[data-tip]'); if (t) showTip(t); else hideTip(); });
document.addEventListener('focusout', hideTip);
document.addEventListener('dragstart', hideTip);
document.addEventListener('click', hideTip);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
// Run a plan change and offer a 10 second Undo that restores the whole plan.
function withUndo(msg, fn) {
  const snap = JSON.stringify(st);
  fn();
  toast(msg, 'Undo', () => { st = JSON.parse(snap); save(); render(); });
}
function planAddBox(t) {
  const q = ui.q.trim().toLowerCase();
  const all = q ? Object.values(D.COURSES).filter((c) => (c.id + ' ' + c.name).toLowerCase().includes(q)) : [];
  const found = all.slice(0, 6);
  const msg = !q ? 'Type a course code or name.' : !all.length ? `No class matches "${esc(ui.q.trim())}". Try a course code like COMP 210.` : all.length > found.length ? `${found.length} of ${all.length} shown. Keep typing to narrow.` : '';
  return `<div class="addbox"><label for="pq">Add a class to ${D.termLabel(t)}</label><input type="search" id="pq" placeholder="Code or name, like COMP 210" value="${esc(ui.q)}" data-change="q" autocomplete="off">
    <div aria-live="polite">${found.map((c) => { const pr = addProblem(c.id, t); return `<button class="res" data-act="planadd" data-id="${c.id}" data-term="${t}" ${pr ? 'disabled' : ''}><span><b>${c.id}</b> ${esc(c.name)}</span><small>${pr ? esc(pr) : ''}</small></button>`; }).join('')}${msg ? `<p class="addmsg">${msg}</p>` : ''}</div>
    <button class="btn small" data-act="planaddclose">Cancel</button></div>`;
}
function issuesList(v) {
  return [
    ...Object.entries(v.byCourse).map(([id, p]) => ({ text: `${id}: ${p[0]}`, term: termOf(id), course: id })),
    ...Object.entries(v.byTerm).map(([t, m]) => ({ text: `${D.termLabel(t)}: ${m}`, term: t })),
    ...(st.meta.unplaced || []).map((id) => ({ text: `${id} couldn't be scheduled` })),
  ];
}
function renderPlan() {
  const s = st.student, sum = E.summary(st), v = E.validate(st);
  const pct = (n) => Math.min(100, (n / D.DEGREE_CREDITS) * 100);
  const attention = issuesList(v);
  const flagged = new Set(attention.map((a) => a.term).filter(Boolean));
  const start = s.entered, startIdx = D.termIdx(start);
  const lastIdx = Math.max(D.termIdx(s.gradTerm), D.termIdx(sum.projected));
  const line = (id, tag) => `<li><b>${id}</b> ${esc(D.COURSES[id]?.name || '')}${tag ? `<span class="tag">${esc(tag)}</span>` : ''}${v.byCourse[id] ? '<span class="tag bad">Problem</span>' : ''}</li>`;
  const pline = (id, t) => {
    const co = E.info(id);
    const opts = sortedTerms().map((x) => { const bad = x !== t && (!co.terms.includes(x.slice(-1)) || (isAbroad(x) && !co.abroad)); return `<option value="${x}" ${x === t ? 'selected' : ''} ${bad ? 'disabled' : ''}>${D.termShort(x)}${bad ? ' (not offered)' : ''}</option>`; }).join('');
    return `<li class="pl" draggable="true" data-drag="${id}" data-from="${t}" data-tip="${id}"><span class="grip" aria-hidden="true">⋮⋮</span><span class="pl-t"><b>${id}</b> ${esc(co.name)}${v.byCourse[id] ? '<span class="tag bad">Problem</span>' : ''}</span><span class="pl-a"><select data-change="planmove" data-id="${id}" id="pm-${id.replace(/\W/g, '')}" aria-label="Semester for ${id}">${opts}</select><button type="button" class="x" data-act="planremove" data-id="${id}" aria-label="Remove ${id}">×</button></span></li>`;
  };
  const cell = (t) => {
    if (D.termIdx(t) < startIdx || D.termIdx(t) > lastIdx) return '<div class="tcell empty" aria-hidden="true"></div>';
    const planned = !!st.plan[t], now = t === s.currentTerm;
    const done = planned ? [] : s.completed.filter((c) => c.term === t);
    const real = planned ? st.plan[t].filter((id) => !E.isFree(id)) : [];
    const free = planned ? st.plan[t].length - real.length : 0;
    const items = [...done.map((c) => line(c.id, c.source === 'UNC' ? '' : c.source)), ...(now ? s.inProgress.map((id) => line(id)) : []), ...(planned ? [] : real.map((id) => line(id)))];
    const flag = flagged.has(t);
    const meta = [planned ? 'Planned' : now ? 'In progress' : 'Done', planned ? (E.termCredits(st.plan[t]) ? `${E.termCredits(st.plan[t])} credits` : 'Empty') : '', isAbroad(t) ? 'Abroad' : ''].filter(Boolean).join(' · ');
    const inner = `<span class="tn">${D.termLabel(t)}</span><span class="tm">${meta}${flag ? ' · <span class="flagtxt">Needs attention</span>' : ''}</span>
      ${planned ? (real.length ? `<ul>${real.map((id) => pline(id, t)).join('')}</ul>` : '') : (items.length ? `<ul>${items.join('')}</ul>` : '')}${free ? `<span class="open-credits">${items.length ? '+ ' : ''}${free * 3} open credits</span>` : ''}${planned && !real.length ? '<span class="open-credits">Drag classes here</span>' : ''}${!items.length && !free && !planned ? '<span class="open-credits">Nothing recorded</span>' : ''}`;
    const cls = `tcell ${planned ? 'plan' : ''} ${now ? 'now' : ''} ${isAbroad(t) ? 'abroad' : ''} ${flag ? 'flag' : ''}`;
    return planned ? `<div class="${cls}" data-term="${t}">${inner}${ui.planAdd === t ? planAddBox(t) : `<div class="cell-actions"><button class="btn small" data-act="planaddopen" data-id="${t}">+ Add a class</button>${isAbroad(t) ? '' : `<button class="btn small" data-act="term" data-id="${t}">Build schedule ›</button>`}</div>`}</div>` : `<div class="${cls}">${inner}</div>`;
  };
  const years = [];
  for (let y = +start.slice(0, 4) - (start.endsWith('S') ? 1 : 0); D.termIdx(`${y}F`) <= lastIdx; y++) years.push(y);
  return `<div class="plan">
    <h1>${s.name.trim() && !/^new student$/i.test(s.name.trim()) ? esc(s.name.trim().split(' ')[0]) + "'s 4-year plan" : 'Your 4-year plan'}</h1>
    <p class="lede">${D.termIdx(sum.projected) > D.termIdx(s.gradTerm) ? `You picked ${D.termLabel(s.gradTerm)}, but at ${s.maxCredits} credits a semester this plan finishes in ${D.termLabel(sum.projected)}. Raise your max credits or add classes you've already taken in Profile.` : (sum.planned ? `On track to graduate ${D.termLabel(sum.projected)}.` : 'Nothing is planned yet. Drag classes from the class bank into a semester.')}${sum.planned ? ' Pick a planned semester to build its schedule.' : ''}</p>
    <div class="bar" role="img" aria-label="${sum.total} of ${D.DEGREE_CREDITS} credits"><i class="d" style="width:${pct(sum.earned)}%"></i><i class="p" style="width:${pct(sum.planned)}%"></i></div>
    <p class="hint barnote">${sum.total} of ${D.DEGREE_CREDITS} credits${sum.total < D.DEGREE_CREDITS ? ` · ${D.DEGREE_CREDITS - sum.total} to go` : ''}</p>
    ${s.id === 'new' && !s.completed.length && !s.inProgress.length ? `<section class="note firstrun" aria-labelledby="fr-h"><h2 id="fr-h">Add what you've already taken</h2><p>This plan assumes a blank slate. Add finished and in-progress classes, plus AP or transfer credit, and the plan will skip what you've already done.</p><button class="btn primary" data-act="edit">Add my classes</button></section>` : ''}
    ${attention.length ? `<section class="attn" aria-labelledby="attn-h"><h2 id="attn-h">Needs attention</h2>${attention.slice(0, 3).map((a) => a.term
      ? `<button class="attn-item" data-act="issue" data-id="${a.course || ''}" data-term="${a.term}"><span>${esc(a.text)}</span><span class="to">Open ${esc(D.termLabel(a.term))} ›</span></button>`
      : `<div class="attn-plain">${esc(a.text)}</div>`).join('')}${attention.length > 3 ? `<p class="hint" style="margin:6px 0 0">and ${attention.length - 3} more</p>` : ''}</section>` : ''}
    ${renderBank()}<div class="years">${years.map((y, n) => {
      const past = D.termIdx(`${y + 1}S`) < D.termIdx(s.currentTerm), key = 'y' + n;
      const credits = [`${y}F`, `${y + 1}S`].reduce((a, t) => a + (st.plan[t] ? E.termCredits(st.plan[t]) : 0), 0);
      const open = ui.det[key] ?? !past;
      return `<details class="fold year" data-keep="${key}" ${open ? 'open' : ''}><summary><span class="yh">Year ${n + 1} <span class="muted">${y}–${String(y + 1).slice(2)}</span></span><span class="ysum">${past ? 'Done' : credits ? credits + ' credits planned' : [`${y}F`, `${y + 1}S`].includes(s.currentTerm) ? 'In progress' : 'Nothing planned'}</span></summary><div class="year-cells">${cell(`${y}F`)}${cell(`${y + 1}S`)}</div></details>`;
    }).join('')}</div>
  </div>`;
}

/* ---------- semester screen ---------- */
function calendar(opt, ids) {
  const H = 52, hours = Array.from({ length: 10 }, (_, i) => 8 + i);
  const cols = DAYS.map((d) => `<div class="col ${d === ui.day ? 'on' : ''}" style="height:${H * 10}px" role="list" aria-label="${DAY_FULL[d]}">${ids.flatMap((id, i) => opt.picks[id].meetings.filter((m) => m.days.includes(d)).map((m) =>
    `<div class="blk" role="listitem" aria-label="${id}${m.lab ? ' lab' : ''}, ${DAY_FULL[d]} ${D.fmtTime(m.start)} to ${D.fmtTime(m.end)}" style="top:${((m.start - 480) / 60) * H}px;height:${((m.end - m.start) / 60) * H - 2}px;background:${PALETTE[i % PALETTE.length]}"><b>${id}${m.lab ? ' lab' : ''}</b>${D.fmtTime(m.start)}–${D.fmtTime(m.end)}</div>`)).join('')}</div>`).join('');
  // Phones show one day at a time: tabs pick the day, the CSS hides the other columns.
  const tabs = `<div class="days" role="tablist" aria-label="Day of the week">${DAYS.map((d) => `<button role="tab" aria-selected="${d === ui.day}" data-act="day" data-id="${d}">${DAY_NAMES[d]}</button>`).join('')}</div>`;
  return `${tabs}<div class="cal" role="group" aria-label="Weekly schedule"><div></div>${DAYS.map((d) => `<div class="dh">${DAY_NAMES[d]}</div>`).join('')}<div class="hrs" aria-hidden="true">${hours.map((h) => `<div>${((h + 11) % 12) + 1}${h < 12 ? 'a' : 'p'}</div>`).join('')}</div>${cols}</div>`;
}
function classRow(id, t, v, color, pick) {
  const co = E.info(id), open = ui.open === id;
  const rate = D.courseRating(id);
  const sub = pick ? `${D.PROFS[pick.prof].name} · ${D.meetingText(pick)} · ${D.seatText(pick)}` : co.name;
  let body = '';
  if (open) {
    const r = st.reasons[id];
    const why = r?.why?.[0] || '';
    const profs = co.profs.map((p) => D.PROFS[p]);
    const secs = D.sectionsFor(id, t);
    body = `<div class="cbody">${co.desc ? `<p>${esc(co.desc)}</p>` : ''}
      ${why ? `<p class="muted">${esc(why)}.${co.terms !== 'FS' ? ` Only offered in ${co.terms === 'F' ? 'fall' : 'spring'}.` : ''}</p>` : ''}
      ${co.prereq.length ? `<p><span class="muted">Needs:</span> ${co.prereq.map((g) => g.join(' or ')).join(', ')}</p>` : ''}
      <h4>Professors <span class="hint">(sample ratings)</span></h4>${profs.map((p) => `<div class="prof"><span>${esc(p.name)}</span><span class="rate ${rateCls(p.rating)}">${p.rating.toFixed(1)}<small>${rateWord(p.rating)}</small></span></div>`).join('')}
      ${secs.length ? `<div class="actions"><label>Section <select data-change="secpin" data-id="${id}" id="sp-${id.replace(/\W/g, '')}"><option value="">Automatic (best fit)</option>${secs.map((x) => `<option value="${x.id}" ${st.sectionPins[`${t}|${id}`] === x.id ? 'selected' : ''}>${x.num} · ${D.meetingText(x)} · ${esc(D.PROFS[x.prof].name)} · ${D.seatText(x)}</option>`).join('')}</select></label></div>${pick ? `<p class="hint">Room ${esc(pick.room)}. Times, rooms and seats are projected, not live Class Search data.</p>` : ''}` : ''}
      <div class="actions"><label>Move to <select data-change="moveto" data-id="${id}" id="mv-${id.replace(/\W/g, '')}">${sortedTerms().filter((x) => !(isAbroad(x) && !co.abroad)).map((x) => `<option value="${x}" ${x === t ? 'selected' : ''}>${D.termLabel(x)}</option>`).join('')}</select></label>
        <button class="btn small danger" data-act="remove" data-id="${id}">Remove</button></div></div>`;
  }
  const key = id.replace(/\W/g, '');
  return `<div class="crow ${open ? 'open' : ''}"><button class="chead" data-act="open" data-id="${id}" id="ch-${key}" aria-expanded="${open}" aria-controls="cb-${key}"><span class="dot" style="background:${color}" aria-hidden="true"></span>
    <span><span class="cname"><b>${id}</b>${esc(co.name)}</span><span class="csub">${esc(sub)}</span>${v.byCourse[id] ? `<span class="cissue">Problem: ${esc(v.byCourse[id][0])}</span>` : ''}</span>
    ${rateTag(rate)}</button>${open ? body.replace('<div class="cbody">', `<div class="cbody" id="cb-${key}">`) : ''}</div>`;
}
function renderTerm() {
  const terms = sortedTerms();
  if (!terms.includes(ui.term)) ui.term = terms[0];
  const t = ui.term, i = terms.indexOf(t), v = E.validate(st), p = st.prefs;
  const abroad = isAbroad(t);
  const res = abroad ? null : E.buildSchedules(st, t);
  if (res && ui.opt >= res.options.length) ui.opt = 0;
  ui.optCount = res ? res.options.length || 1 : 1;
  const opt = res?.options[ui.opt];
  const ids = res ? res.usable : [];
  const real = st.plan[t].filter((id) => !E.isFree(id));
  const free = st.plan[t].length - real.length;

  const q = ui.q.trim().toLowerCase();
  const allFound = q ? Object.values(D.COURSES).filter((c) => (c.id + ' ' + c.name).toLowerCase().includes(q)) : [];
  const found = allFound.slice(0, 7);
  const searchMsg = !q ? '' : !allFound.length
    ? `No class matches "${esc(ui.q.trim())}". Try a course code like COMP 210.`
    : allFound.length > found.length ? `${found.length} of ${allFound.length} shown. Keep typing to narrow.` : '';
  const add = ui.adding ? `<div class="addbox"><label for="q">Find a class</label><input type="search" placeholder="Code or name, like COMP 210" value="${esc(ui.q)}" data-change="q" id="q" autocomplete="off">
      <div aria-live="polite">${found.map((c) => { const pr = addProblem(c.id, t); return `<button class="res" data-act="add" data-id="${c.id}" ${pr ? 'disabled' : ''}><span><b>${c.id}</b> ${esc(c.name)}</span><small>${pr ? esc(pr) : ''}</small></button>`; }).join('')}${searchMsg ? `<p class="addmsg">${searchMsg}</p>` : ''}</div></div>`
    : `<button class="btn" data-act="addopen">Add a class</button>`;

  let right;
  if (abroad) right = `<div class="note"><h2>Abroad${st.student.abroadPlace ? ' in ' + esc(st.student.abroadPlace.split(',')[0]) : ''}</h2><p>No weekly schedule this semester. Courses you take abroad come back as general education or elective credit, so this semester is kept to classes that can transfer. Get them pre-approved before you go.</p></div>`;
  else if (opt && real.length) right = `
      ${res.problems.map((x) => `<div class="attn" role="alert">${x.id}: ${esc(x.msg)}</div>`).join('')}${calendar(opt, ids)}
      <p class="hint">Schedules are ranked by professor rating. Times are projected, not live Class Search data.</p>`;
  else if (!real.length) right = `<div class="note"><h2>Nothing with a meeting time yet</h2><p>This semester is empty. Add a class to see it on the calendar.</p></div>`;
  else right = `<div class="note err"><h2>These classes don't fit together</h2><p>${res.problems.map((x) => `${x.id}: ${esc(x.msg)}`).join('<br>') || 'Every combination has a time conflict with your current filters.'}</p>
      ${res.suggestions.length ? res.suggestions.map((sg) => `<p><button class="btn small" data-act="moveout" data-id="${sg.id}">Move ${sg.id} to another semester</button> <span class="muted">leaves ${sg.options} option(s)</span></p>`).join('') : '<p class="hint">Try an earlier start time or allow Fridays.</p>'}</div>`;

  const flagT = new Set([...Object.keys(v.byTerm), ...Object.keys(v.byCourse).map(termOf)].filter(Boolean));
  const semSel = `<label class="tb">Semester<select data-change="semester" id="sem">${terms.map((x) => `<option value="${x}" ${x === t ? 'selected' : ''}>${D.termLabel(x)}${flagT.has(x) ? ' · needs attention' : ''}</option>`).join('')}</select></label>`;
  const prefs = !abroad && real.length ? `<label class="tb">Earliest class<select data-change="pref" data-k="earliest" id="pf-earliest">${[[480, '8:00 AM'], [540, '9:00 AM'], [600, '10:00 AM'], [660, '11:00 AM']].map(([x, l]) => `<option value="${x}" ${p.earliest === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="tb check"><input type="checkbox" data-change="pref" data-k="noFri" id="pf-nofri" ${p.noFri ? 'checked' : ''}> No Fridays</label>
      <label class="tb check"><input type="checkbox" data-change="pref" data-k="full" id="pf-full" ${p.full ? 'checked' : ''}> Include full classes</label>` : '';
  const pager = opt && real.length ? `<span class="tb-end"><button class="btn" data-act="next">Show another schedule</button><span class="muted" aria-live="polite">${ui.opt + 1} of ${Math.min(res.total, res.options.length)}</span></span>` : '';
  const strip = `<div class="toolbar">${semSel}${prefs}${pager}</div>`;
  return `<div class="tscreen">${strip}<div class="thead"><h1 id="term-h">${D.termLabel(t)}</h1><span class="muted">${E.termCredits(st.plan[t])} credits</span></div>
    <div class="classes">${real.map((id) => classRow(id, t, v, PALETTE[Math.max(0, ids.indexOf(id)) % PALETTE.length], opt?.picks[id])).join('')}
      ${free ? `<p class="hint">${free * 3} open credits. ${abroad ? 'Pre-approved abroad electives.' : 'Free electives.'}</p>` : ''}${add}</div>
    <div class="pane">${right}</div></div>`;
}

/* ---------- modals ---------- */
const CHIP_WORD = { done: 'Done', inprog: 'In progress', planned: 'Planned', open: 'Not planned' };
const chipCls = (x) => (x === 'inprog' ? 'done' : x);
function renderRequirements() {
  const blocks = E.requirements(st);
  const tot = blocks.reduce((a, b) => a + b.total, 0), dn = blocks.reduce((a, b) => a + b.done, 0);
  const closed = (sl) => sl.status === 'done' || sl.status === 'inprog';
  const shown = blocks.filter((b) => !(ui.hideDone && b.done === b.total));
  const body = (b) => b.groups.map((g, gi) => {
    if (ui.hideDone && g.slots.every(closed)) return '';
    const slots = ui.hideDone ? g.slots.filter((sl) => !closed(sl)) : g.slots;
    const chips = slots.map((sl, si) => {
      const key = `${b.key}|${gi}|${si}`;
      if (sl.status !== 'open') return `<span class="chip ${chipCls(sl.status)}" data-tip="${sl.id}">${sl.id}<small>${CHIP_WORD[sl.status]}</small></span>`;
      const label = sl.id ? `${sl.id}<small>Not planned</small>` : `Pick 1 of ${sl.choices}<small>Not planned</small>`;
      return `<button class="chip open" data-act="reqopen" data-key="${key}" aria-expanded="${ui.reqOpen === key}" aria-controls="ro-${gi}">${label}</button>`;
    }).join('');
    const openSlot = g.slots.find((sl, si) => sl.status === 'open' && ui.reqOpen === `${b.key}|${gi}|${g.slots.indexOf(sl)}`);
    const opts = openSlot ? `<div class="reqopts" id="ro-${gi}">${openSlot.options.length ? openSlot.options.map((id) => {
      const term = E.earliestTerm(st, id), co = D.COURSES[id];
      return `<div class="ropt"><span><b>${id}</b> ${esc(co.name)}<small>${co.credits} credits${term ? '' : ' · no semester fits yet'}</small></span>${term ? `<button class="btn small primary" data-act="reqadd" data-id="${id}" data-term="${term}">Add to ${D.termLabel(term)}</button>` : ''}</div>`;
    }).join('') : '<p class="hint">Nothing available to add here.</p>'}</div>` : '';
    return `<div class="rgroup"><span class="muted">${esc(g.name)}</span><div class="chips">${chips}</div>${opts}</div>`;
  }).join('');
  return `<div class="reqs"><h1>What's left</h1><p class="lede">${dn} of ${tot} done or in progress, ${blocks.reduce((a, x) => a + x.groups.reduce((n, g) => n + g.slots.filter((sl) => sl.status === 'planned').length, 0), 0)} planned. Select a "Not planned" item to add it.</p>
    <label class="tb check"><input type="checkbox" data-change="hidedone" id="hidedone" ${ui.hideDone ? 'checked' : ''}> Hide finished requirements</label>
    ${shown.map((b) => `<details class="fold" data-keep="rq-${b.key}" ${ui.det['rq-' + b.key] ?? true ? 'open' : ''}><summary><span class="yh">${esc(b.title)}</span><span class="ysum">${b.done} of ${b.total} done</span></summary><div class="fold-body">${body(b)}</div></details>`).join('') || '<div class="note"><h2>Everything is done or planned</h2><p>Nothing left to add.</p></div>'}
  </div>`;
}
function renderEdit() {
  const d = ui.draft;
  const terms = D.termRange(D.nextTerm(d.currentTerm), d.gradTerm);
  return `<div class="scrim"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-h"><h2 id="m-h">Your profile</h2><div class="hint">Stands in for the Tar Heel Tracker until import is ready.</div>
    <h3>Basics</h3>
    <div class="field"><label for="d-name">Name</label><input type="text" id="d-name" data-d="name" value="${esc(d.name)}"></div>
    <fieldset class="field checks"><legend>Majors</legend><span>${Object.entries(D.MAJORS).map(([k, m]) => `<label><input type="checkbox" data-dm="${k}" ${d.majors.includes(k) ? 'checked' : ''}> ${m.name}</label>`).join('')}</span></fieldset>
    <p class="formerr" role="alert">${esc(ui.majErr)}</p>
    <div class="field"><label for="d-grad">Graduating</label><select id="d-grad" data-d="gradTerm">${D.termRange('2027S', '2031S').filter((t) => t.endsWith('S')).map((t) => `<option value="${t}" ${t === d.gradTerm ? 'selected' : ''}>${D.termLabel(t)}</option>`).join('')}</select></div>
    <div class="field"><label for="d-max">Max credits</label><input type="range" id="d-max" min="12" max="18" value="${d.maxCredits}" data-d="maxCredits"> <span id="mcv">${d.maxCredits}</span></div>
    <fieldset class="field checks"><legend>Study abroad</legend><span>${terms.map((t) => `<label><input type="checkbox" data-da="${t}" ${d.abroadTerms.includes(t) ? 'checked' : ''}> ${D.termLabel(t)}</label>`).join('')}</span></fieldset>
    <div class="field"><label for="d-where">Where</label><input type="text" id="d-where" data-d="abroadPlace" value="${esc(d.abroadPlace || '')}" placeholder="Optional"></div>
    <h3>Classes taken</h3>
    <table class="tbl">${d.completed.map((c, i) => `<tr><td><b>${c.id}</b></td><td>${esc(D.COURSES[c.id]?.name || '')}</td><td>${c.source}</td><td><button class="btn small" data-dx="c${i}">Remove</button></td></tr>`).join('')}
      ${d.inProgress.map((id, i) => `<tr><td><b>${id}</b></td><td>${esc(D.COURSES[id]?.name || '')}</td><td>In progress</td><td><button class="btn small" data-dx="p${i}">Remove</button></td></tr>`).join('')}</table>
    <div class="field"><label for="addcode" class="sr">Course code</label><input type="text" id="addcode" list="cl" placeholder="Course code, like MATH 233"><datalist id="cl">${Object.keys(D.COURSES).map((id) => `<option value="${id}">${esc(D.COURSES[id].name)}</option>`).join('')}</datalist>
      <select id="addstat" aria-label="Status"><option value="c">Completed</option><option value="p">In progress</option></select><button class="btn small" data-act="draft-add">Add</button></div>
    <p class="formerr" id="add-err" role="alert">${esc(ui.formErr)}</p>
    ${d.transfers.length ? `<h3>Transfer and AP credit</h3><table class="tbl">${d.transfers.map((t, i) => `<tr><td>${esc(t.from)}</td><td>${t.to || 'Elective'}</td><td>${t.credits} cr</td><td><b>${{ applied: 'Applied', pending: 'Pending', denied: 'No credit', elective: 'Elective only' }[t.status]}</b>${t.note ? `<div class="hint">${esc(t.note)}</div>` : ''}</td><td>${t.status === 'pending' ? `<button class="btn small primary" data-act="approve" data-i="${i}">Mark approved</button>` : ''}</td></tr>`).join('')}</table>` : ''}
    <div class="mfoot"><button class="btn" data-act="cancel">Cancel</button><button class="btn primary" data-act="saveedit">Save and re-plan</button></div></div></div>`;
}

function renderSwitch() {
  return `<div class="scrim"><div class="modal narrow" role="alertdialog" aria-modal="true" aria-labelledby="m-h" aria-describedby="m-d"><h2 id="m-h">Start over?</h2>
    <p id="m-d" style="margin-top:8px">This clears the plan for ${esc(st.student.name)}, including every class you kept in place or added. You can undo for 10 seconds, or download the plan first.</p>
    <div class="mfoot"><button class="btn" data-act="cancel">Keep this plan</button><button class="btn" data-act="download">Download plan</button><button class="btn primary" data-act="switchgo">Start over</button></div></div></div>`;
}

/* ---------- render ---------- */
const TABS = [['plan', '4-Year Plan'], ['schedule', 'Schedule'], ['reqs', 'Requirements']];
const ICONS = {
  plan: '<path d="M4 5h16v15H4zM4 10h16M9 5v15M15 10v10"/>',
  schedule: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  reqs: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
};
const icon = (k) => `<svg class="ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
let lastModal = null;
function render() {
  const prev = document.activeElement, prevSig = root.contains(prev) ? sig(prev) : null;
  const caret = prev && prev.id === 'q' ? prev.selectionStart : null;
  if (!st) { renderLanding(); document.title = 'RegiSTAR'; }
  else {
    const failed = ui.saveError;
    root.innerHTML = `<div id="app"><header class="top"><div class="brand">Regi<b>STAR</b></div><div class="who">${failed ? '<span class="saved bad">Not saved</span>' : ''}<details class="menu" id="acct" ${ui.menu ? 'open' : ''}><summary id="acct-btn">${esc(st.student.name)}</summary>
          <div class="menu-list"><button data-act="edit">Profile</button><button data-act="download">Download plan</button><button class="danger" data-act="switch">Start over</button></div></details></div></header>
      ${failed ? `<div class="banner" role="alert"><span><b>Changes can't be saved in this browser.</b> Download your plan before closing this tab.</span><button class="btn small" data-act="download">Download plan</button></div>` : ''}
      <div class="shell"><nav class="sidenav" aria-label="Main"><div role="tablist" aria-orientation="vertical" aria-label="Sections">${TABS.map(([k, l]) => `<button role="tab" id="tab-${k}" aria-selected="${ui.tab === k}" aria-controls="main" tabindex="${ui.tab === k ? 0 : -1}" data-act="tab" data-id="${k}">${icon(k)}<span>${l}</span></button>`).join('')}</div></nav>
      <main class="page" id="main" role="tabpanel" aria-labelledby="tab-${ui.tab}" tabindex="-1">${ui.tab === 'plan' ? renderPlan() : ui.tab === 'schedule' ? renderTerm() : renderRequirements()}</main></div></div>${ui.modal === 'edit' ? renderEdit() : ui.modal === 'switch' ? renderSwitch() : ''}`;
    document.title = 'RegiSTAR';
  }
  // Put focus back: into a newly opened dialog, back where it was after a dialog closes, else the same control.
  const dlg = root.querySelector('[role=dialog],[role=alertdialog]');
  if (dlg && lastModal !== ui.modal) { (dlg.querySelector('.btn.primary, ' + FOCUSABLE) || dlg).focus(); }
  else if (!dlg && lastModal && ui.returnSel) { (root.querySelector(ui.returnSel) || root.querySelector('#main'))?.focus(); }
  else if (prevSig) {
    const el = root.querySelector(prevSig);
    if (el) { el.focus(); if (caret !== null && el.setSelectionRange) el.setSelectionRange(caret, caret); }
  }
  lastModal = dlg ? ui.modal : null;
}
function openModal(name) { ui.returnSel = document.activeElement?.closest?.('#acct') ? '#acct-btn' : sig(document.activeElement); ui.modal = name; render(); }
function closeModal() { ui.formErr = ''; ui.majErr = ''; ui.modal = null; ui.draft = null; render(); }
function downloadPlan() {
  const blob = new Blob([JSON.stringify(st, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `registar-plan-${(st.student.name || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function goToIssue(term, course) {
  ui.tab = 'schedule'; ui.term = term; ui.open = course || null; ui.opt = 0; ui.adding = false; render();
  const target = course ? document.getElementById('ch-' + course.replace(/\W/g, '')) : document.getElementById('term-h');
  if (target) { if (!course) target.tabIndex = -1; target.focus(); target.scrollIntoView({ block: 'center' }); }
}

/* ---------- events ---------- */
// Remember which dropdown sections are open, so a re-render keeps them as the user left them.
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.id === 'acct') ui.menu = d.open;
  else if (d.dataset?.keep) ui.det[d.dataset.keep] = d.open;
}, true);
function closeMenu(focus) {
  const d = document.getElementById('acct');
  ui.menu = false;
  if (d) { d.open = false; if (focus) document.getElementById('acct-btn')?.focus(); }
}
document.addEventListener('click', (e) => {
  if (ui.menu && !e.target.closest('#acct')) closeMenu();
  else if (e.target.closest('#acct .menu-list')) ui.menu = false;
  const dx = e.target.closest('[data-dx]');
  if (dx && ui.draft) { const i = +dx.dataset.dx.slice(1); (dx.dataset.dx[0] === 'c' ? ui.draft.completed : ui.draft.inProgress).splice(i, 1); return render(); }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  switch (act) {
    case 'term': ui.tab = 'schedule'; ui.term = id; ui.open = null; ui.opt = 0; ui.adding = false; render(); window.scrollTo(0, 0); return;
    case 'goterm': ui.term = id; ui.open = null; ui.opt = 0; ui.adding = false; return render();
    case 'tab': ui.tab = id; ui.open = null; ui.adding = false; ui.planAdd = null; render(); window.scrollTo(0, 0); return;
    case 'open': ui.open = ui.open === id ? null : id; return render();
    case 'remove': return removeCourse(id);
    case 'addopen': ui.adding = true; render(); document.getElementById('q')?.focus(); return;
    case 'add': return addCourse(id, ui.term);
    case 'planaddopen': ui.planAdd = id; ui.q = ''; render(); document.getElementById('pq')?.focus(); return;
    case 'planaddclose': ui.planAdd = null; ui.q = ''; return render();
    case 'planadd': { const term = el.dataset.term; ui.planAdd = null; return withUndo(`Added ${id} to ${D.termLabel(term)}.`, () => addCourse(id, term)); }
    case 'planremove': { const from = termOf(id); return withUndo(`Removed ${id} from ${D.termLabel(from)}.`, () => removeCourse(id)); }
    case 'reqopen': ui.reqOpen = ui.reqOpen === el.dataset.key ? null : el.dataset.key; return render();
    case 'reqadd': {
      const term = el.dataset.term; ui.reqOpen = null; addCourse(id, term); ui.tab = 'reqs'; render();
      return toast(`Added ${id} to ${D.termLabel(term)}.`, 'Open that semester', () => goToIssue(term, id));
    }
    case 'next': ui.opt = (ui.opt + 1) % ui.optCount; return render();
    case 'closemodal': if (el.classList.contains('scrim') && e.target !== el) return; return closeModal();
    case 'edit': ui.formErr = ''; ui.majErr = ''; ui.draft = JSON.parse(JSON.stringify(st.student)); return openModal('edit');
    case 'cancel': return closeModal();
    case 'switch': return openModal('switch');
    case 'switchgo': {
      const snapshot = st;
      try { localStorage.removeItem(KEY); } catch { /* nothing saved to remove */ }
      st = null; ui.tab = 'plan'; ui.modal = null; ui.returnSel = null; render();
      toast('Plan cleared.', 'Undo', () => { st = snapshot; save(); render(); });
      return;
    }
    case 'download': return downloadPlan();
    case 'issue': return goToIssue(el.dataset.term, id);
    case 'day': ui.day = id; return render();
    case 'start': st = newState(D.STUDENTS[id]); ui.tab = 'plan'; save(); return render();
    case 'moveout': {
      const t = ui.term; st.plan[t] = st.plan[t].filter((x) => x !== id); delete st.sectionPins[`${t}|${id}`];
      const later = sortedTerms().find((x) => D.termIdx(x) > D.termIdx(t) && !isAbroad(x) && D.COURSES[id].terms.includes(x.slice(-1)));
      if (later) { st.plan[later].push(id); st.pins[id] = later; }
      ui.opt = 0; save(); return render();
    }
    case 'draft-add': {
      const code = document.getElementById('addcode').value.trim().toUpperCase();
      const d = ui.draft, err = (m) => { ui.formErr = m; render(); document.getElementById('addcode')?.focus(); };
      if (!code) return err('Type a course code first, like MATH 233.');
      if (!D.COURSES[code]) return err(`${code} isn't in the sample catalog. Pick a code from the suggestions as you type.`);
      if (d.completed.some((c) => c.id === code) || d.inProgress.includes(code)) return err(`${code} is already in your list.`);
      ui.formErr = '';
      if (document.getElementById('addstat').value === 'c') { const prev = D.termRange('2020S', d.currentTerm).filter((t) => t !== d.currentTerm).pop(); d.completed.push({ id: code, term: prev, source: 'UNC' }); } else d.inProgress.push(code);
      render(); document.getElementById('addcode')?.focus(); return;
    }
    case 'approve': {
      const t = ui.draft.transfers[+el.dataset.i]; t.status = 'applied';
      if (t.to && !ui.draft.completed.some((c) => c.id === t.to)) ui.draft.completed.push({ id: t.to, term: ui.draft.currentTerm, source: 'Transfer', credits: t.credits });
      return render();
    }
    case 'saveedit': {
      const d = ui.draft;
      if (!d.majors.length) { ui.majErr = 'Pick at least one major.'; return render(); }
      d.abroadTerms = d.abroadTerms.filter((t) => D.termIdx(t) <= D.termIdx(d.gradTerm));
      st.student = d; st.pins = Object.fromEntries(Object.entries(st.pins).filter(([c]) => !E.doneIds(d).includes(c)));
      st.excluded = []; ui.modal = null; ui.draft = null; return rebuild();
    }
  }
});
document.addEventListener('change', (e) => {
  const el = e.target, k = el.dataset.change;
  if (el.id === 'openfile') {
    const f = el.files[0], msg = document.getElementById('openmsg');
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const s = JSON.parse(r.result);
        if (!s || s.v !== 1 || !s.student || !s.plan) throw new Error('shape');
        st = s; ui.tab = 'plan'; save(); render();
      } catch { msg.textContent = "That file isn't a RegiSTAR plan. Pick a file saved with Download plan."; }
    };
    r.onerror = () => { msg.textContent = "Couldn't read that file. Try again."; };
    r.readAsText(f);
    return;
  }
  if (el.dataset.d && ui.draft) {
    const key = el.dataset.d; ui.draft[key] = key === 'maxCredits' ? +el.value : el.value;
    if (key === 'gradTerm') { ui.draft.abroadTerms = ui.draft.abroadTerms.filter((t) => D.termIdx(t) <= D.termIdx(el.value)); render(); }
    return;
  }
  if (el.dataset.dm) { ui.majErr = ''; const m = ui.draft.majors, i = m.indexOf(el.dataset.dm); if (el.checked && i < 0) m.push(el.dataset.dm); if (!el.checked && i >= 0) m.splice(i, 1); return; }
  if (el.dataset.da) { const a = ui.draft.abroadTerms, i = a.indexOf(el.dataset.da); if (el.checked && i < 0) a.push(el.dataset.da); if (!el.checked && i >= 0) a.splice(i, 1); return; }
  if (k === 'bankadd') { if (!el.value) return; const id = el.dataset.id, term = el.value; return withUndo(`Added ${id} to ${D.termLabel(term)}.`, () => addCourse(id, term)); }
  if (k === 'planmove') { const id = el.dataset.id, from = termOf(id); return withUndo(`Moved ${id} to ${D.termLabel(el.value)}.`, () => move(id, el.value)); }
  if (k === 'hidedone') { ui.hideDone = el.checked; return render(); }
  if (k === 'semester') { ui.term = el.value; ui.open = null; ui.opt = 0; ui.adding = false; return render(); }
  if (k === 'moveto') return move(el.dataset.id, el.value);
  if (k === 'secpin') { const key = `${ui.term}|${el.dataset.id}`; if (el.value) st.sectionPins[key] = el.value; else delete st.sectionPins[key]; ui.opt = 0; save(); return render(); }
  if (k === 'pref') { const pk = el.dataset.k; st.prefs[pk] = el.type === 'checkbox' ? el.checked : +el.value; ui.opt = 0; save(); return render(); }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.change === 'q') { ui.q = el.value; render(); }
  if (el.dataset.change === 'bq') { ui.bq = el.value; render(); }
  if (el.dataset.d === 'maxCredits') { document.getElementById('mcv').textContent = el.value; ui.draft.maxCredits = +el.value; }
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'blank') return;
  e.preventDefault();
  const f = new FormData(e.target), majors = f.getAll('m');
  if (!majors.length) { document.getElementById('blank-err').textContent = 'Pick at least one major so we know which requirements to plan.'; return; }
  st = newState({ id: 'new', name: f.get('name') || 'New student', year: 'First-year', entered: '2026F', currentTerm: '2026F', gradTerm: f.get('grad'), majors, abroadTerms: [], abroadPlace: '', maxCredits: 16, completed: [], inProgress: [], transfers: [] });
  save(); render();
});
/* ---------- drag and drop (mouse). Keyboard and touch use the dropdowns instead. ---------- */
let drag = null;
const dragCleanup = () => {
  document.body.classList.remove('dragging');
  document.querySelectorAll('.drop-ok,.drop-no,.over,.drag-src').forEach((n) => { n.classList.remove('drop-ok', 'drop-no', 'over', 'drag-src'); n.removeAttribute('data-why'); });
};
document.addEventListener('dragstart', (e) => {
  const el = e.target.closest?.('[data-drag]');
  if (!el || !st) return;
  drag = { id: el.dataset.drag, from: el.dataset.from || null };
  e.dataTransfer.setData('text/plain', drag.id); e.dataTransfer.effectAllowed = 'move';
  // Only touch classes here. A re-render would cancel the drag.
  requestAnimationFrame(() => {
    document.body.classList.add('dragging'); el.classList.add('drag-src');
    document.querySelectorAll('.tcell[data-term]').forEach((c) => {
      const t = c.dataset.term, why = t === drag.from ? 'same' : hardBlock(drag.id, t);
      if (t === drag.from) return;
      c.classList.add(why ? 'drop-no' : 'drop-ok'); if (why) c.dataset.why = why;
    });
    if (drag.from) document.getElementById('bank')?.classList.add('drop-ok');
  });
});
document.addEventListener('dragover', (e) => {
  if (!drag) return;
  const c = e.target.closest('.tcell.drop-ok') || e.target.closest('.bank.drop-ok');
  document.querySelectorAll('.over').forEach((n) => n !== c && n.classList.remove('over'));
  if (c) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; c.classList.add('over'); }
});
document.addEventListener('drop', (e) => {
  if (!drag) return;
  const c = e.target.closest('.tcell.drop-ok') || e.target.closest('.bank.drop-ok');
  if (!c) return;
  e.preventDefault();
  const { id, from } = drag; drag = null; dragCleanup();
  if (c.classList.contains('bank')) return withUndo(`Took ${id} out of ${D.termLabel(from)}.`, () => removeCourse(id));
  const term = c.dataset.term;
  if (from) return withUndo(`Moved ${id} to ${D.termLabel(term)}.`, () => move(id, term));
  withUndo(`Added ${id} to ${D.termLabel(term)}.`, () => addCourse(id, term));
});
document.addEventListener('dragend', () => { drag = null; dragCleanup(); });
document.addEventListener('keydown', (e) => {
  // Tabs: arrow keys move between them.
  const tabEl = e.target.closest?.('[role=tab][data-act=tab]');
  if (tabEl && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
    e.preventDefault();
    const keys = TABS.map((x) => x[0]), i = keys.indexOf(ui.tab);
    ui.tab = e.key === 'Home' ? keys[0] : e.key === 'End' ? keys[keys.length - 1] : keys[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : keys.length - 1)) % keys.length];
    ui.open = null; ui.adding = false; render();
    document.getElementById('tab-' + ui.tab)?.focus();
    return;
  }
  if (e.key === 'Escape' && ui.menu) return closeMenu(true);
  if (!ui.modal) return;
  if (e.key === 'Escape') return closeModal();
  if (e.key !== 'Tab') return;
  // Keep Tab inside the open dialog.
  const dlg = root.querySelector('[role=dialog],[role=alertdialog]');
  const items = dlg ? [...dlg.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null) : [];
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  else if (!dlg.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
});

render();
