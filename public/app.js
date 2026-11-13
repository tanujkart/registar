import { termLabel, termOrder, termsBetween, parseReq, missingPrereqs, pattern, offerProblem } from './planner.js';
// RegiSTAR: Semester Scheduler + 4-year planner. Uses real sections scraped from UNC Class Search (see scrape/scrape.js).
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
// "picks" is the pool of Spring 2027 classes they are considering, and "must" are the ones they will not give up.
const SAMPLES = {
  maya: {
    id: 'maya', name: 'Maya Chen', year: 'Sophomore', major: 'computer-science-major-bs',
    blurb: 'Sophomore heading into spring with computer science and statistics classes. A good one to see how a mostly finished gen-ed plan looks.',
    completed: [
      { id: 'ENGL 105', credits: 3 }, { id: 'MATH 231', credits: 4 }, { id: 'COMP 110', credits: 3 }, { id: 'MATH 232', credits: 4 },
      { id: 'PSYC 101', credits: 3 }, { id: 'PHIL 101', credits: 3 }, { id: 'ECON 101', credits: 4 }, { id: 'COMP 210', credits: 3 },
      { id: 'MATH 233', credits: 4 }, { id: 'STOR 155', credits: 3 }, { id: 'ARTH 151', credits: 3 },
      { id: 'IDST 101', credits: 1 }, { id: 'IDST 111L', credits: 1 }, { id: 'COMP 211', credits: 3 },
    ],
    inProgress: ['COMP 283', 'COMP 301', 'MATH 347', 'STOR 435', 'HIST 128'],
    picks: ['COMP 311', 'COMP 455', 'COMP 380', 'COMP 550', 'STOR 455', 'STOR 565', 'ECON 410', 'MUSC 121', 'PHYS 118', 'POLI 150', 'COMM 140'],
    must: ['COMP 311', 'COMP 455'],
    start: 2025, grad: '2029S',
    plan: {
      '2027S': ['COMP 311', 'COMP 455', 'STOR 455', 'ECON 410', 'MUSC 121'],
      '2027F': ['COMP 550', 'COMP 426', 'COMP 520', 'PHYS 118', 'POLI 150'],
      '2028S': ['COMP 530', 'COMP 423', 'COMP 560', 'ANTH 101', 'LFIT 102'],
      '2029S': ['COMP 523', 'COMP 431', 'DATA 120', 'ARTS 103', 'COMM 140'],
    },
    abroad: { '2028F': 15 },
  },
  jordan: {
    id: 'jordan', name: 'Jordan Reyes', year: 'First-year', major: 'biology-major-bs',
    blurb: 'First-year with AP and transfer credit, mostly intro science. A good one to see how many focus capacities are still open.',
    completed: [{ id: 'BIOL 101', credits: 4 }, { id: 'PSYC 101', credits: 3 }, { id: 'ENGL 105', credits: 3 }],
    inProgress: ['CHEM 101', 'MATH 231', 'PSYC 210', 'HIST 128'],
    picks: ['CHEM 102', 'MATH 232', 'SOCI 101', 'DRAM 120', 'BIOL 103', 'PSYC 245', 'LING 101', 'ANTH 102', 'COMM 140', 'POLI 150', 'SPAN 101'],
    must: ['CHEM 102', 'MATH 232'],
    start: 2026, grad: '2030S',
    plan: {
      '2027S': ['CHEM 102', 'MATH 232', 'BIOL 103', 'SOCI 101', 'DRAM 120'],
      '2027F': ['BIOL 104', 'CHEM 261', 'PHYS 118', 'ANTH 101', 'LFIT 102'],
      '2028S': ['BIOL 260', 'BIOL 220', 'CHEM 262', 'STOR 120', 'POLI 150'],
      '2028F': ['BIOL 240', 'BIOL 250', 'BIOL 422', 'COMM 140', 'ARTS 103'],
      '2029S': ['BIOL 440', 'BIOL 449', 'BIOL 430', 'DATA 120', 'AAAD 101'],
      '2030S': ['BIOL 434', 'BIOL 445', 'BIOL 443', 'ANTH 147'],
    },
    abroad: { '2029F': 15 },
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
let MINORS = null;     // minors.json: { slug: { title, ok, items } }; only minors with ok:true are used for "classes away"
let DESC = null;       // descriptions.json: { courseId: catalog description }
let CAT = null;        // catalog.json: { courses: { id: { g: [gen-ed codes], req } } }
let DATA = null;       // { term, scrapedAt, courses: {id: {id,name,secs:[...]}}, list: [course] }
let loadError = '';
let FALL = new Set(), SPRING = new Set(), EXACT = {}, OFFER_IDS = [];   // course ids with a section in Fall 2026 / Spring 2027
const NAMES = {}, FALL_HOURS = {};

function parseMeeting(sched) {
  const m = /^([A-Z]+) (\d\d):(\d\d) ([AP])M-(\d\d):(\d\d) ([AP])M$/.exec(sched || '');
  if (!m) return null;
  const mins = (h, mm, ap) => ((Number(h) % 12) + (ap === 'P' ? 12 : 0)) * 60 + Number(mm);
  const days = (m[1].match(/TH|SU|M|T|W|F|S/g) || []).map((d) => (d === 'TH' ? 'R' : d === 'SU' ? 'U' : d));
  return { days, start: mins(m[2], m[3], m[4]), end: mins(m[5], m[6], m[7]) };
}
// SAMPLE DATA: UNC's Class Search publishes no instructors, so names and ratings are invented (stable per class number).
// Replace sampleInst() with real instructor + Rate My Professors data if a source becomes available.
const SURNAMES = ['Aldridge', 'Brennan', 'Castellan', 'Delacroix', 'Eastwood', 'Fairbanks', 'Galloway', 'Hartwell', 'Ironside', 'Jessup', 'Kingsley', 'Lockhart', 'Marlowe', 'Northcott', 'Ostrander', 'Pemberton', 'Quill', 'Ravenscroft', 'Sutherland', 'Thackeray', 'Underhill', 'Vance', 'Whitlock', 'Yarrow'];
const INITIALS = 'ABCDEFGHJKLMNPRSTW';
function sampleInst(classNo) {
  let h = 2166136261;
  for (const ch of String(classNo)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = (n) => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; return h % n; };
  return { name: `${INITIALS[r(INITIALS.length)]}. ${SURNAMES[r(SURNAMES.length)]}`, rating: (24 + r(27)) / 10, n: 5 + r(116) };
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
      c.secs.push({ course: s.id, section: s.section, classNo: s.classNo, hours: parseFloat(s.hours) || 0, mode: s.mode, seats: s.seats, schedule: s.schedule, dates: s.dates, m: parseMeeting(s.schedule), inst: sampleInst(s.classNo) });
    }
    const list = Object.values(courses);
    for (const c of list) c.key = c.id.replace(/\s/g, '').toLowerCase();
    DATA = { term: j.term, scrapedAt: j.scrapedAt, courses, list, subjects: [...new Set(list.map((c) => c.id.split(' ')[0]))].sort() };
    try { const cr = await fetch('data/catalog.json'); if (cr.ok) CAT = (await cr.json()).courses; } catch { /* focus filter stays off */ }
    try { const mr = await fetch('data/majors.json'); if (mr.ok) MAJORS = (await mr.json()).majors; } catch { /* major requirements stay off */ }
    try { const nr = await fetch('data/minors.json'); if (nr.ok) MINORS = (await nr.json()).minors; } catch { /* minor progress stays off */ }
    try { const dr = await fetch('data/descriptions.json'); if (dr.ok) DESC = (await dr.json()).descriptions; } catch { /* search falls back to code and name only */ }
    st.picks = st.picks.filter((id) => courses[id]); st.must = st.must.filter((id) => courses[id]); // only classes with Spring sections
    try { const fr = await fetch('data/sections-2026F.json'); if (fr.ok) { const fj = await fr.json(); FALL = new Set(fj.sections.map((x) => x.id)); for (const x of fj.sections) if (!NAMES[x.id]) NAMES[x.id] = x.name; for (const x of fj.sections) if (!FALL_HOURS[x.id] && parseFloat(x.hours)) FALL_HOURS[x.id] = parseFloat(x.hours); } } catch { /* offering pattern falls back to Spring only */ }
    SPRING = new Set(list.map((c) => c.id)); EXACT = { '2027S': SPRING, ...(FALL.size ? { '2026F': FALL } : {}) };
    OFFER_IDS = [...new Set([...FALL, ...SPRING])];
    if (CAT) for (const c of list) if (CAT[c.id]?.n) c.name = CAT[c.id].n; // full catalog titles beat Class Search abbreviations
  } catch (e) { loadError = String(e.message || e); }
}

/* ---------- state ---------- */
const blank = () => ({ student: null, tab: 'sched', plan: { terms: {}, abroad: {} }, picks: [], must: [], pins: {}, prefs: { earliest: 480, noFri: false, full: true, credMin: 12, credMax: 18, minRating: 0, sort: 'gaps' } });
let st = (() => {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.picks)) return { ...blank(), ...s, plan: { terms: {}, abroad: {}, ...s.plan }, prefs: { ...blank().prefs, ...s.prefs } }; } catch { /* fall through */ }
  return blank();
})();
const ui = { tt: '', add: null, pq: '', preq: '', pall: false, sel: '', alt: 0, with: [], limit: 40, open: null, only: null, noteUndo: null, q: '', subj: '', fc: '', day: 'M', saveError: false };
function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); ui.saveError = false; } catch { ui.saveError = true; } }

/* ---------- scheduling ---------- */
const fmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const fmtShort = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}${mm ? ':' + String(mm).padStart(2, '0') : ''}`; };
const overlap = (a, b) => a.days.some((d) => b.days.includes(d)) && a.start < b.end && b.start < a.end;
const meetText = (s) => (s.m ? `${s.m.days.map((d) => DAY_SHORT[d]).join(' ')} ${fmt(s.m.start)}–${fmt(s.m.end)}` : s.schedule === 'None' ? 'No set meeting time' : s.schedule);
const seatText = (s) => (s.seats >= 999 ? 'Open' : s.seats <= 0 ? 'Full' : `${s.seats} seat${s.seats === 1 ? '' : 's'} open`);
const modeText = (s) => s.mode.replace(/^In-Person \(On Campus\)$/, 'In person').replace(/\(|\)/g, '');

// Every set of K classes from the pool (all must-haves included) that has a conflict-free choice of sections.
const MAX_COMBOS = 4000, MAX_ALTS = 12;
function poolInfo() {
  const p = st.prefs, pool = [], out = {};
  for (const id of st.picks) {
    const c = DATA.courses[id]; if (!c) continue;
    const pinned = st.pins[id] && c.secs.find((s) => s.classNo === st.pins[id]);
    let opts;
    if (pinned) opts = [pinned];
    else {
      const timed = c.secs.filter((s) => s.m);
      if (!timed.length) opts = [c.secs[0]];
      else {
        opts = timed.filter((s) => s.m.start >= p.earliest && !(p.noFri && s.m.days.includes('F')) && (p.full || s.seats > 0) && s.inst.rating >= (p.minRating || 0));
        if (!opts.length) { out[id] = 'filters'; continue; }
        opts.sort((a, b) => (b.seats > 0) - (a.seats > 0) || a.section.localeCompare(b.section));
      }
    }
    pool.push({ id, must: st.must.includes(id), opts });
  }
  return { pool, excluded: out };
}
function assignments(list, limit) {
  const out = [], cur = []; let nodes = 0;
  (function go(i) {
    if (out.length >= limit || nodes++ > 20000) return;
    if (i === list.length) { out.push(cur.slice()); return; }
    for (const s of list[i].opts) {
      if (s.m && cur.some((x) => x.m && overlap(x.m, s.m))) continue;
      cur.push(s); go(i + 1); cur.pop();
    }
  })(0);
  return out;
}
// Lower is better: least free time between classes on the same day, then avoid full sections. Days on campus are not scored.
function scoreOf(a) {
  const byDay = {}; let full = 0;
  for (const s of a) { if (s.seats <= 0) full++; if (s.m) for (const d of s.m.days) (byDay[d] ||= []).push(s.m); }
  let gap = 0;
  for (const d in byDay) { const l = byDay[d].sort((x, y) => x.start - y.start); for (let i = 1; i < l.length; i++) gap += Math.max(0, l[i].start - l[i - 1].end); }
  const base = gap + full * 600;
  if (st.prefs.sort !== 'rating') return base;
  return (5 - a.reduce((t, x) => t + x.inst.rating, 0) / a.length) * 20000 + base;
}
function generate() {
  const { pool, excluded } = poolInfo();
  const lo = st.prefs.credMin, hi = st.prefs.credMax;
  const cr = (c) => Math.min(...c.opts.map((x) => x.hours)), crMax = (c) => Math.max(...c.opts.map((x) => x.hours));
  const res = { sortRating: st.prefs.sort === 'rating', pool, excluded, lo, hi, combos: [], capped: false, mustCredits: pool.filter((c) => c.must).reduce((t, c) => t + cr(c), 0), poolCredits: pool.reduce((t, c) => t + crMax(c), 0) };
  if (!pool.length || res.mustCredits > hi || res.poolCredits < lo) return res;
  const walk = (i, chosen, min, maxLeft) => {
    if (res.combos.length >= MAX_COMBOS) { res.capped = true; return; }
    if (min > hi || min + maxLeft < lo) return;
    if (i === pool.length) {
      if (!chosen.length) return;
      const alts = assignments(chosen, 60).filter((a) => { const t = a.reduce((n, x) => n + x.hours, 0); return t >= lo && t <= hi; }).map((a) => ({ a, s: scoreOf(a) })).sort((x, y) => x.s - y.s);
      if (!alts.length) return;
      res.combos.push({ ids: chosen.map((c) => c.id), key: chosen.map((c) => c.id).join('|'), alts: alts.slice(0, MAX_ALTS).map((x) => x.a), nAlts: alts.length, score: alts[0].s });
      return;
    }
    const c = pool[i], left = maxLeft - crMax(c), next = [...chosen, c];
    if (assignments(next, 1).length) walk(i + 1, next, min + cr(c), left);
    if (!c.must) walk(i + 1, chosen, min, left);
  };
  walk(0, [], 0, res.poolCredits);
  res.combos.sort((x, y) => x.score - y.score || x.key.localeCompare(y.key));
  res.counts = {};
  for (const c of res.combos) for (const id of c.ids) res.counts[id] = (res.counts[id] || 0) + 1;
  return res;
}

/* ---------- search ---------- */
const focusOf = (id) => (CAT?.[id]?.g || []).filter((g) => FOCUS[g]);
const codesOf = (id) => (id.startsWith('ABROAD ') ? ['HI-ABROAD'] : CAT?.[id]?.g || []);
const meets = (id, key) => { const r = REQS.find((x) => x.key === key); return !!r && codesOf(id).some((g) => r.codes.includes(g)); };
const filtersOn = () => !!(ui.subj || ui.fc || ui.only);
// Whole-word match: "cats" matches "cats" but not "indicates" or "scatsong"; letters and digits on either side mean it isn't a word boundary.
const wordSrc = (w) => `(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`;
const wordRe = (w) => new RegExp(wordSrc(w), 'iu');
// A short stretch of the description around the first match, with the matched words wrapped in <mark>.
function snippet(text, words) {
  let at = -1;
  for (const w of words) { const m = wordRe(w).exec(text); if (m && (at < 0 || m.index < at)) at = m.index; }
  if (at < 0) return '';
  let a = Math.max(0, at - 55), b = Math.min(text.length, at + 115);
  if (a > 0) { const sp = text.indexOf(' ', a); if (sp >= 0 && sp < at) a = sp + 1; }
  if (b < text.length) { const sp = text.lastIndexOf(' ', b); if (sp > at) b = sp; }
  const piece = text.slice(a, b), re = new RegExp(words.map(wordSrc).join('|'), 'giu');
  let out = '', last = 0;
  for (const m of piece.matchAll(re)) { out += esc(piece.slice(last, m.index)) + `<mark>${esc(m[0])}</mark>`; last = m.index + m[0].length; }
  return `${a > 0 ? '…' : ''}${out}${esc(piece.slice(last))}${b < text.length ? '…' : ''}`;
}
function search(q) {
  const raw = q.trim().toLowerCase();
  if (!raw && !filtersOn()) return { hits: [], total: 0 };
  const key = raw.replace(/\s/g, ''), words = raw.split(/\s+/);
  const descRes = DESC && raw.length >= 3 ? words.map(wordRe) : null;   // descriptions are searched by whole word only
  const sm = st.student && SAMPLES[st.student];
  const chosen = new Set([...st.picks, ...(sm ? [...sm.completed.map((c) => c.id), ...sm.inProgress] : [])]), out = [];
  for (const c of DATA.list) {
    if (chosen.has(c.id)) continue;
    if (ui.subj && c.id.split(' ')[0] !== ui.subj) continue;
    if (ui.fc && !meets(c.id, ui.fc)) continue;
    if (ui.only && !ui.only.ids.includes(c.id)) continue;
    let score = 1, via = null;
    if (raw) {
      const name = c.name.toLowerCase();
      score = 0;
      if (c.key === key) score = 5; else if (c.key.startsWith(key)) score = 4; else if (c.key.includes(key)) score = 2;
      else {
        const inName = words.map((w) => name.includes(w));
        if (inName.every(Boolean)) score = name.startsWith(raw) ? 3 : 1;
        else if (descRes && DESC[c.id]) {
          // Every word has to turn up somewhere: in the title, or as a whole word in the description. Title matches rank above description-only ones.
          const d = DESC[c.id];
          if (words.every((w, i) => inName[i] || descRes[i].test(d))) { score = 0.5; via = words.filter((w, i) => !inName[i]); }
        }
      }
    }
    if (score) out.push([score, c, via]);
  }
  out.sort((a, b) => b[0] - a[0] || a[1].id.localeCompare(b[1].id, undefined, { numeric: true }));
  const limit = raw ? 8 : 20;
  return { hits: out.slice(0, limit).map((x) => ({ c: x[1], via: x[2] })), total: out.length };
}
function resultsHtml() {
  const q = ui.q.trim();
  if (!q && !filtersOn()) return '';
  const { hits, total } = search(q);
  if (!total) return `<p class="addmsg">${q ? `No class matches "${esc(q)}"${filtersOn() ? ' with these filters' : ''}. Try a course code like COMP 210, or a whole word from the title or description.` : 'No classes with these filters are offered this semester.'}</p>`;
  const rows = hits.map(({ c, via }) => {
    const timed = c.secs.filter((s) => s.m).length, cr = [...new Set(c.secs.map((s) => s.hours))].filter(Boolean);
    const fcs = focusOf(c.id).map((g) => `<span class="tag">${esc(FOCUS[g])}</span>`).join('');
    return `<button class="res" data-act="add" data-id="${esc(c.id)}"><span><b>${esc(c.id)}</b> ${esc(c.name)}${fcs ? `<br>${fcs}` : ''}${via ? `<br><span class="snip"><span class="snipl">In description:</span> ${snippet(DESC[c.id], via)}</span>` : ''}</span><small>${cr.length ? cr.join('–') + ' cr · ' : ''}${c.secs.length} section${c.secs.length === 1 ? '' : 's'}${timed ? '' : ', no meeting time'}</small></button>`;
  }).join('');
  return rows + (total > hits.length ? `<p class="addmsg">${hits.length} of ${total} shown. Keep typing or add a filter to narrow.</p>` : '');
}
function filtersHtml() {
  return `<div class="filters"><label class="tb">Subject<select data-input="subj" id="f-subj"><option value="">All subjects</option>${DATA.subjects.map((x) => `<option value="${esc(x)}" ${ui.subj === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <label class="tb">Requirement<select data-input="fc" id="f-fc" ${CAT ? '' : 'disabled'}><option value="">${CAT ? 'Any' : 'Not loaded'}</option>${[...new Set(REQS.map((r) => r.group))].map((g) => `<optgroup label="${esc(g)}">${REQS.filter((r) => r.group === g).map((r) => `<option value="${r.key}" ${ui.fc === r.key ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    ${ui.only ? `<p class="onlynote">Showing classes for <b>${esc(ui.only.name)}</b></p>` : ''}${filtersOn() ? '<button class="btn small" data-act="clearfilters">Clear filters</button>' : ''}</div>`;
}

/* ---------- graduation progress ---------- */
const isAbroad = (id) => id.startsWith('ABROAD ');
const courseName = (id) => (isAbroad(id) ? 'Study abroad semester' : DATA.courses[id]?.name || CAT?.[id]?.n || NAMES[id] || id);
function courseCredits(id) {
  if (isAbroad(id)) return st.plan.abroad[id.slice(7)] || 0;
  if (!DATA.courses[id] && FALL_HOURS[id] && !CAT?.[id]?.c) return FALL_HOURS[id];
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
// One slot per class a program asks for; "choose 3" becomes 3 slots. Items with no named courses or number rule can't be checked and are returned as untracked.
function buildSlots(mj, prefix, major) {
  const slots = [], untracked = [];
  mj.items.forEach((it, i) => {
    if (!it.options.length && !it.pattern) { untracked.push(it.name.replace(/:$/, '')); return; }
    const n = it.count || 1;
    for (let k = 1; k <= n; k++) {
      const base = it.pattern && it.pattern.min >= 100 ? `${it.pattern.subject} course numbered ${it.pattern.min} or higher` : it.pattern ? `${it.pattern.subject} course` : it.name.replace(/:$/, '');
      slots.push({ key: `${prefix}${i}-${k}`, group: `${mj.title} · ${it.section || 'Requirements'}`, name: n > 1 ? `${base} (${k} of ${n})` : base, item: it, major });
    }
  });
  return { slots, untracked };
}
function majorSlots() {
  const mj = MAJORS?.[studentOf().major];
  if (!mj) return { slots: [], untracked: [], title: '' };
  return { ...buildSlots(mj, 'maj', true), title: mj.title };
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
function courseLists() {
  const sm = studentOf();
  const done = sm.completed.map((c) => c.id), inprog = sm.inProgress, planned = [...termsBetween('2026F', sm.grad).flatMap((k) => [...(st.plan.terms[k] || []), ...(Object.hasOwn(st.plan.abroad, k) ? ['ABROAD ' + k] : [])])].filter((id) => !done.includes(id) && !inprog.includes(id));
  return { done, inprog, planned };
}
// How far the student is from each minor, from completed + in-progress + 4-year-plan classes. Only minors whose requirements we can count reliably (ok in minors.json).
// Minors in the same field as the major are skipped (UNC doesn't allow a minor in your own major's discipline).
function minorsProgress() {
  if (!MINORS) return [];
  const { done, inprog, planned } = courseLists(), majBase = studentOf().major.replace(/-major.*$/, '');
  const out = [];
  for (const [slug, mn] of Object.entries(MINORS)) {
    if (!mn.ok || slug.replace(/-minor$/, '') === majBase) continue;
    const { slots } = buildSlots(mn, `min-${slug}-`, false);
    if (!slots.length) continue;
    const a = matchSlots(slots, done, {}), b = matchSlots(slots, inprog, a), c = matchSlots(slots, planned, b);
    const rows = slots.map((r) => { const id = c[r.key]; return { ...r, id, status: !id ? 'open' : a[r.key] === id ? 'done' : b[r.key] === id ? 'inprog' : 'planned' }; });
    const counted = rows.filter((r) => r.status === 'done' || r.status === 'inprog').length, inPlan = rows.filter((r) => r.status === 'planned').length;
    out.push({ slug, title: mn.title.replace(/ Minor$/, ''), source: mn.source, rows, total: rows.length, counted, inPlan, away: rows.length - counted });
  }
  return out.sort((x, y) => x.away - y.away || y.counted - x.counted || x.title.localeCompare(y.title));
}
function progress() {
  const sm = studentOf(), { done, inprog, planned } = courseLists();
  const cr = (ids, list) => ids.reduce((n, id) => n + (list?.find?.((c) => c.id === id)?.credits ?? courseCredits(id)), 0);
  const credits = { done: cr(done, sm.completed), inprog: cr(inprog), planned: cr(planned) };
  const run = (slots) => {
    const a = matchSlots(slots, done, {}), b = matchSlots(slots, inprog, a), c = matchSlots(slots, planned, b);
    return slots.map((r) => { const id = c[r.key]; return { ...r, id, status: !id ? 'open' : a[r.key] === id ? 'done' : b[r.key] === id ? 'inprog' : 'planned' }; });
  };
  const maj = majorSlots();
  return { credits, reqs: [...run(REQS), ...run(maj.slots)], untracked: maj.untracked, majorTitle: maj.title };
}
const STATUS = { done: ['Completed', '#13294b'], inprog: ['In progress this semester', '#2f6f99'], planned: ['In your 4-year plan', '#8bbcdc'], open: ['Still to go', '#e6e1d5'] };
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
const classes = (n) => `${n} class${n === 1 ? '' : 'es'}`;
function minorsHtml() {
  const all = minorsProgress(); if (!all.length) return '';
  const hint = (x) => (x.item.options.length > 1 && !x.item.pattern ? `Choose from ${x.item.options.slice(0, 4).map(esc).join(', ')}${x.item.options.length > 4 ? ` and ${x.item.options.length - 4} more` : ''}` : x.item.pattern ? 'Any matching class' : 'Not taken yet');
  const card = (m) => {
    const mine = m.rows.filter((r) => r.status === 'done' || r.status === 'inprog'), need = m.rows.filter((r) => r.status === 'planned' || r.status === 'open');
    const headline = m.away ? `${classes(m.away)} away` : 'Requirements covered';
    const sub = m.away && m.inPlan === m.away ? `Your 4-year plan covers the rest (${m.inPlan} of ${m.away}).` : m.inPlan ? `${m.inPlan} of those ${m.away} ${m.inPlan === 1 ? 'is' : 'are'} already in your 4-year plan.` : '';
    const label = `${m.title} minor: ${m.counted} of ${m.total} classes taken or in progress, ${m.inPlan} in your plan, ${m.total - m.counted - m.inPlan} still to go`;
    return `<li class="minor"><div class="mhead"><h3>${esc(m.title)}</h3><span class="maway ${m.away ? '' : 'zero'}">${headline}</span></div>
      <div class="mbar" role="img" aria-label="${esc(label)}">${['done', 'inprog', 'planned', 'open'].flatMap((k) => m.rows.filter((r) => r.status === k)).map((r) => `<span style="background:${STATUS[r.status][1]}"></span>`).join('')}</div>
      <p class="msub"><b>${m.counted} of ${m.total}</b> classes done or in progress${mine.length ? `: ${mine.map((r) => esc(r.id)).join(', ')}` : ''}.${sub ? ' ' + sub : ''}</p>
      ${need.length ? `<ul class="mneed">${need.map((r) => `<li><span class="pill ${r.status}">${r.status === 'planned' ? 'In your plan' : 'Still to go'}</span> <span>${r.id ? `<b>${esc(r.id)}</b> ${esc(courseName(r.id))}` : `<b>${esc(r.name)}</b><br><small>${hint(r)}</small>`}</span></li>`).join('')}</ul>` : ''}
      <div class="mfoot">${need.some((r) => r.status === 'open') ? `<button class="btn small" data-act="findmin" data-id="${m.slug}">Find classes for this minor</button>` : ''}<a href="${esc(m.source)}" target="_blank" rel="noopener">Official requirements<span class="sr"> for the ${esc(m.title)} minor (opens in a new tab)</span></a></div></li>`;
  };
  const started = all.filter((m) => m.counted > 0), rest = all.filter((m) => !m.counted), SHOW = 6;
  return `<section aria-labelledby="min-h"><div class="ghead"><h2 class="sec" id="min-h">Minors you're close to</h2><span class="gcount">${started.length ? `${started.length} started` : 'none started yet'}</span></div>
    <p class="muted mintro">A minor is usually 5 classes. This counts classes you've finished, are taking now, and have in your 4-year plan toward each minor, so you can see which ones are within reach.</p>
    ${started.length ? `<ul class="minorlist">${started.slice(0, SHOW).map(card).join('')}</ul>` : '<p class="muted">None of your classes count toward a minor yet.</p>'}
    ${started.length > SHOW ? `<details class="mmore"><summary>${started.length - SHOW} more minor${started.length - SHOW === 1 ? '' : 's'} you've started</summary><ul class="minorlist">${started.slice(SHOW).map(card).join('')}</ul></details>` : ''}
    ${rest.length ? `<details class="mmore"><summary>${rest.length} minors with no classes counted yet</summary><ul class="mplain">${rest.map((m) => `<li><b>${esc(m.title)}</b> <span>${classes(m.away)} away</span></li>`).join('')}</ul></details>` : ''}
    <p class="hint">Only minors whose requirements the UNC catalog spells out as named courses or number ranges are counted here (${all.length}${MINORS ? ` of ${Object.keys(MINORS).length}` : ''} minors); the rest list electives in words that can't be checked automatically. Minors in the same field as your major are left out. Some minors limit how many classes can also count toward your major, so confirm with the minor's advisor.</p></section>`;
}
function renderProgress() {
  const sm = studentOf(), p = progress();
  const n = (s, list = p.reqs) => list.filter((x) => x.status === s).length, total = p.reqs.length;
  const gen = p.reqs.filter((x) => !x.major), maj = p.reqs.filter((x) => x.major);
  const label = `Graduation requirements: ${n('done')} of ${total} completed, ${n('inprog')} in progress, ${n('planned')} in your plan, ${n('open')} still to go`;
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
  const tt = `<section class="ttbar" aria-labelledby="tt-h"><div class="ttcopy"><h2 id="tt-h">Update from your Tar Heel Tracker</h2><p>Your Tar Heel Tracker lists the graduation requirements you've met and the credits you've completed. Upload a fresh copy before registration opens so this page matches it.</p>${ui.tt ? `<p class="ttmsg" role="status"><b>${esc(ui.tt)}</b> is selected on this device. Reading Tar Heel Tracker files isn't built yet, so nothing was uploaded and your requirements haven't changed.</p>` : ''}</div>
    <div class="ttact"><input type="file" id="tt-file" class="filein" accept=".pdf,.html,.htm,.txt"><label for="tt-file" class="btn primary">${ui.tt ? 'Choose a different file' : 'Upload Tar Heel Tracker'}</label></div></section>`;
  return `<div class="progress"><div class="thead"><h1>Graduation progress</h1><span class="muted">${esc(sm.name)}${p.majorTitle ? ' · ' + esc(p.majorTitle) : ''}</span></div>
    ${tt}
    <section class="hero" aria-labelledby="pc1"><div class="heropie">${pie(['done', 'inprog', 'planned', 'open'].map((k) => ({ v: n(k), color: STATUS[k][1] })), label)}</div>
      <div class="herotext"><h2 id="pc1" class="eyebrow">Graduation requirements</h2>
        <p class="big"><b>${n('done')}</b> of ${total} done</p>
        <p class="heroSub">${n('open') ? `${n('open')} still need a class.` : 'Every tracked requirement has a class.'}</p>
        <div class="chips"><span class="chip2">General education <b>${n('done', gen)} of ${gen.length}</b></span>${maj.length ? `<span class="chip2">Major <b>${n('done', maj)} of ${maj.length}</b></span>` : ''}</div>
        <ul class="legend">${['done', 'inprog', 'planned', 'open'].map((k) => `<li><span class="sw" style="background:${STATUS[k][1]}" aria-hidden="true"></span><span>${STATUS[k][0]}</span><b>${n(k)}</b></li>`).join('')}</ul>
        <div class="crbar" role="img" aria-label="Credits: ${cr.done} completed, ${cr.inprog} in progress, ${cr.planned} planned, ${cr.open} to go, out of ${REQUIRED_CREDITS}">${seg('done', cr.done)}${seg('inprog', cr.inprog)}${seg('planned', cr.planned)}${seg('open', Math.max(0, REQUIRED_CREDITS - haveCr))}</div>
        <p class="crtext">${haveCr} of ${REQUIRED_CREDITS} credits counting this semester and your plan</p></div></section>
    ${groups.map((g) => { const rs = p.reqs.filter((r) => r.group === g), d = rs.filter((r) => r.status === 'done').length; return `<div class="ghead"><h2 class="sec">${esc(g)}</h2><span class="gcount">${d} of ${rs.length} done</span></div><ul class="caplist">${rs.map((x) => `<li class="cap ${x.status}"><span class="capn"><span class="pill ${x.status}">${STATUS[x.status][0]}</span><b>${esc(x.name)}</b><small>${detail(x)}</small>${alt(x)}</span>${x.status === 'open' ? `<button class="btn small" data-act="${x.major ? 'findmaj' : 'findfc'}" data-id="${x.key}">Find classes</button>` : ''}</li>`).join('')}</ul>`; }).join('')}
    <div class="ghead"><h2 class="sec">Not tracked yet</h2></div>
    <p class="muted">${[...NOT_TRACKED, ...p.untracked].map(esc).join(' · ')}</p>
    <p class="hint">The catalog doesn't tag classes for the general-education items listed here, and the major's page doesn't name specific courses for the rest, so they aren't in the chart. Major requirements come from the major's page in UNC's catalog. A class can count toward one general-education requirement and one major requirement, but not two of either. Confirm in Tar Heel Tracker.</p>
    ${minorsHtml()}</div>`;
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

function classRow(id, i, sec, excluded, cover) {
  const c = DATA.courses[id], open = ui.open === id, k = slug(id), must = st.must.includes(id);
  const untimed = !c.secs.some((s) => s.m);
  let sub = '', issue = '';
  if (excluded) issue = 'Every section is ruled out by your filters (earliest time, Fridays or full classes).';
  else if (sec) sub = `Section ${sec.section} · ${meetText(sec)} · ${seatText(sec)} · Dr. ${sec.inst.name} ${stars(sec.inst)}`;
  else if (untimed) sub = 'No set meeting time';
  else sub = 'Not in the schedule shown';
  const n = cover?.[id] || 0;
  const covText = excluded ? '' : n ? `In ${n} of ${cover.total} schedules` : 'In no schedule: always conflicts with your must-haves, other classes or filters';
  let body = '';
  if (open) {
    const pinned = st.pins[id] || '';
    const opts = c.secs.map((s) => `<option value="${s.classNo}" ${pinned === s.classNo ? 'selected' : ''}>${esc(s.section)} · ${esc(meetText(s))} · ${esc(seatText(s))} · ${esc(stars(s.inst))}</option>`).join('');
    body = `<div class="cbody" id="cb-${k}">
      ${sec ? `<p><span class="muted">Class number</span> ${esc(sec.classNo)} · ${sec.hours ? sec.hours + ' credits · ' : ''}${esc(modeText(sec))}<br><span class="muted">Meets</span> ${esc(sec.dates)}</p>` : ''}
      ${DESC?.[id] ? `<p class="cdesc"><span class="muted">About</span> ${esc(DESC[id])}</p>` : ''}
      ${focusOf(id).length ? `<p><span class="muted">Focus capacity</span> ${focusOf(id).map((g) => esc(FOCUS[g])).join(', ')}</p>` : ''}
      ${issue ? `<p>${esc(issue)}</p>` : ''}
      <div class="actions"><label>Section <select data-change="pin" data-id="${esc(id)}" id="sp-${k}"><option value="">Any section (try them all)</option>${opts}</select></label>
        <button class="btn small danger" data-act="remove" data-id="${esc(id)}">Remove</button></div></div>`;
  }
  return `<div class="crow ${open ? 'open' : ''} ${must ? 'must' : ''}"><button class="chead" data-act="open" data-id="${esc(id)}" id="ch-${k}" aria-expanded="${open}" aria-controls="cb-${k}"><span class="dot" style="background:${PALETTE[i % PALETTE.length]}" aria-hidden="true"></span>
    <span><span class="cname"><b>${esc(id)}</b>${esc(c.name)}</span>${sub ? `<span class="csub">${esc(sub)}</span>` : ''}${covText ? `<span class="csub ${n ? '' : 'none'}">${esc(covText)}</span>` : ''}${issue ? `<span class="cissue">Left out: filtered</span>` : ''}</span>
    <span></span></button><button class="musts" id="mb-${k}" data-act="must" data-id="${esc(id)}" aria-pressed="${must}" title="Every schedule will include ${esc(id)}">${must ? '★ Must have' : '☆ Must have'}</button>${body}</div>`;
}

const stars = (i) => `★ ${i.rating.toFixed(1)}`;
const avgRating = (secs) => secs.reduce((t, x) => t + x.inst.rating, 0) / secs.length;
const dayCount = (secs) => new Set(secs.flatMap((s) => (s.m ? s.m.days : []))).size;
const spanText = (secs) => { const t = secs.filter((s) => s.m); return t.length ? `${fmtShort(Math.min(...t.map((s) => s.m.start)))}–${fmtShort(Math.max(...t.map((s) => s.m.end)))}` : ''; };

function resultsPane(g) {
  if (!st.picks.length) return `<div class="note"><h2>Add the classes you're considering</h2><p>Add 10 to 12 classes you'd be happy to take. Mark the ones you won't give up as <b>Must have</b>. RegiSTAR then builds every schedule within your credit range that has no time conflicts. Every section is a real ${esc(TERMS[0].label)} section from UNC Class Search.</p></div>`;
  const skipped = Object.entries(g.excluded).map(([id]) => `<div class="attn" role="alert">${esc(id)} is left out: every section is ruled out by your filters.</div>`).join('');
  const missingMust = st.must.filter((id) => g.excluded[id]);
  if (!g.pool.length) return `${skipped}<div class="note"><h2>No usable classes</h2><p>Your filters rule out every class on the list. Loosen the earliest time, Fridays or full classes.</p></div>`;
  if (g.mustCredits > g.hi) return `${skipped}<div class="note"><h2>Must-haves exceed the credit range</h2><p>Your must-have classes alone are ${g.mustCredits} credits and the most you allow is ${g.hi}. Raise the maximum or un-mark some.</p></div>`;
  if (g.poolCredits < g.lo) return `${skipped}<div class="note"><h2>Not enough classes</h2><p>The classes on your list add up to only ${g.poolCredits} credits, below your minimum of ${g.lo}. Add more classes or lower the minimum.</p></div>`;
  if (!g.combos.length) return `${skipped}<div class="note"><h2>No schedule works</h2><p>${missingMust.length ? `${esc(missingMust.join(', '))} can't fit with your filters. ` : ''}No combination of ${g.lo}–${g.hi} credits${st.must.length ? ' that includes your must-haves' : ''} fits without a time conflict. Try un-marking a must-have, unlocking a section you picked, widening the credit range, or adding more classes.</p></div>`;
  ui.with = ui.with.filter((id) => g.counts[id]);
  const all = ui.with.length ? g.combos.filter((c) => ui.with.every((id) => c.ids.includes(id))) : g.combos;
  if (!all.length) ui.with = [];
  const view = all.length ? all : g.combos;
  let cur = view.find((c) => c.key === ui.sel);
  if (!cur) { cur = view[0]; ui.sel = cur.key; ui.alt = 0; }
  const alt = Math.min(ui.alt, cur.alts.length - 1), secs = cur.alts[alt];
  const entries = secs.map((sec) => ({ id: sec.course, i: st.picks.indexOf(sec.course), sec })).filter((e) => e.sec.m);
  const shown = view.slice(0, ui.limit);
  const list = shown.map((c, n) => {
    const a = c.alts[0], cr = a.reduce((t, s) => t + s.hours, 0);
    return `<button class="combo ${c.key === cur.key ? 'on' : ''}" data-act="combo" data-id="${esc(c.key)}" aria-pressed="${c.key === cur.key}"><span class="cn">${n + 1}</span><span class="cm">${c.ids.map((id) => `<b class="${st.must.includes(id) ? 'm' : ''}">${esc(id)}</b>`).join(' ')}</span><small>${dayCount(a)} day${dayCount(a) === 1 ? '' : 's'} · ${cr} cr · ${esc(spanText(a))} · ★ ${avgRating(a).toFixed(1)}</small></button>`;
  }).join('');
  const reg = secs.map((s) => `<tr><td><b>${esc(s.course)}</b></td><td>${esc(s.section)}</td><td>${esc(s.classNo)}</td><td>${esc(meetText(s))}</td><td>${esc(seatText(s))}</td><td>Dr. ${esc(s.inst.name)}<br><small>${esc(stars(s.inst))} · ${s.inst.n} ratings</small></td></tr>`).join('');
  const total = secs.reduce((t, s) => t + s.hours, 0);
  const more = view.length > shown.length ? `<p class="addmsg">${shown.length} of ${view.length} shown. <button class="btn small" data-act="more">Show 40 more</button></p>` : '';
  const chips = `<div class="withbar" role="group" aria-label="Only schedules with these classes"><span class="muted">Only schedules with:</span>${g.pool.map((c) => `<button class="chip ${ui.with.includes(c.id) ? 'on' : ''}" data-act="with" data-id="${esc(c.id)}" aria-pressed="${ui.with.includes(c.id)}" ${g.counts[c.id] ? '' : 'disabled'}>${esc(c.id)} <small>${g.counts[c.id] || 0}</small></button>`).join('')}${ui.with.length ? '<button class="btn small" data-act="withclear">Clear</button>' : ''}</div>`;
  return `${skipped}<div class="selhead" id="selhead"><h2>Schedule ${view.indexOf(cur) + 1} of ${view.length}${g.capped && !ui.with.length ? '+' : ''} · ${total} credits</h2>${cur.alts.length > 1 ? `<span class="altnav"><button class="btn small" data-act="alt" data-id="-1" ${alt === 0 ? 'disabled' : ''} aria-label="Previous section arrangement">‹</button><span>Section choice ${alt + 1} of ${cur.nAlts > cur.alts.length ? cur.alts.length + '+' : cur.alts.length}</span><button class="btn small" data-act="alt" data-id="1" ${alt === cur.alts.length - 1 ? 'disabled' : ''} aria-label="Next section arrangement">›</button></span>` : ''}</div>
    ${entries.length ? calendar(entries) : '<p class="muted">None of these classes have a set meeting time.</p>'}
    <table class="regtable"><caption class="sr">Sections in this schedule</caption><thead><tr><th>Class</th><th>Section</th><th>Class no.</th><th>Meets</th><th>Seats</th><th>Instructor <span class="samp">sample</span></th></tr></thead><tbody>${reg}</tbody></table>
    <div class="combohead"><h2>${ui.with.length ? '' : 'All '}${view.length}${g.capped && !ui.with.length ? '+' : ''} schedule${view.length === 1 ? '' : 's'} of ${g.lo}–${g.hi} credits</h2>
    <p class="muted">${st.must.length ? `All include ${esc(st.must.filter((m) => !g.excluded[m]).join(', '))}. ` : 'No must-haves set. '}${g.sortRating ? 'Best first: highest average instructor rating.' : 'Best first: least free time between classes.'} Click one to see it above.${g.capped ? ' Showing the best of a very large number; mark more must-haves or narrow the credit range.' : ''}</p></div>
    ${chips}<div class="combos" role="group" aria-label="Schedules">${list}</div>${more}`;
}

function renderApp() {
  const p = st.prefs;
  const g = generate();
  const cur = g.combos.find((c) => c.key === ui.sel) || g.combos[0];
  const curSecs = cur ? cur.alts[Math.min(ui.alt, cur.alts.length - 1)] : [];
  const secOf = (id) => curSecs.find((s) => s.course === id) || null;
  const when = new Date(DATA.scrapedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  const toolbar = `<div class="toolbar"><label class="tb">Semester<select data-change="term" id="sem">${TERMS.map((t) => `<option value="${t.key}" selected>${t.label}</option>`).join('')}</select></label>
    <div class="tb" role="group" aria-labelledby="cr-l"><span id="cr-l">Credits per schedule</span><span class="crange"><input type="number" inputmode="numeric" min="0" max="30" step="1" value="${p.credMin}" data-change="pref" data-k="credMin" id="pf-cmin" aria-label="Minimum credits"><span aria-hidden="true">to</span><input type="number" inputmode="numeric" min="0" max="30" step="1" value="${p.credMax}" data-change="pref" data-k="credMax" id="pf-cmax" aria-label="Maximum credits"></span></div>
    <label class="tb">Minimum rating<select data-change="pref" data-k="minRating" id="pf-minr">${[[0, 'Any'], [3, '3.0 and up'], [3.5, '3.5 and up'], [4, '4.0 and up']].map(([x, l]) => `<option value="${x}" ${(p.minRating || 0) === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="tb">Sort schedules by<select data-change="pref" data-k="sort" id="pf-sort"><option value="gaps" ${p.sort !== 'rating' ? 'selected' : ''}>Least free time between classes</option><option value="rating" ${p.sort === 'rating' ? 'selected' : ''}>Highest rated</option></select></label>
    <label class="tb">Earliest class<select data-change="pref" data-k="earliest" id="pf-earliest">${EARLIEST.map(([x, l]) => `<option value="${x}" ${p.earliest === x ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="tb check"><input type="checkbox" data-change="pref" data-k="noFri" id="pf-nofri" ${p.noFri ? 'checked' : ''}> No Fridays</label>
    <label class="tb check"><input type="checkbox" data-change="pref" data-k="full" id="pf-full" ${p.full ? 'checked' : ''}> Include full classes</label>
    ${st.picks.length ? `<span class="tb-end"><button class="btn small" data-act="clear">Clear all</button></span>` : ''}</div>`;

  const add = `<div class="addbox"><label for="q">Add a class to consider</label>${filtersHtml()}<input type="search" placeholder="Code, name or description, like COMP 210 or cats" value="${esc(ui.q)}" data-input="q" id="q" autocomplete="off"><div id="results" aria-live="polite">${resultsHtml()}</div></div>`;
  const n = st.picks.length;
  return `<div class="tscreen">${toolbar}
    <div class="thead"><h1 id="term-h">${TERMS[0].label}</h1><span class="muted">${n} class${n === 1 ? '' : 'es'} considered${n && n < 10 ? ' · add a few more for more options' : ''} · ${st.must.length} must-have</span></div>
    <div class="classes">${st.picks.map((id, i) => classRow(id, i, secOf(id), g.excluded[id], { ...g.counts, total: g.combos.length })).join('')}${add}
      <p class="hint">Real sections from UNC Class Search, pulled ${esc(when)}. Seat counts change as students register, so check Connect Carolina before you enroll. Instructors and rooms are not published by Class Search. <b>Instructor names and ratings shown here are sample data</b>, not real people.</p></div>
    <div class="pane">${resultsPane(g)}</div></div>`;
}

/* ---------- 4-year planner ---------- */
const termsAll = () => termsBetween('2026F', studentOf().grad);
const planOf = (k) => st.plan.terms[k] || [];
const isAb = (k) => Object.hasOwn(st.plan.abroad, k);   // credits may still be blank (null)
const abroadIn = (k) => st.plan.abroad[k] || 0;
const editable = (k) => termOrder(k) > termOrder('2026F');
function priorSet(k) {
  const sm = studentOf(), s = new Set(sm.completed.map((c) => c.id));
  if (termOrder(k) > termOrder('2026F')) sm.inProgress.forEach((id) => s.add(id));
  for (const t of termsAll()) if (termOrder(t) < termOrder(k)) planOf(t).forEach((id) => s.add(id));
  return s;
}
function termOfPlanned(id) { return termsAll().find((t) => planOf(t).includes(id)); }
const reqCache = new Map();
const reqOf = (id) => { let r = reqCache.get(id); if (!r) { r = parseReq(CAT?.[id]?.req); reqCache.set(id, r); } return r; };
function prereqIssue(id, k, before = priorSet(k), same = new Set(planOf(k).filter((x) => x !== id))) {
  const req = reqOf(id), miss = missingPrereqs(req, before, same);
  if (!miss.length) return null;
  const late = [];
  for (const part of miss) for (const m of part.split(' or ')) { const t = termOfPlanned(m); if (t && termOrder(t) >= termOrder(k)) late.push(`${m} is planned for ${termLabel(t)}, which is too late`); }
  return { kind: 'prereq', msg: `Needs ${miss.join(', ')} first${req.soft ? ' (unless the instructor gives permission)' : ''}.${late.length ? ' ' + late.join('; ') + '.' : ''}` };
}
function planIssues(id, k) {
  const out = [], pr = prereqIssue(id, k);
  if (pr) out.push(pr);
  const o = offerProblem(id, k, FALL, SPRING, EXACT); if (o) out.push(o);
  return out;
}
const offerTag = (id) => { const p = pattern(id, FALL, SPRING); return p === 'both' ? ['Fall & Spring', 'both'] : p === 'F' ? ['Fall only', 'one'] : p === 'S' ? ['Spring only', 'one'] : ['Schedule unknown', 'unk']; };
function termCredits(k) {
  if (k === '2026F') return studentOf().inProgress.reduce((n, id) => n + courseCredits(id), 0);
  return isAb(k) ? abroadIn(k) : planOf(k).reduce((n, id) => n + courseCredits(id), 0);
}
function planWarnings() {
  let n = 0;
  for (const k of termsAll()) if (editable(k)) { for (const id of planOf(k)) n += planIssues(id, k).length; const c = termCredits(k); if (planOf(k).length && (c < 12 || c > 18)) n++; }
  return n;
}
function planSearch(k, q) {
  const raw = q.trim().toLowerCase(), key = raw.replace(/\s/g, ''), words = raw.split(/\s+/).filter(Boolean);
  const season = k.endsWith('F') ? 'F' : 'S', have = priorSet(k), planned = new Set(termsAll().flatMap(planOf));
  const slot = ui.preq ? progress().reqs.find((r) => r.key === ui.preq) : null, same = new Set(planOf(k));
  if (!raw && !slot) return { hits: [], total: 0 };
  const out = [];
  for (const id of OFFER_IDS) {
    if (have.has(id) || planned.has(id) || studentOf().inProgress.includes(id)) continue;
    const name = courseName(id).toLowerCase(), ck = id.replace(/\s/g, '').toLowerCase(), pt = pattern(id, FALL, SPRING);
    if (!ui.pall && pt !== 'both' && pt !== season) continue;
    if (slot && !slotFits(slot, id)) continue;
    let score = 1;
    if (raw) {
      score = 0;
      if (ck === key) score = 5; else if (ck.startsWith(key)) score = 4; else if (ck.includes(key)) score = 2;
      else if (words.every((w) => name.includes(w))) score = name.startsWith(raw) ? 3 : 1;
    }
    if (score) out.push([score, id, !prereqIssue(id, k, have, same)]);
  }
  // Best text match first; among equal matches, classes you can actually take now come first.
  out.sort((a, b) => b[0] - a[0] || b[2] - a[2] || a[1].localeCompare(b[1], undefined, { numeric: true }));
  return { hits: out.slice(0, 8).map((x) => x[1]), total: out.length, ready: out.filter((x) => x[2]).length };
}
function planResultsHtml() {
  const k = ui.add; if (!k) return '';
  const have = priorSet(k), same = new Set(planOf(k));
  const { hits, total } = planSearch(k, ui.pq);
  if (!ui.pq.trim() && !ui.preq) return '<p class="addmsg">Type a class code or name, or pick a requirement to see classes that fill it.</p>';
  if (!total) return `<p class="addmsg">No class found${ui.pall ? '' : ` offered in the ${k.endsWith('F') ? 'fall' : 'spring'}`}. ${ui.pall ? '' : 'Try “Include classes not usually offered this season”.'}</p>`;
  const rows = hits.map((id) => {
    const [t, cls] = offerTag(id), pr = prereqIssue(id, k, have, same);
    return pr
      ? `<button class="res blocked" disabled aria-label="${esc(id)} cannot be added: ${esc(pr.msg)}"><span><b>${esc(id)}</b> ${esc(courseName(id))}<br><span class="tag ${cls}">${t}</span><span class="blockmsg">Can't add yet. ${esc(pr.msg)}</span></span><small>${courseCredits(id)} cr</small></button>`
      : `<button class="res" data-act="padd" data-id="${esc(id)}" data-term="${k}"><span><b>${esc(id)}</b> ${esc(courseName(id))}<br><span class="tag ${cls}">${t}</span></span><small>${courseCredits(id)} cr</small></button>`;
  }).join('');
  return rows + (total > hits.length ? `<p class="addmsg">${hits.length} of ${total} shown. Keep typing to narrow.</p>` : '');
}
function addPanel(k) {
  const open = progress().reqs.filter((r) => r.status === 'open');
  const groups = [...new Set(open.map((r) => r.group))];
  const season = k.endsWith('F') ? 'fall' : 'spring';
  return `<div class="padd" role="group" aria-labelledby="padd-h">
    <div class="paddhead"><h4 id="padd-h">Add a class to ${termLabel(k)}</h4><button class="btn small" data-act="pcloseadd" aria-label="Close add class panel">Close</button></div>
    <div class="paddctl">
      <div class="field"><label for="pq">Search by code or name</label><input type="search" placeholder="Like COMP 426 or statistics" value="${esc(ui.pq)}" data-input="pq" id="pq" autocomplete="off"></div>
      <div class="field"><label for="pf-req">Fills requirement</label><select data-input="preq" id="pf-req"><option value="">Any requirement</option>${groups.map((g) => `<optgroup label="${esc(g)}">${open.filter((r) => r.group === g).map((r) => `<option value="${r.key}" ${ui.preq === r.key ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
    </div>
    <label class="checkrow"><input type="checkbox" data-input="pall" id="pf-pall" ${ui.pall ? 'checked' : ''}><span>Also show classes not usually offered in the ${season}</span></label>
    <div class="pres" id="pres" aria-live="polite">${planResultsHtml()}</div>
    <p class="pnote2">Classes whose prerequisites you haven't finished in an earlier semester are greyed out and can't be added.</p></div>`;
}
function termCard(k) {
  const sm = studentOf(), ed = editable(k), ab = isAb(k), ids = k === '2026F' ? sm.inProgress : planOf(k), cr = termCredits(k);
  const moveTo = termsAll().filter((t) => editable(t) && t !== k && !isAb(t));
  let badge = '', note = '';
  if (k === '2026F') badge = '<span class="tbadge now">In progress</span>';
  else if (ab) badge = '<span class="tbadge abroad">Study abroad</span>';
  else if (ids.length && cr < 12) { badge = '<span class="tbadge warn">Under 12 credits</span>'; note = 'Below full-time (12 credits).'; }
  else if (cr > 18) { badge = '<span class="tbadge warn">Over 18 credits</span>'; note = 'More than 18 credits usually needs approval.'; }
  const lines = ids.map((id) => {
    const iss = ed ? planIssues(id, k) : [], [tag, cls] = offerTag(id);
    return `<li class="pc ${iss.length ? 'bad' : ''}"><div class="pcmain"><b>${esc(id)}</b> ${esc(courseName(id))} <small>${courseCredits(id)} cr</small> <span class="tag ${cls}">${tag}</span>${iss.map((x) => `<span class="pflag ${x.kind}">${esc(x.msg)}</span>`).join('')}</div>
      ${ed ? `<div class="pact"><select data-change="pmove" data-id="${esc(id)}" data-from="${k}" aria-label="Move ${esc(id)} to another semester"><option value="">Move…</option>${moveTo.map((t) => `<option value="${t}">${termLabel(t)}</option>`).join('')}</select><button class="btn small danger" data-act="premove" data-id="${esc(id)}" data-term="${k}" aria-label="Remove ${esc(id)}">Remove</button></div>` : ''}</li>`;
  }).join('');
  let body;
  if (ab) body = `<div class="abroadbox"><p><b>Study abroad semester.</b> Classes taken abroad transfer back as credit instead of UNC classes, so this semester has no UNC class list. Enter how many credits you expect to earn; check with UNC Global for the exact amount. It counts as the <b>High-Impact Experience</b> requirement.</p>
    <label class="tb">Credits you'll earn abroad<input type="number" min="0" step="1" inputmode="numeric" placeholder="Enter credits" value="${st.plan.abroad[k] ?? ''}" data-change="pabroadcr" data-term="${k}" id="ab-${k}"></label>
    <button class="btn small" data-act="pabroad" data-term="${k}">Cancel study abroad</button></div>`;
  else body = `${ids.length ? `<ul class="pcl">${lines}</ul>` : '<p class="muted pempty">No classes yet.</p>'}${note ? `<p class="pnote">${note}</p>` : ''}
    ${ed ? `<div class="pfoot">${ui.add === k ? addPanel(k) : `<button class="btn small" data-act="popenadd" data-term="${k}">+ Add a class</button><button class="btn small" data-act="pabroad" data-term="${k}">Study abroad this semester</button>${k === '2027S' ? '<button class="btn small" data-act="pimport">Use my Scheduler schedule</button>' : ''}`}</div>` : ''}`;
  return `<section class="tcard ${k === '2026F' ? 'inprog' : ''} ${ab ? 'abroad' : ''}" aria-labelledby="th-${k}"><header><h3 id="th-${k}">${termLabel(k)}</h3>${badge}<span class="tcr">${ab && st.plan.abroad[k] == null ? 'Credits not entered' : cr + ' credits'}</span></header>${body}</section>`;
}
function earlierSection(sm) {
  const total = sm.completed.reduce((n, c) => n + c.credits, 0), first = sm.start < 2026;
  const head = first ? `${esc(['First-year', 'Sophomore', 'Junior', 'Senior'][0])} <span>${sm.start}–${String(sm.start + 1).slice(2)} · completed</span>` : 'Credit earned before starting <span>AP, transfer and other credit · completed</span>';
  return `<div class="yearrow earlier"><h2 class="yrh">${head}</h2><section class="tcard done" aria-labelledby="th-earlier"><header><h3 id="th-earlier">${first ? 'Completed before Fall 2026' : 'Completed classes'}</h3><span class="tbadge done">Completed</span><span class="tcr">${sm.completed.length} classes · ${total} credits</span></header>
    <ul class="donegrid">${sm.completed.map((c) => `<li><b>${esc(c.id)}</b> ${esc(courseName(c.id))} <small>${c.credits} cr</small></li>`).join('')}</ul></section></div>`;
}
function renderPlan() {
  const sm = studentOf(), p = progress(), keys = termsAll();
  const open = p.reqs.filter((x) => x.status === 'open').length, cr = p.credits, have = cr.done + cr.inprog + cr.planned, warn = planWarnings();
  const years = [];
  for (const k of keys) { const y = k.endsWith('F') ? Number(k.slice(0, 4)) : Number(k.slice(0, 4)) - 1; (years[y] ||= []).push(k); }
  const stand = ['First-year', 'Sophomore', 'Junior', 'Senior', 'Fifth year'];
  const rows = Object.entries(years).map(([y, ks]) => `<div class="yearrow"><h2 class="yrh">${esc(stand[Number(y) - sm.start] || '')} <span>${y}–${String(Number(y) + 1).slice(2)}</span></h2><div class="yearcards">${ks.map(termCard).join('')}</div></div>`).join('');
  const abroadN = keys.filter(isAb).length;
  return `<div class="planner"><div class="thead"><h1>4-year plan</h1><span class="muted">${esc(sm.name)} · graduating ${termLabel(sm.grad)}</span></div>
    <section class="psum" aria-label="Plan summary"><div><b>${have}</b><span>of ${REQUIRED_CREDITS} credits planned</span></div><div><b>${open}</b><span>requirements still without a class</span></div><div class="${warn ? 'w' : ''}"><b>${warn}</b><span>${warn === 1 ? 'thing to check' : 'things to check'}</span></div><div><b>${abroadN}</b><span>study abroad semester${abroadN === 1 ? '' : 's'}</span></div></section>
    <p class="muted legend2"><span class="tag both">Fall &amp; Spring</span> runs both semesters · <span class="tag one">Fall only</span> / <span class="tag one">Spring only</span> runs one semester, so plan it in the right one · <span class="tag unk">Schedule unknown</span> not on recent schedules. Prerequisites come from the UNC catalog and are checked against this plan and your completed classes.</p>
    ${rows}
    ${earlierSection(sm)}
    <p class="hint">Offering patterns come from the real Fall 2026 and Spring 2027 class schedules. Later semesters are not published yet, so those are predictions. The prerequisite check can't see AP or transfer credit, placement scores or major admission, so treat "needs" warnings as a prompt to check, not a final answer.</p></div>`;
}

const ICONS = {
  sched: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  plan: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 5v15"/>',
  prog: '<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12z"/><path d="M15 3.8A8.5 8.5 0 0 1 20.2 9H15z"/>',
};
const TABS = [['sched', 'Semester Scheduler'], ['prog', 'Graduation Progress'], ['plan', '4-Year Planner']];
const icon = (k) => `<svg class="ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
function renderLanding() {
  const pick = (s) => `<button class="pick" data-act="start" data-id="${s.id}"><span class="av" aria-hidden="true">${esc(s.name.split(' ').map((x) => x[0]).join(''))}</span><span class="pk"><b>${esc(s.name)}</b><em>${esc(s.year)}</em><span>${esc(s.blurb)}</span></span></button>`;
  root.innerHTML = `<main id="main" tabindex="-1" class="land"><div class="land-l"><div class="brand"><img src="logo.svg" alt="" width="30" height="30" class="logo"><span>Regi<b>STAR</b></span></div><h1 class="sr">RegiSTAR, semester planner</h1><p>Build next semester's schedule from real UNC sections, and see how close you are to graduating.</p></div>
    <div class="land-r"><h2>Pick a sample student</h2>${Object.values(SAMPLES).map(pick).join('')}
      <p class="hint">Sample students stand in until Tar Heel Tracker import is ready. Their classes are real UNC courses.</p></div></main>`;
}
function render() {
  const prev = document.activeElement, id = root.contains(prev) && prev.id ? prev.id : null;
  const caret = prev && prev.id === 'q' ? prev.selectionStart : null;
  if (DATA && !st.student) { renderLanding(); return; }
  const tab = st.tab === 'prog' ? 'prog' : st.tab === 'plan' ? 'plan' : 'sched';
  const body = loadError
    ? `<div class="note err"><h2>Couldn't load the class data</h2><p>${esc(loadError)}. Run <code>node scrape/scrape.js "2027 Spring"</code> and reload.</p></div>`
    : !DATA ? '<p class="muted">Loading classes…</p>' : tab === 'prog' ? renderProgress() : tab === 'plan' ? renderPlan() : renderApp();
  root.innerHTML = `<div id="app"><header class="top"><div class="brand"><img src="logo.svg" alt="" width="30" height="30" class="logo"><span>Regi<b>STAR</b></span></div><div class="who">${ui.saveError ? '<span class="saved bad">Not saved</span>' : ''}${st.student ? `<span class="name">${esc(studentOf().name)}</span><button class="btn small" data-act="switch">Switch student</button>` : ''}</div></header>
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
    case 'start': { const sm = SAMPLES[id]; st = { ...blank(), student: id, picks: [...sm.picks], must: [...(sm.must || [])], pins: {}, plan: JSON.parse(JSON.stringify({ terms: sm.plan || {}, abroad: sm.abroad || {} })) }; ui.sel = ''; ui.alt = 0; save(); render(); break; }
    case 'switch': {
      const before = JSON.stringify(st);
      st = blank(); save(); render();
      toast('Back to the student list.', 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    case 'findfc': st.tab = 'sched'; ui.only = null; ui.fc = id; ui.subj = ''; ui.q = ''; save(); render(); document.getElementById('f-fc')?.scrollIntoView({ block: 'center' }); break;
    case 'findmin': {
      const m = minorsProgress().find((x) => x.slug === id); if (!m) break;
      const open = m.rows.filter((r) => r.status === 'open');
      ui.only = { name: `${m.title} minor`, ids: DATA.list.filter((c) => open.some((r) => slotFits(r, c.id))).map((c) => c.id) };
      st.tab = 'sched'; ui.fc = ''; ui.subj = ''; ui.q = ''; save(); render(); document.getElementById('f-fc')?.scrollIntoView({ block: 'center' }); break;
    }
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
      st.picks = st.picks.filter((x) => x !== id); st.must = st.must.filter((x) => x !== id); delete st.pins[id]; ui.open = null; save(); render();
      toast(`Removed ${id}.`, 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    case 'must': st.must = st.must.includes(id) ? st.must.filter((x) => x !== id) : [...st.must, id]; save(); render(); break;
    case 'with': ui.with = ui.with.includes(id) ? ui.with.filter((x) => x !== id) : [...ui.with, id]; ui.limit = 40; render(); break;
    case 'withclear': ui.with = []; render(); break;
    case 'more': ui.limit += 40; render(); break;
    case 'popenadd': ui.add = el.dataset.term; ui.pq = ''; ui.preq = ''; render(); document.getElementById('pq')?.focus(); break;
    case 'pcloseadd': ui.add = null; render(); break;
    case 'padd': { const k = el.dataset.term; const pr = prereqIssue(id, k); if (pr) { toast(`Can't add ${id}. ${pr.msg}`); break; } (st.plan.terms[k] ||= []).push(id); ui.pq = ''; save(); render(); document.getElementById('pq')?.focus(); break; }
    case 'premove': {
      const k = el.dataset.term, before = JSON.stringify(st);
      st.plan.terms[k] = planOf(k).filter((x) => x !== id); save(); render();
      toast(`Removed ${id} from ${termLabel(k)}.`, 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    case 'pabroad': {
      const k = el.dataset.term, before = JSON.stringify(st);
      if (isAb(k)) { delete st.plan.abroad[k]; save(); render(); break; }
      const had = planOf(k).length; st.plan.terms[k] = []; st.plan.abroad[k] = null; ui.add = null; save(); render(); document.getElementById('ab-' + k)?.focus();
      if (had) toast(`Study abroad in ${termLabel(k)}. Moved ${had} class${had === 1 ? '' : 'es'} out of it.`, 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    case 'pimport': {
      const g = generate(), cur = g.combos.find((c) => c.key === ui.sel) || g.combos[0];
      if (!cur) { toast('No schedule to use yet. Build one in the Semester Scheduler first.'); break; }
      const before = JSON.stringify(st); delete st.plan.abroad['2027S']; st.plan.terms['2027S'] = [];
      const skipped = [];
      for (const cid of cur.ids) { if (prereqIssue(cid, '2027S')) skipped.push(cid); else st.plan.terms['2027S'].push(cid); }
      save(); render();
      toast(`Used your selected schedule: ${st.plan.terms['2027S'].length} of ${cur.ids.length} classes.${skipped.length ? ` Left out ${skipped.join(', ')} (prerequisites not finished).` : ''}`, 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    case 'combo': ui.sel = id; ui.alt = 0; render(); document.getElementById('selhead')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); break;
    case 'alt': ui.alt = Math.max(0, ui.alt + Number(id)); render(); break;
    case 'clear': {
      const before = JSON.stringify(st);
      st.picks = []; st.must = []; st.pins = {}; ui.open = null; save(); render();
      toast('Cleared your classes.', 'Undo', () => { st = JSON.parse(before); save(); render(); });
      break;
    }
    default:
  }
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]'); if (!el || !DATA) return;
  if (el.dataset.change === 'pin') { if (el.value) st.pins[el.dataset.id] = el.value; else delete st.pins[el.dataset.id]; }
  else if (el.dataset.change === 'pmove') {
    if (!el.value) return;
    const from = el.dataset.from, id = el.dataset.id, pr = prereqIssue(id, el.value);
    if (pr) { toast(`Can't move ${id} to ${termLabel(el.value)}. ${pr.msg}`); render(); return; }
    st.plan.terms[from] = planOf(from).filter((x) => x !== id); (st.plan.terms[el.value] ||= []).push(id);
  } else if (el.dataset.change === 'pabroadcr') st.plan.abroad[el.dataset.term] = el.value.trim() === '' ? null : Math.max(0, Math.round(Number(el.value) || 0));
  else if (el.dataset.change === 'pref') {
    const k = el.dataset.k;
    if (k === 'credMin' || k === 'credMax') {
      const v = Math.max(0, Math.min(30, Math.round(Number(el.value) || 0)));
      st.prefs[k] = v;
      if (st.prefs.credMin > st.prefs.credMax) st.prefs[k === 'credMin' ? 'credMax' : 'credMin'] = v;
    } else st.prefs[k] = el.type === 'checkbox' ? el.checked : k === 'sort' ? el.value : Number(el.value);
  }
  else return;
  save(); render();
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'tt-file') return;
  ui.tt = e.target.files[0]?.name || ''; render(); document.getElementById('tt-file')?.nextElementSibling?.focus?.();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'pq') { ui.pq = e.target.value; document.getElementById('pres').innerHTML = planResultsHtml(); return; }
  if (e.target.id !== 'q') return;
  ui.q = e.target.value;
  document.getElementById('results').innerHTML = resultsHtml();
});
// Filters re-render so the "Clear filters" button appears; focus returns to the same select by id.
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.input;
  if (k === 'preq') { ui.preq = e.target.value; render(); return; }
  if (k === 'pall') { ui.pall = e.target.checked; render(); return; }
  if (k !== 'subj' && k !== 'fc') return;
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
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.add) { ui.add = null; render(); } });
