// Forecasting + schedule-building logic. No DOM in here.
import { COURSES, MAJORS, GENED, DEGREE_CREDITS, PROFS, termIdx, nextTerm, termRange, termLabel, sectionsFor, courseRating, groupFrom } from './data.js';

export const FULL_TIME = 12, LIFETIME_FIT_MAX = 2;
export const isFree = (id) => id.startsWith('FREE');
export function info(id) {
  if (isFree(id)) return { id, name: 'Free elective', credits: 3, terms: 'FS', prereq: [], tags: [], abroad: true, free: true, profs: [], level: 1 };
  return COURSES[id] || { id, name: id, credits: 3, terms: 'FS', prereq: [], tags: [], abroad: false, profs: [], level: 1 };
}
export const credits = (id) => info(id).credits;
export const termCredits = (list = []) => list.reduce((a, id) => a + credits(id), 0);
const offered = (id, t) => isFree(id) || info(id).terms.includes(t.slice(-1));
const blocks = (st) => [...st.student.majors.map((k) => ({ key: k, ...MAJORS[k] })), { key: 'GEN', ...GENED }];
const pinTerm = (st, id) => (st.pins[id] && st.pins[id] !== '*' ? st.pins[id] : null);

export function doneIds(s) { return [...s.completed.map((x) => x.id), ...s.inProgress]; }
export function earnedCredits(s) {
  return s.completed.reduce((a, x) => a + (x.credits ?? credits(x.id)), 0)
    + s.transfers.filter((t) => t.status === 'elective').reduce((a, t) => a + t.credits, 0)
    + s.inProgress.reduce((a, id) => a + credits(id), 0);
}
export const planTermsOf = (st) => termRange(nextTerm(st.student.currentTerm), st.student.gradTerm);

/* ---------- which courses does this student still need? ---------- */
function computeNeeds(st, done) {
  const s = st.student;
  const needs = new Map();
  const has = (id) => done.has(id) || needs.has(id);
  const bl = blocks(st);
  const tagGroups = bl.flatMap((b) => b.groups.filter((g) => g.tag));

  const unmetTags = () => new Set(tagGroups.filter((g) => groupFrom(g).filter(has).length < g.pick).map((g) => g.tag));
  const missingPre = (id) => info(id).prereq.filter((g) => !g.some(has)).length;
  const score = (id) => {
    const co = info(id);
    let v = courseRating(id) * 10 - missingPre(id) * 14;
    if (st.pins[id]) v += 1000;
    if (st.extras.includes(id)) v += 500;
    v += co.tags.filter((t) => unmetTags().has(t)).length * 40;
    if (s.abroadTerms.length && co.abroad) v += 6;
    return v;
  };
  const add = (id, why) => {
    if (done.has(id)) return;
    if (needs.has(id)) { const n = needs.get(id); if (!n.why.includes(why)) n.why.push(why); return; }
    needs.set(id, { why: [why] });
    for (const grp of info(id).prereq) {
      if (grp.some(has)) continue;
      const opts = grp.filter((x) => !st.excluded.includes(x));
      const best = (opts.length ? opts : grp).map((x) => [x, score(x)]).sort((a, b) => b[1] - a[1])[0][0];
      add(best, `Prerequisite for ${id}`);
    }
  };

  for (const b of bl) for (const g of b.groups) if (g.all) g.all.forEach((id) => add(id, `Required: ${b.short} · ${g.name}`));
  Object.keys(st.pins).forEach((id) => add(id, 'Pinned by you'));
  st.extras.forEach((id) => add(id, 'Added by you'));

  const pickGroups = bl.flatMap((b) => b.groups.filter((g) => g.pick && !g.tag).map((g) => ({ b, g })));
  const tagOnes = bl.flatMap((b) => b.groups.filter((g) => g.tag).map((g) => ({ b, g })));
  for (const { b, g } of [...pickGroups, ...tagOnes]) {
    const from = groupFrom(g);
    let have = from.filter(has).length;
    while (have < g.pick) {
      const cands = from.filter((x) => !has(x) && !st.excluded.includes(x));
      if (!cands.length) break;
      const best = cands.map((x) => [x, score(x)]).sort((a, b2) => b2[1] - a[1])[0][0];
      const r = courseRating(best);
      add(best, `${b.short} · ${g.name}: chosen for its ${r.toFixed(1)} avg professor rating`);
      have++;
    }
  }
  return needs;
}

/* ---------- the forecast ---------- */
// Empty semesters for every term between now and graduation. Nothing is placed for the student.
// Classes already placed (by the student) are kept unless they're now done.
export function blankPlan(st) {
  const done = new Set(doneIds(st.student)), old = st.plan || {}, plan = {};
  for (const t of planTermsOf(st)) plan[t] = (old[t] || []).filter((id) => !done.has(id));
  st.plan = plan;
  st.reasons = st.reasons || {};
  st.meta = { overflow: [], unplaced: [], targets: {} };
  return st;
}

export function forecast(st) {
  const s = st.student;
  const done = new Set(doneIds(s));
  const needs = computeNeeds(st, done);
  const planTerms = planTermsOf(st);
  const abroad = new Set(s.abroadTerms);
  const earned = earnedCredits(s);

  // dependents among needs, for critical-path depth and "unlocks" notes
  const deps = {};
  for (const id of needs.keys()) for (const g of info(id).prereq) for (const p of g) if (needs.has(p)) (deps[p] ||= []).push(id);
  const memo = {};
  const depth = (id) => (memo[id] ??= 1 + Math.max(0, ...(deps[id] || []).map(depth)));
  const isRequired = (id) => needs.get(id).why.some((w) => w.startsWith('Required'));

  const plan = {};
  const reasons = {};
  const remaining = new Set(needs.keys());
  const have = new Set(done);
  let placedCredits = 0;
  let extraTerms = 0;
  const targets = {};
  const terms = [...planTerms];
  const place = (t, id, forced) => {
    plan[t].push(id); remaining.delete(id); placedCredits += credits(id);
    const n = needs.get(id);
    reasons[id] = { why: n.why, unlocks: (deps[id] || []).filter((d) => needs.has(d)), forced };
  };

  for (let ti = 0; ti < terms.length; ti++) {
    const t = terms[ti];
    plan[t] = [];
    const isAbroad = abroad.has(t);
    const beyond = ti >= planTerms.length;
    const cap = isAbroad ? Math.min(s.maxCredits, 15) : s.maxCredits;
    const remTerms = beyond ? 1 : planTerms.length - ti;
    const left = Math.max(0, DEGREE_CREDITS - earned - placedCredits);
    const target = Math.min(cap, Math.max(12, Math.ceil(left / remTerms)));
    targets[t] = target;
    let total = 0;

    // pinned to this term: always goes here
    for (const id of [...remaining]) if (pinTerm(st, id) === t) { place(t, id, true); total += credits(id); }

    const futureAbroad = !isAbroad && planTerms.slice(ti + 1).some((x) => abroad.has(x));
    const eligible = () => [...remaining].filter((id) => {
      const pt = pinTerm(st, id);
      if (pt && terms.includes(pt) && pt !== t) return false;
      if (!offered(id, t)) return false;
      if (isAbroad && !info(id).abroad) return false;
      return info(id).prereq.every((g) => g.some((x) => have.has(x)));
    });
    const rank = (id) => {
      const offers = planTerms.slice(ti).filter((x) => offered(id, x) && (!abroad.has(x) || info(id).abroad)).length;
      let v = depth(id) * 10 + (isRequired(id) ? 8 : 0) + courseRating(id) * 0.5;
      if (st.pins[id]) v += 60;
      if (offers <= 1) v += 40; else if (offers === 2) v += 12;
      return v;
    };
    for (const id of eligible().sort((a, b) => rank(b) - rank(a))) {
      const cr = credits(id);
      if (total + cr > Math.min(cap, target + 1)) continue;
      if (futureAbroad && info(id).abroad && !st.pins[id] && depth(id) === 1 && total >= 10) continue; // save for the abroad term
      place(t, id, false); total += cr;
    }
    terms.slice(0, ti + 1).forEach((x) => plan[x].forEach((id) => have.add(id)));

    if (ti === terms.length - 1 && remaining.size && extraTerms < 4) { terms.push(nextTerm(t)); extraTerms++; }
  }

  // free electives: spread evenly across terms until the degree total is reached
  let n = 0;
  const capOf = (t) => (abroad.has(t) ? Math.min(s.maxCredits, 15) : s.maxCredits);
  const totalPlanned = () => terms.reduce((a, t) => a + termCredits(plan[t]), 0);
  while (earned + totalPlanned() < DEGREE_CREDITS) {
    const open = terms.filter((t) => termCredits(plan[t]) + 3 <= capOf(t));
    if (!open.length) {
      if (terms.length >= planTerms.length + 4) break;
      const t = nextTerm(terms[terms.length - 1]); terms.push(t); plan[t] = []; continue;
    }
    const t = open.sort((x, y) => termCredits(plan[x]) - termCredits(plan[y]) || termIdx(x) - termIdx(y))[0];
    plan[t].push(`FREE-${++n}`);
  }

  st.plan = plan;
  st.reasons = reasons;
  st.meta = { overflow: terms.slice(planTerms.length).filter((t) => plan[t].length), unplaced: [...remaining], targets };
  return st;
}

/* ---------- checks on the current plan ---------- */
export function validate(st) {
  const s = st.student;
  const have = new Set(doneIds(s));
  const abroad = new Set(s.abroadTerms);
  const byCourse = {}, byTerm = {};
  const terms = Object.keys(st.plan).sort((a, b) => termIdx(a) - termIdx(b));
  const seen = new Set(have);
  const pt = plannedTermOf(st);
  let fit = [...have].filter((x) => info(x).tags.includes('FIT')).reduce((a, x) => a + credits(x), 0);
  const lastT = [...terms].reverse().find((t) => st.plan[t].length);
  for (const t of terms) {
    for (const id of st.plan[t]) {
      if (isFree(id)) continue;
      const co = info(id);
      const prob = [];
      if (seen.has(id) && !have.has(id)) prob.push('Already in your plan');
      if (!offered(id, t)) prob.push(`Only offered in ${co.terms === 'F' ? 'fall' : 'spring'} semesters`);
      const missG = co.prereq.filter((g) => !g.some((x) => have.has(x)));
      for (const g of missG) {
        const late = g.find((x) => pt[x] && termIdx(pt[x]) >= termIdx(t));
        prob.push(late ? `${late} needs to be in an earlier semester (it's in ${termLabel(pt[late])})` : `Needs ${g.join(' or ')} first`);
      }
      if (co.tags.includes('FIT') && !have.has(id)) { fit += co.credits; if (fit > LIFETIME_FIT_MAX) prob.push(`Only ${LIFETIME_FIT_MAX} lifetime fitness credits count toward your degree`); }
      if (abroad.has(t) && !co.abroad) prob.push("Can't be taken while abroad");
      if (prob.length) byCourse[id] = prob;
      seen.add(id);
    }
    const cr = termCredits(st.plan[t]);
    if (cr > s.maxCredits) byTerm[t] = `${cr} credits is over your ${s.maxCredits}-credit limit`;
    else if (cr > 0 && cr < FULL_TIME && t !== lastT && !abroad.has(t)) byTerm[t] = `${cr} credits is under ${FULL_TIME}, which is below full-time`;
    st.plan[t].forEach((id) => have.add(id));
  }
  return { byCourse, byTerm };
}

/* ---------- requirement progress (sidebar) ---------- */
export function plannedTermOf(st) {
  const m = {};
  for (const [t, ids] of Object.entries(st.plan)) ids.forEach((id) => (m[id] = t));
  return m;
}
export function requirements(st) {
  const done = new Set(doneIds(st.student));
  const pt = plannedTermOf(st);
  const prog = new Set(st.student.inProgress);
  const status = (id) => (prog.has(id) ? 'inprog' : done.has(id) ? 'done' : pt[id] ? 'planned' : 'open');
  const closed = (x) => x.status === 'done' || x.status === 'inprog';
  return blocks(st).map((b) => {
    const groups = b.groups.map((g) => {
      let slots;
      if (g.all) slots = g.all.map((id) => ({ id, status: status(id), options: status(id) === 'open' ? [id] : [] }));
      else {
        const from = groupFrom(g);
        const picked = from.filter((id) => status(id) !== 'open').sort((a, c2) => (closed({ status: status(a) }) ? 0 : 1) - (closed({ status: status(c2) }) ? 0 : 1)).slice(0, g.pick).map((id) => ({ id, status: status(id) }));
        slots = [...picked];
        while (slots.length < g.pick) slots.push({ id: null, status: 'open', choices: from.length, options: from.filter((x) => status(x) === 'open' && !slots.some((sl) => sl.id === x)) });
      }
      return { name: g.name, slots };
    });
    const all = groups.flatMap((g) => g.slots);
    return { key: b.key, title: b.key === 'GEN' ? 'General education' : `${b.name} (${b.degree})`, groups, done: all.filter(closed).length, total: all.length };
  });
}
export function summary(st) {
  const s = st.student;
  const earned = earnedCredits(s);
  const planned = Object.values(st.plan).reduce((a, l) => a + termCredits(l), 0);
  const termsWithClasses = Object.keys(st.plan).filter((t) => st.plan[t].length).sort((a, b) => termIdx(a) - termIdx(b));
  const last = termsWithClasses[termsWithClasses.length - 1];
  const realLast = [...termsWithClasses].reverse().find((t) => st.plan[t].some((id) => !isFree(id)));
  return { earned, planned, total: earned + planned, projected: last || s.currentTerm, lastCore: realLast };
}

export function earliestTerm(st, id) {
  const have = new Set(doneIds(st.student));
  const abroad = new Set(st.student.abroadTerms);
  for (const t of planTermsOf(st)) {
    if (offered(id, t) && (!abroad.has(t) || info(id).abroad) && info(id).prereq.every((g) => g.some((x) => have.has(x)))) return t;
    (st.plan[t] || []).forEach((x) => have.add(x));
  }
  return null;
}

/* ---------- single-semester schedule builder ---------- */
const overlap = (a, b) => a.start < b.end && b.start < a.end;
export function conflicts(sa, sb) {
  for (const ma of sa.meetings) for (const mb of sb.meetings) if (ma.days.some((d) => mb.days.includes(d)) && overlap(ma, mb)) return true;
  return false;
}
function stats(picks, ids) {
  const byDay = {};
  let wr = 0, wc = 0, earliest = 1e9;
  for (const id of ids) {
    const sec = picks[id];
    wr += PROFS[sec.prof].rating * credits(id); wc += credits(id);
    for (const m of sec.meetings) for (const d of m.days) { (byDay[d] ||= []).push(m); earliest = Math.min(earliest, m.start); }
  }
  let gap = 0;
  for (const d of Object.keys(byDay)) {
    const ms = byDay[d].sort((a, b) => a.start - b.start);
    for (let i = 1; i < ms.length; i++) gap += Math.max(0, ms[i].start - ms[i - 1].end);
  }
  return { rating: wc ? wr / wc : 0, days: Object.keys(byDay).length, earliest: earliest === 1e9 ? 0 : earliest, gapHours: gap / 60 };
}
const goalScore = (g, x) => g === 'compact' ? -x.days * 10 - x.gapHours * 4 + x.rating * 3
  : g === 'late' ? x.earliest / 30 - x.gapHours * 1.5 + x.rating * 4
  : x.rating * 20 - x.days * 1 - x.gapHours * 0.4;

function enumerate(ids, lists, goal) {
  const out = [];
  const cur = {};
  const go = (i) => {
    if (out.length > 20000) return;
    if (i === ids.length) { const x = stats(cur, ids); out.push({ picks: { ...cur }, ...x, score: goalScore(goal, x) }); return; }
    for (const sec of lists[i]) {
      if (ids.slice(0, i).some((o) => conflicts(cur[o], sec))) continue;
      cur[ids[i]] = sec; go(i + 1);
    }
    delete cur[ids[i]];
  };
  go(0);
  return out.sort((a, b) => b.score - a.score);
}

export function buildSchedules(st, term) {
  const p = st.prefs;
  const ids = (st.plan[term] || []).filter((id) => !isFree(id));
  const problems = [];
  const usable = [], lists = [];
  for (const id of ids) {
    const all = sectionsFor(id, term);
    if (!all.length) { problems.push({ id, msg: `Not offered in ${term.endsWith('F') ? 'fall' : 'spring'} semesters` }); continue; }
    const lock = st.sectionPins[`${term}|${id}`];
    let secs = lock ? all.filter((x) => x.id === lock) : all.filter((x) =>
      (p.full || x.open > 0) && x.meetings.every((m) => m.start >= p.earliest && !(p.noFri && m.days.includes('F'))));
    if (!secs.length) { problems.push({ id, msg: 'No section matches your filters' }); continue; }
    usable.push(id); lists.push(secs);
  }
  let options = enumerate(usable, lists, p.goal);
  const suggestions = [];
  if (!options.length && usable.length > 1) {
    // Nothing fits. Try dropping one unpinned class at a time, and say which ones are blocking.
    usable.forEach((drop, di) => {
      if (st.pins[drop]) return;
      const ids2 = usable.filter((x) => x !== drop), l2 = lists.filter((_, i) => i !== di);
      const n = enumerate(ids2, l2, p.goal).length;
      if (n) suggestions.push({ id: drop, options: n });
    });
  }
  return { ids, usable, options: options.slice(0, 8), total: options.length, problems, suggestions };
}
export { termLabel };
