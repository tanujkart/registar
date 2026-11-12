// RegiSTAR: Semester Scheduler. Uses real sections scraped from UNC Class Search (see scrape/scrape.js).
const KEY = 'registar.sched.v1';
const TERMS = [{ key: '2027S', label: 'Spring 2027', file: 'data/sections-2027S.json' }];
const PALETTE = ['#13294b', '#2f6f99', '#456f4c', '#9a512b', '#74578a', '#7a6a1f', '#4f5a63', '#8a3b5a'];
const DAY_KEYS = ['M', 'T', 'W', 'R', 'F', 'S', 'U'];
const DAY_SHORT = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri', S: 'Sat', U: 'Sun' };
const DAY_FULL = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', R: 'Thursday', F: 'Friday', S: 'Saturday', U: 'Sunday' };
const FOCUS = {
  'FC-AESTH': 'Aesthetic and Interpretive Analysis',
  'FC-CREATE': 'Creative Expression, Practice, and Production',
  'FC-GLOBAL': 'Global Understanding and Engagement',
  'FC-KNOWING': 'Ways of Knowing',
  'FC-LAB': 'Empirical Investigation Lab',
  'FC-NATSCI': 'Natural Scientific Investigation',
  'FC-PAST': 'Engagement with the Human Past',
  'FC-POWER': 'Power and Society',
  'FC-QUANT': 'Quantitative Reasoning',
  'FC-VALUES': 'Ethical and Civic Values',
};
const REQUIRED_CREDITS = 120;
// Sample students. Every class is a real UNC course; "completed" is through Spring 2026, "inProgress" is Fall 2026,
// and "picks" is the example Spring 2027 schedule they start with.
const SAMPLES = {
  maya: {
    id: 'maya', name: 'Maya Chen', year: 'Sophomore', major: 'computer-science-major-bs',
    blurb: 'Sophomore heading into spring with computer science and statistics classes. A good one to see how a mostly finished gen-ed plan looks.',
    completed: [
      { id: 'ENGL 105', credits: 3 }, { id: 'MATH 231', credits: 4 }, { id: 'COMP 110', credits: 3 }, { id: 'MATH 232', credits: 4 },
      { id: 'PSYC 101', credits: 3 }, { id: 'PHIL 101', credits: 3 }, { id: 'ECON 101', credits: 4 }, { id: 'COMP 210', credits: 3 },
      { id: 'MATH 233', credits: 4 }, { id: 'STOR 155', credits: 3 }, { id: 'ARTH 151', credits: 3 },
      { id: 'IDST 101', credits: 1 }, { id: 'IDST 111L', credits: 1 },
    ],
    inProgress: ['COMP 283', 'COMP 301', 'MATH 347', 'STOR 435', 'HIST 128'],
    picks: ['COMP 311', 'COMP 455', 'STOR 455', 'ECON 410', 'MUSC 121'],
  },
  jordan: {
    id: 'jordan', name: 'Jordan Reyes', year: 'First-year', major: 'biology-major-bs',
    blurb: 'First-year with AP and transfer credit, mostly intro science. A good one to see how many focus capacities are still open.',
    completed: [{ id: 'BIOL 101', credits: 4 }, { id: 'PSYC 101', credits: 3 }, { id: 'ENGL 105', credits: 3 }],
    inProgress: ['CHEM 101', 'MATH 231', 'PSYC 210', 'HIST 128'],
    picks: ['CHEM 102', 'MATH 232', 'SOCI 101', 'DRAM 120'],
  },
};
// Requirements we can check from UNC's catalog attributes (IDEAs in Action, 2026 catalog).
const HI_CODES = ['HI-INTERN', 'HI-PERFORM', 'HI-SERVICE', 'HI-LEARNTA', 'HI-GENERAL', 'HI-ABROAD', 'HI-COIL'];
const REQS = [
  { key: 'thrive', group: 'First-Year Foundations', name: 'College Thriving', codes: ['FY-THRIVE'] },
  { key: 'data', group: 'First-Year Foundations', name: 'Data Literacy Lab', codes: ['FY-DATA'] },
  { key: 'launch', group: 'First-Year Foundations', name: 'First-Year Seminar or First-Year Launch', codes: ['FY-SEMINAR', 'FY-LAUNCH'] },
  { key: 'writing', group: 'First-Year Foundations', name: 'English Composition and Rhetoric', codes: ['FY-WRITING'] },
  { key: 'lang', group: 'First-Year Foundations', name: 'Global Language through level 3', codes: ['GLBL-LANG'] },
  ...Object.entries(FOCUS).filter(([k]) => k !== 'FC-LAB').map(([k, v]) => ({ key: k, group: 'Focus Capacities', name: v, codes: [k] })),
  { key: 'FC-LAB', group: 'Focus Capacities', name: 'Empirical Investigation Lab', codes: ['FC-LAB'] },
  { key: 'hi', group: 'Reflection and Integration', name: 'High-Impact Experience', codes: HI_CODES },
  { key: 'lfit', group: 'Lifetime Fitness', name: 'Lifetime Fitness', codes: ['LIFE-FIT'] },
];
const NOT_TRACKED = ['Research and Discovery', 'Communication Beyond Carolina', 'Interdisciplinary course', 'Foundations of American Democracy', 'Campus Life Experience', 'Disciplinary distribution'];
const EARLIEST = [[480, '8:00 AM'], [540, '9:00 AM'], [600, '10:00 AM'], [660, '11:00 AM']];

const root = document.getElementById('root');
const toastEl = document.getElementById('toast');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = (id) => id.replace(/\W/g, '');

/* ---------- data ---------- */
let MAJORS = null;     // majors.json: { slug: { title, items } }
let CAT = null;        // catalog.json: { courses: { id: { g: [gen-ed codes], req } } }
let DATA = null;       // { term, scrapedAt, courses: {id: {id,name,secs:[...]}}, list: [course] }
let loadError = '';

function parseMeeting(sched) {
  const m = /^([A-Z]+) (\d\d):(\d\d) ([AP])M-(\d\d):(\d\d) ([AP])M$/.exec(sched || '');
  if (!m) return null;
  const mins = (h, mm, ap) => ((Number(h) % 12) + (ap === 'P' ? 12 : 0)) * 60 + Number(mm);
  const days = (m[1].match(/TH|SU|M|T|W|F|S/g) || []).map((d) => (d === 'TH' ? 'R' : d === 'SU' ? 'U' : d));
  return { days, start: mins(m[2], m[3], m[4]), end: mins(m[5], m[6], m[7]) };
}
async function load() {
  const t = TERMS[0];
  try {
    const r = await fetch(t.file);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const courses = {};
    for (const s of j.sections) {
      const c = (courses[s.id] ||= { id: s.id, name: s.name, secs: [] });
      c.secs.push({ course: s.id, section: s.section, classNo: s.classNo, hours: parseFloat(s.hours) || 0, mode: s.mode, seats: s.seats, schedule: s.schedule, dates: s.dates, m: parseMeeting(s.schedule) });
    }
    const list = Object.values(courses);
    for (const c of list) c.key = c.id.replace(/\s/g, '').toLowerCase();
    DATA = { term: j.term, scrapedAt: j.scrapedAt, courses, list, subjects: [...new Set(list.map((c) => c.id.split(' ')[0]))].sort() };
    try { const cr = await fetch('data/catalog.json'); if (cr.ok) CAT = (await cr.json()).courses; } catch { /* focus filter stays off */ }
    try { const mr = await fetch('data/majors.json'); if (mr.ok) MAJORS = (await mr.json()).majors; } catch { /* major requirements stay off */ }
    if (CAT) for (const c of list) if (CAT[c.id]?.n) c.name = CAT[c.id].n; // full catalog titles beat Class Search abbreviations
  } catch (e) { loadError = String(e.message || e); }
}

/* ---------- state ---------- */
const blank = () => ({ student: null, tab: 'sched', picks: [], pins: {}, prefs: { earliest: 480, noFri: false, full: true } });
let st = (() => {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.picks)) return { ...blank(), ...s, prefs: { ...blank().prefs, ...s.prefs } }; } catch { /* fall through */ }
  return blank();
})();
const ui = { open: null, only: null, noteUndo: null, q: '', subj: '', fc: '', day: 'M', saveError: false };
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); ui.saveError = false; } catch { ui.saveError = true; } }

/* ---------- scheduling ---------- */
const fmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const fmtShort = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ''}`; };
const overlap = (a, b) => a.days.some((d) => b.days.includes(d)) && a.start < b.end && b.start < a.end;
const meetText = (s) => (s.m ? `${s.m.days.map((d) => DAY_SHORT[d]).join(' ')} ${fmt(s.m.start)}–${fmt(s.m.end)}` : s.schedule === 'None' ? 'No set meeting time' : s.schedule);
const seatText = (s) => (s.seats >= 999 ? 'Open' : s.seats <= 0 ? 'Full' : `${s.seats} seat${s.seats === 1 ? '' : 's'} open`);
const modeText = (s) => s.mode.replace(/^In-Person \(On Campus\)$/, 'In person').replace(/\(|\)/g, '');

function solve() {
  const p = st.prefs, picks = {}, problems = {};
  const cand = [];
  for (const id of st.picks) {
    const c = DATA.courses[id]; if (!c) continue;
    const pinned = st.pins[id] && c.secs.find((s) => s.classNo === st.pins[id]);
    if (pinned) { if (pinned.m) cand.push({ id, opts: [pinned] }); else picks[id] = pinned; continue; }
    const timed = c.secs.filter((s) => s.m);
    if (!timed.length) { picks[id] = null; problems[id] = { kind: 'none', msg: 'No set meeting time this semester (online, research or independent study). It does not appear on the calendar.' }; continue; }
    const ok = timed.filter((s) => s.m.start >= p.earliest && !(p.noFri && s.m.days.includes('F')) && (p.full || s.seats > 0));
    if (!ok.length) { problems[id] = { kind: 'filters', msg: 'Every section is ruled out by your filters (earliest time, Fridays or full classes).' }; continue; }
    ok.sort((a, b) => (b.seats > 0) - (a.seats > 0) || a.section.localeCompare(b.section));
    cand.push({ id, opts: ok });
  }
  cand.sort((a, b) => a.opts.length - b.opts.length);
  let best = [], nodes = 0;
  const cur = [];
  (function go(i) {
    if (nodes++ > 60000) return;
    if (cur.filter(Boolean).length + (cand.length - i) <= best.filter(Boolean).length) return;
    if (i === cand.length) { if (cur.filter(Boolean).length > best.filter(Boolean).length) best = cur.slice(); return; }
    for (const s of cand[i].opts) {
      if (cur.some((x) => x && overlap(x.m, s.m))) continue;
      cur.push(s); go(i + 1); cur.pop();
      if (best.filter(Boolean).length === cand.length) return;
    }
    cur.push(null); go(i + 1); cur.pop();
  })(0);
  cand.forEach((c, i) => {
    if (best[i]) picks[c.id] = best[i];
    else { picks[c.id] = null; problems[c.id] = { kind: 'conflict', msg: 'Every section overlaps another class on your list. Remove a class or choose a different section for one of them.' }; }
  });
  return { picks, problems };
}

/* ---------- search ---------- */
const focusOf = (id) => (CAT?.[id]?.g || []).filter((g) => FOCUS[g]);
const codesOf = (id) => CAT?.[id]?.g || [];
const meets = (id, key) => { const r = REQS.find((x) => x.key === key); return !!r && codesOf(id).some((g) => r.codes.includes(g)); };
const filtersOn = () => !!(ui.subj || ui.fc || ui.only);
function search(q) {
  const raw = q.trim().toLowerCase();
  if (!raw && !filtersOn()) return { hits: [], total: 0 };
  const key = raw.replace(/\s/g, ''), words = raw.split(/\s+/);
  const sm = st.student && SAMPLES[st.student];
  const chosen = new Set([...st.picks, ...(sm ? [...sm.completed.map((c) => c.id), ...sm.inProgress] : [])]), out = [];
  for (const c of DATA.list) {
    if (chosen.has(c.id)) continue;
    if (ui.subj && c.id.split(' ')[0] !== ui.subj) continue;
    if (ui.fc && !meets(c.id, ui.fc)) continue;
    if (ui.only && !ui.only.ids.includes(c.id)) continue;
    let score = 1;
    if (raw) {
      const name = c.name.toLowerCase();
      score = 0;
      if (c.key === key) score = 5; else if (c.key.startsWith(key)) score = 4; else if (c.key.includes(key)) score = 2;
      else if (words.every((w) => name.includes(w))) score = name.startsWith(raw) ? 3 : 1;
    }
    if (score) out.push([score, c]);
  }
  out.sort((a, b) => b[0] - a[0] || a[1].id.localeCompare(b[1].id, undefined, { numeric: true }));
  const limit = raw ? 8 : 20;
  return { hits: out.slice(0, limit).map((x) => x[1]), total: out.length };
}
function resultsHtml() {
  const q = ui.q.trim();
  if (!q && !filtersOn()) return '';
  const { hits, total } = search(q);
  if (!total) return `<p class="addmsg">${q ? `No class matches "${esc(q)}"${filtersOn() ? ' with these filters' : ''}. Try a course code like COMP 210.` : 'No classes with these filters are offered this semester.'}</p>`;
  const rows = hits.map((c) => {
    const timed = c.secs.filter((s) => s.m).length, cr = [...new Set(c.secs.map((s) => s.hours))].filter(Boolean);
    const fcs = focusOf(c.id).map((g) => `<span class="tag">${esc(FOCUS[g])}</span>`).join('');
    return `<button class="res" data-act="add" data-id="${esc(c.id)}"><span><b>${esc(c.id)}</b> ${esc(c.name)}${fcs ? `<br>${fcs}` : ''}</span><small>${cr.length ? cr.join('–') + ' cr · ' : ''}${c.secs.length} section${c.secs.length === 1 ? '' : 's'}${timed ? '' : ', no meeting time'}</small></button>`;
  }).join('');
  return rows + (total > hits.length ? `<p class="addmsg">${hits.length} of ${total} shown. Keep typing or add a filter to narrow.</p>` : '');
}
function filtersHtml() {
  return `<div class="filters"><label class="tb">Subject<select data-input="subj" id="f-subj"><option value="">All subjects</option>${DATA.subjects.map((x) => `<option value="${esc(x)}" ${ui.subj === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <label class="tb">Requirement<select data-input="fc" id="f-fc" ${CAT ? '' : 'disabled'}><option value="">${CAT ? 'Any' : 'Not loaded'}</option>${[...new Set(REQS.map((r) => r.group))].map((g) => `<optgroup label="${esc(g)}">${REQS.filter((r) => r.group === g).map((r) => `<option value="${r.key}" ${ui.fc === r.key ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    ${ui.only ? `<p class="onlynote">Showing classes for <b>${esc(ui.only.name)}</b></p>` : ''}${filtersOn() ? '<button class="btn small" data-act="clearfilters">Clear filters</button>' : ''}</div>`;
}

/* ---------- graduation progress ---------- */
const courseName = (id) => DATA.courses[id]?.name || CAT?.[id]?.n || id;
function courseCredits(id) {
  const sec = DATA.courses[id]?.secs.find((x) => x.hours);
  if (sec) return sec.hours;
  return parseFloat(CAT?.[id]?.c) || 3;
}
const studentOf = () => SAMPLES[st.student];
// A class fills one gen-ed requirement and, separately, one major requirement (UNC lets major courses double count for gen-ed).
const courseNum = (id) => parseInt(id.split(' ')[1], 10) || 0;
function slotFits(slot, id) {
  if (slot.codes) return codesOf(id).some((g) => slot.codes.includes(g));
  const it = slot.item;
  if (it.options.includes(id)) return true;
  const p = it.pattern;
  return !!p && id.startsWith(p.subject + ' ') && courseNum(id) >= p.min && !p.exclude.includes(id) && !/\d[A-Z]$/.test(id);
}
function majorSlots() {
  const mj = MAJORS?.[studentOf().major];
  if (!mj) return { slots: [], untracked: [], title: '' };
  const slots = [], untracked = [];
  mj.items.forEach((it, i) => {
    if (!it.options.length && !it.pattern) { untracked.push(it.name.replace(/:$/, '')); return; }
    const n = it.count || 1;
    for (let k = 1; k <= n; k++) {
      const base = it.pattern ? `${it.pattern.subject} course numbered ${it.pattern.min} or higher` : it.name.replace(/:$/, '');
      slots.push({ key: `maj${i}-${k}`, group: `${mj.title} · ${it.section || 'Requirements'}`, name: n > 1 ? `${base} (${k} of ${n})` : base, item: it, major: true });
    }
  });
  return { slots, untracked, title: mj.title };
}
// Each class fills at most one slot in the list it is matched against, so one class is never counted twice there.
function matchSlots(slots, ids, taken) {
  const owner = { ...taken };           // slot key -> course id
  function place(id, seen) {
    for (const r of slots) {
      if (seen.has(r.key) || taken[r.key] || !slotFits(r, id)) continue;
      seen.add(r.key);
      if (!owner[r.key] || place(owner[r.key], seen)) { owner[r.key] = id; return true; }
    }
    return false;
  }
  for (const id of ids) place(id, new Set());
  return owner;
}
function progress() {
  const sm = studentOf();
  const done = sm.completed.map((c) => c.id), inprog = sm.inProgress, planned = st.picks.filter((id) => !done.includes(id) && !inprog.includes(id));
  const cr = (ids, list) => ids.reduce((n, id) => n + (list?.find?.((c) => c.id === id)?.credits ?? courseCredits(id)), 0);
  const credits = { done: cr(done, sm.completed), inprog: cr(inprog), planned: cr(planned) };
  const run = (slots) => {
    const a = matchSlots(slots, done, {}), b = matchSlots(slots, inprog, a), c = matchSlots(slots, planned, b);
    return slots.map((r) => { const id = c[r.key]; return { ...r, id, status: !id ? 'open' : a[r.key] === id ? 'done' : b[r.key] === id ? 'inprog' : 'planned' }; });
  };
  const maj = majorSlots();
  return { credits, reqs: [...run(REQS), ...run(maj.slots)], untracked: maj.untracked, majorTitle: maj.title };
}
const STATUS = { done: ['Completed', '#13294b'], inprog: ['In progress this semester', '#2f6f99'], planned: ['In your Spring 2027 schedule', '#8bbcdc'], open: ['Still to go', '#e6e1d5'] };
function pie(parts, label) {
  const total = parts.reduce((n, p) => n + p.v, 0) || 1, R = 80;
  let ang = -Math.PI / 2;
  const slices = parts.filter((p) => p.v > 0).map((p) => {
    const frac = p.v / total;
    if (frac >= 0.9999) return `<circle cx="90" cy="90" r="${R}" fill="${p.color}" stroke="#fff" stroke-width="2"/>`;
    const a0 = ang, a1 = ang + frac * 2 * Math.PI; ang = a1;
    const pt = (x) => `${(90 + R * Math.cos(x)).toFixed(2)} ${(90 + R * Math.sin(x)).toFixed(2)}`;
    return `<path d="M90 90 L${pt(a0)} A${R} ${R} 0 ${frac > 0.5 ? 1 : 0} 1 ${pt(a1)} Z" fill="${p.color}" stroke="#fff" stroke-width="2"/>`;
  }).join('');
  return `<svg viewBox="0 0 180 180" width="240" height="240" role="img" aria-label="${esc(label)}">${slices}</svg>`;
}
function renderProgress() {
  const sm = studentOf(), p = progress();
  const n = (s, list = p.reqs) => list.filter((x) => x.status === s).length, total = p.reqs.length;
  const gen = p.reqs.filter((x) => !x.major), maj = p.reqs.filter((x) => x.major);
  const label = `Graduation requirements: ${n('done')} of ${total} completed, ${n('inprog')} in progress, ${n('planned')} in your Spring 2027 schedule, ${n('open')} still to go`;
  const groups = [...new Set(p.reqs.map((r) => r.group))];
  const cr = p.credits, haveCr = cr.done + cr.inprog + cr.planned;
  const seg = (k, v) => (v ? `<span style="flex:${v};background:${STATUS[k][1]}"></span>` : '');
  const detail = (x) => {
    if (x.id) return `${esc(x.id)} · ${esc(courseName(x.id))}`;
    if (x.major && x.item.options.length > 1) return `Choose from ${x.item.options.slice(0, 4).map(esc).join(', ')}${x.item.options.length > 4 ? ` and ${x.item.options.length - 4} more` : ''}`;
    if (x.major && x.item.options.length === 1 && !x.item.count) return 'Not taken yet';
    return 'No class yet';
  };
  const alt = (x) => (x.major && x.id && !x.item.count && x.item.options.length > 1 ? `<small class="alt">Also accepted: ${x.item.options.filter((o) => o !== x.id).map(esc).join(', ')}</small>` : '');
  return `<div class="progress"><div class="thead"><h1>Graduation progress</h1><span class="muted">${esc(sm.name)}${p.majorTitle ? ' · ' + esc(p.majorTitle) : ''}</span></div>
    <section class="hero" aria-labelledby="pc1"><div class="heropie">${pie(['done', 'inprog', 'planned', 'open'].map((k) => ({ v: n(k), color: STATUS[k][1] })), label)}</div>
      <div class="herotext"><h2 id="pc1" class="eyebrow">Graduation requirements</h2>
        <p class="big"><b>${n('done')}</b> of ${total} done</p>
        <p class="heroSub">${n('open') ? `${n('open')} still need a class.` : 'Every tracked requirement has a class.'}</p>
        <div class="chips"><span class="chip2">General education <b>${n('done', gen)} of ${gen.length}</b></span>${maj.length ? `<span class="chip2">Major <b>${n('done', maj)} of ${maj.length}</b></span>` : ''}</div>
        <ul class="legend">${['done', 'inprog', 'planned', 'open'].map((k) => `<li><span class="sw" style="background:${STATUS[k][1]}" aria-hidden="true"></span><span>${STATUS[k][0]}</span><b>${n(k)}</b></li>`).join('')}</ul>
        <div class="crbar" role="img" aria-label="Credits: ${cr.done} completed, ${cr.inprog} in progress, ${cr.planned} scheduled, ${cr.open} to go, out of ${REQUIRED_CREDITS}">${seg('done', cr.done)}${seg('inprog', cr.inprog)}${seg('planned', cr.planned)}${seg('open', Math.max(0, REQUIRED_CREDITS - haveCr))}</div>
        <p class="crtext">${haveCr} of ${REQUIRED_CREDITS} credits counting this semester and Spring 2027</p></div></section>
    ${groups.map((g) => { const rs = p.reqs.filter((r) => r.group === g), d = rs.filter((r) => r.status === 'done').length; return `<div class="ghead"><h2 class="sec">${esc(g)}</h2><span class="gcount">${d} of ${rs.length} done</span></div><ul class="caplist">${rs.map((x) => `<li class="cap ${x.status}"><span class="capn"><span class="pill ${x.status}">${STATUS[x.status][0]}</span><b>${esc(x.name)}</b><small>${detail(x)}</small>${alt(x)}</span>${x.status === 'open' ? `<button class="btn small" data-act="${x.major ? 'findmaj' : 'findfc'}" data-id="${x.key}">Find classes</button>` : ''}</li>`).join('')}</ul>`; }).join('')}
    <div class="ghead"><h2 class="sec">Not tracked yet</h2></div>
    <p class="muted">${[...NOT_TRACKED, ...p.untracked].map(esc).join(' · ')}</p>
    <p class="hint">The catalog doesn't tag classes for the general-education items listed here, and the major's page doesn't name specific courses for the rest, so they aren't in the chart. Major requirements come from the major's page in UNC's catalog. A class can count toward one general-education requirement and one major requirement, but not two of either. Confirm in Tar Heel Tracker.</p></div>`;
}

/* ---------- views ---------- */
function calendar(entries) {
  const used = new Set(entries.flatMap((e) => e.sec.m.days));
  const days = DAY_KEYS.filter((d) => 'MTWRF'.includes(d) || used.has(d));
  if (!days.includes(ui.day)) ui.day = days[0];
  const H = 52;
  let lo = 8, hi = 17;
  for (const e of entries) { lo = Math.min(lo, Math.floor(e.sec.m.start / 60)); hi = Math.max(hi, Math.ceil(e.sec.m.end / 60)); }
  const n = hi - lo, hours = Array.from({ length: n }, (_, i) => lo + i);
  const cols = days.map((d) => `<div class="col ${d === ui.day ? 'on' : ''}" style="height:${H * n}px" role="list" aria-label="${DAY_FULL[d]}">${entries.filter((e) => e.sec.m.days.includes(d)).map((e) => {
    const m = e.sec.m;
    return `<div class="blk" role="listitem" aria-label="${esc(e.id)}, ${DAY_FULL[d]} ${fmt(m.start)} to ${fmt(m.end)}" style="top:${((m.start - lo * 60) / 60) * H}px;height:${((m.end - m.start) / 60) * H - 2}px;background:${PALETTE[e.i % PALETTE.length]}"><b>${esc(e.id)}</b>${fmtShort(m.start)}–${fmtShort(m.end)}</div>`;
  }).join('')}</div>`).join('');
  const tabs = `<div class="days" role="tablist" aria-label="Day of the week">${days.map((d) => `<button role="tab" aria-selected="${d === ui.day}" data-act="day" data-id="${d}">${DAY_SHORT[d]}</button>`).join('')}</div>`;
  return `${tabs}<div class="cal" style="grid-template-columns:44px repeat(${days.length},1fr)" role="group" aria-label="Weekly schedule"><div></div>${days.map((d) => `<div class="dh">${DAY_SHORT[d]}</div>`).join('')}<div class="hrs" aria-hidden="true">${hours.map((h) => `<div>${((h + 11) % 12) + 1}${h < 12 ? 'a' : 'p'}</div>`).join('')}</div>${cols}</div>`;
}

function classRow(id, i, sec, problem) {
  const c = DATA.courses[id], open = ui.open === id, k = slug(id);
  const sub = problem ? '' : sec ? `Section ${sec.section} · ${meetText(sec)} · ${seatText(sec)}` : '';
  let body = '';
  if (open) {
    const pinned = st.pins[id] || '';
    const opts = c.secs.map((s) => `<option value="${s.classNo}" ${pinned === s.classNo ? 'selected' : ''}>${esc(s.section)} · ${esc(meetText(s))} · ${esc(seatText(s))}</option>`).join('');
    body = `<div class="cbody" id="cb-${k}">
      ${sec ? `<p><span class="muted">Class number</span> ${esc(sec.classNo)} · ${sec.hours ? sec.hours + ' credits · ' : ''}${esc(modeText(sec))}<br><span class="muted">Meets</span> ${esc(sec.dates)}</p>` : ''}
      ${focusOf(id).length ? `<p><span class="muted">Focus capacity</span> ${focusOf(id).map((g) => esc(FOCUS[g])).join(', ')}</p>` : ''}
      ${problem ? `<p>${esc(problem.msg)}</p>` : ''}
      <div class="actions"><label>Section <select data-change="pin" data-id="${esc(id)}" id="sp-${k}"><option value="">Automatic (best fit)</option>${opts}</select></label>
        <button class="btn small danger" data-act="remove" data-id="${esc(id)}">Remove</button></div></div>`;
  }
  return `<div class="crow ${open ? 'open' : ''}"><button class="chead" data-act="open" data-id="${esc(id)}" id="ch-${k}" aria-expanded="${open}" aria-controls="cb-${k}"><span class="dot" style="background:${PALETTE[i % PALETTE.length]}" aria-hidden="true"></span>
    <span><span class="cname"><b>${esc(id)}</b>${esc(c.name)}</span>${sub ? `<span class="csub">${esc(sub)}</span>` : ''}${problem && problem.kind !== 'none' ? `<span class="cissue">Not on the calendar: ${esc(problem.kind === 'conflict' ? 'time conflict' : 'filtered out')}</span>` : problem ? `<span class="csub">No set meeting time</span>` : ''}</span>
    <span></span></button>${body}</div>`;
}

function renderApp() {
  const p = st.prefs;
  const { picks, problems } = solve();
  const placed = st.picks.map((id, i) => ({ id, i, sec: picks[id] })).filter((e) => e.sec && e.sec.m);
  const credits = st.picks.reduce((n, id) => n + (picks[id]?.hours || 0), 0);
  const conflicts = Object.entries(problems).filter(([, x]) => x.kind === 'conflict' || x.kind === 'filters');
  const when = new Date(DATA.scrapedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  const toolbar = `<div class="toolbar"><label class="tb">Semester<select data-change="term" id="sem">${TERMS.map((t) => `<option value="${t.key}" selected>${t.label}</option>`).join('')}</select></label>
    <label class="tb">Earliest class<select data-change="pref" data-k="earliest" id="pf-earliest">${EARLIEST.map(([x, l]) => `<option value="${x}" ${p.earliest === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="tb check"><input type="checkbox" data-change="pref" data-k="noFri" id="pf-nofri" ${p.noFri ? 'checked' : ''}> No Fridays</label>
    <label class="tb check"><input type="checkbox" data-change="pref" data-k="full" id="pf-full" ${p.full ? 'checked' : ''}> Include full classes</label>
    ${st.picks.length ? `<span class="tb-end"><button class="btn small" data-act="clear">Clear all</button></span>` : ''}</div>`;

  const add = `<div class="addbox"><label for="q">Find a class</label>${filtersHtml()}<input type="search" placeholder="Code or name, like COMP 210 or statistics" value="${esc(ui.q)}" data-input="q" id="q" autocomplete="off"><div id="results" aria-live="polite">${resultsHtml()}</div></div>`;

  let right;
  if (!st.picks.length) right = `<div class="note"><h2>No classes yet</h2><p>Search for a class on the left. Every class shown is a real ${esc(TERMS[0].label)} section from UNC Class Search, so the times are the ones you would register for.</p></div>`;
  else if (!placed.length) right = `<div class="note"><h2>Nothing with a meeting time</h2><p>${conflicts.length ? 'The classes on your list cannot be placed with your current filters.' : 'The classes on your list have no set meeting time, so there is nothing to draw.'}</p></div>`;
  else right = `${conflicts.map(([id, x]) => `<div class="attn" role="alert">${esc(id)}: ${esc(x.msg)}</div>`).join('')}${calendar(placed)}`;

  return `<div class="tscreen">${toolbar}
    <div class="thead"><h1 id="term-h">${TERMS[0].label}</h1><span class="muted">${credits} credit${credits === 1 ? '' : 's'} · ${st.picks.length} class${st.picks.length === 1 ? '' : 'es'}</span></div>
    <div class="classes">${st.picks.map((id, i) => classRow(id, i, picks[id], problems[id])).join('')}${add}
      <p class="hint">Real sections from UNC Class Search, pulled ${esc(when)}. Seat counts change as students register, so check Connect Carolina before you enroll. Instructors and rooms are not included in this source.</p></div>
    <div class="pane">${right}</div></div>`;
}

const ICONS = {
  sched: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  prog: '<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12z"/><path d="M15 3.8A8.5 8.5 0 0 1 20.2 9H15z"/>',
};
const TABS = [['sched', 'Semester Scheduler'], ['prog', 'Graduation Progress']];
const icon = (k) => `<svg class="ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
function renderLanding() {
  const pick = (s) => `<button class="pick" data-act="start" data-id="${s.id}"><span class="av" aria-hidden="true">${esc(s.name.split(' ').map((x) => x[0]).join(''))}</span><span class="pk"><b>${esc(s.name)}</b><em>${esc(s.year)}</em><span>${esc(s.blurb)}</span></span></button>`;
  root.innerHTML = `<main id="main" tabindex="-1" class="land"><div class="land-l"><div class="brand">Regi<b>STAR</b></div><h1 class="sr">RegiSTAR, semester planner</h1><p>Build next semester's schedule from real UNC sections, and see how close you are to graduating.</p></div>
    <div class="land-r"><h2>Pick a sample student</h2>${Object.values(SAMPLES).map(pick).join('')}
      <p class="hint">Sample students stand in until Tar Heel Tracker import is ready. Their classes are real UNC courses.</p></div></main>`;
}
function render() {
  const prev = document.activeElement, id = root.contains(prev) && prev.id ? prev.id : null;
  const caret = prev && prev.id === 'q' ? prev.selectionStart : null;
  if (DATA && !st.student) { renderLanding(); return; }
  const tab = st.tab === 'prog' ? 'prog' : 'sched';
  const body = loadError
    ? `<div class="note err"><h2>Couldn't load the class data</h2><p>${esc(loadError)}. Run <code>node scrape/scrape.js "2027 Spring"</code> and reload.</p></div>`
    : !DATA ? '<p class="muted">Loading classes…</p>' : tab === 'prog' ? renderProgress() : renderApp();
  root.innerHTML = `<div id="app"><header class="top"><div class="brand">Regi<b>STAR</b></div><div class="who">${ui.saveError ? '<span class="saved bad">Not saved</span>' : ''}${st.student ? `<span class="name">${esc(studentOf().name)}</span><button class="btn small" data-act="switch">Switch student</button>` : ''}</div></header>
    <div class="shell"><nav class="sidenav" aria-label="Main"><div role="tablist" aria-orientation="vertical" aria-label="Sections">${TABS.map(([k, l]) => `<button role="tab" id="tab-${k}" aria-selected="${tab === k}" aria-controls="main" tabindex="${tab === k ? 0 : -1}" data-act="tab" data-id="${k}">${icon(k)}<span>${l}</span></button>`).join('')}</div></nav>
    <main class="page" id="main" role="tabpanel" aria-labelledby="tab-${tab}" tabindex="-1">${body}</main></div></div>`;
  if (id) { const el = document.getElementById(id); if (el) { el.focus(); if (caret !== null && el.setSelectionRange) el.setSelectionRange(caret, caret); } }
}

/* ---------- toast ---------- */
let toastTimer = 0;
function toast(msg, label, fn) {
  toastEl.innerHTML = `<span>${esc(msg)}</span>${label ? `<button type="button">${esc(label)}</button>` : ''}`;
  toastEl.classList.add('on');
  if (label) toastEl.querySelector('button').onclick = () => { fn(); toastEl.classList.remove('on'); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 10000);
}

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || !DATA) return;
  const id = el.dataset.id;
  switch (el.dataset.act) {
    case 'open': ui.open = ui.open === id ? null : id; render(); break;
    case 'day': ui.day = id; render(); break;
    case 'tab': st.tab = id; save(); render(); window.scrollTo(0, 0); break;
    case 'start': { const sm = SAMPLES[id]; st = { ...blank(), student: id, picks: [...sm.picks], pins: {} }; save(); render(); break; }
    case 'switch': {
      const before = JSON.stringify(st);
      st = blank(); save(); render();
      toast('Back to the student list.', 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    case 'findfc': st.tab = 'sched'; ui.only = null; ui.fc = id; ui.subj = ''; ui.q = ''; save(); render(); document.getElementById('f-fc')?.scrollIntoView({ block: 'center' }); break;
    case 'clearfilters': ui.subj = ''; ui.fc = ''; ui.only = null; render(); break;
    case 'findmaj': {
      const slot = progress().reqs.find((x) => x.key === id); if (!slot) break;
      ui.only = { name: slot.name, ids: DATA.list.filter((c) => slotFits(slot, c.id)).map((c) => c.id) };
      st.tab = 'sched'; ui.fc = ''; ui.subj = ''; ui.q = ''; save(); render(); document.getElementById('f-fc')?.scrollIntoView({ block: 'center' }); break;
    }
    case 'add':
      if (!st.picks.includes(id)) st.picks.push(id);
      ui.q = ''; ui.open = null; save(); render(); document.getElementById('q')?.focus(); break;
    case 'remove': {
      const before = JSON.stringify(st);
      st.picks = st.picks.filter((x) => x !== id); delete st.pins[id]; ui.open = null; save(); render();
      toast(`Removed ${id}.`, 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    case 'clear': {
      const before = JSON.stringify(st);
      st.picks = []; st.pins = {}; ui.open = null; save(); render();
      toast('Cleared your classes.', 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    default:
  }
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]'); if (!el || !DATA) return;
  if (el.dataset.change === 'pin') { if (el.value) st.pins[el.dataset.id] = el.value; else delete st.pins[el.dataset.id]; }
  else if (el.dataset.change === 'pref') st.prefs[el.dataset.k] = el.type === 'checkbox' ? el.checked : Number(el.value);
  else return;
  save(); render();
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'q') return;
  ui.q = e.target.value;
  document.getElementById('results').innerHTML = resultsHtml();
});
// Filters re-render so the "Clear filters" button appears; focus returns to the same select by id.
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.input; if (k !== 'subj' && k !== 'fc') return;
  ui[k] = e.target.value; render();
});
document.addEventListener('keydown', (e) => {
  if (e.target.getAttribute?.('role') === 'tab' && e.target.closest('.sidenav') && ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
    e.preventDefault();
    const keys = TABS.map((x) => x[0]), i = keys.indexOf(st.tab);
    st.tab = e.key === 'Home' ? keys[0] : e.key === 'End' ? keys[keys.length - 1] : keys[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length];
    save(); render(); document.getElementById('tab-' + st.tab)?.focus(); return;
  }
  if (e.key === 'Enter' && e.target.id === 'q') { const first = document.querySelector('#results .res'); if (first) { e.preventDefault(); first.click(); } }
});

render();
load().then(render);
