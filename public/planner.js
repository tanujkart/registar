// Pure logic for the 4-year planner (no DOM): terms, prerequisite parsing/checking, offering patterns.

/* ---------- terms ---------- */
export const termLabel = (k) => `${k.endsWith('F') ? 'Fall' : 'Spring'} ${k.slice(0, 4)}`;
// Spring comes before the Fall of the same calendar year.
export const termOrder = (k) => Number(k.slice(0, 4)) * 2 + (k.endsWith('F') ? 1 : 0);
export const nextTerm = (k) => (k.endsWith('F') ? `${Number(k.slice(0, 4)) + 1}S` : `${k.slice(0, 4)}F`);
// Fall 2026 .. graduation term, Fall and Spring only.
export function termsBetween(first, last) {
  const out = [];
  for (let k = first; termOrder(k) <= termOrder(last); k = nextTerm(k)) out.push(k);
  return out;
}

/* ---------- prerequisites ---------- */
// Catalog requisite text → { pre, preco }. Each is a list of alternatives; an alternative is a list of
// "any of these courses" parts that must all be met. Anything we cannot read as course codes (placement
// scores, "permission of the instructor", AP credit) is dropped rather than enforced, and flagged in `soft`.
const ID = /(?:([A-Z]{3,4})(?:\s*\/\s*([A-Z]{3,4}))?\s+)?(\d{3}[A-Z]?)\b/;
function parts(text, subj) {
  const out = [];
  for (const andPart of text.split(/\s*,?\s+and\s+/i)) {
    const ids = []; let ok = true;
    for (const opt of andPart.split(/\s*,\s*(?:or\s+)?|\s+or\s+/i)) {
      const m = ID.exec(opt.trim());
      if (!m || opt.trim().length > 24) { ok = opt.trim() === '' ? ok : false; continue; }
      if (m[1]) subj = m[1];
      const subs = m[2] ? [m[1], m[2]] : [subj];
      for (const sb of subs) if (sb && !/L$/.test(m[3])) ids.push(`${sb} ${m[3]}`);
    }
    if (ids.length && ok) out.push([...new Set(ids)]);
  }
  return out;
}
export function parseReq(text) {
  const res = { pre: [], preco: [], soft: false };
  if (!text) return res;
  let tag = 'pre', lastTag = null;
  const segs = text.split(/\s*;\s*|\.\s+(?=[A-Z])/).map((x) => x.replace(/\.\s*$/, '').trim()).filter(Boolean);
  for (let seg of segs) {
    const t = /^(Pre- or co-?requisites?|Prerequisites?|Co-?requisites?)\s*,?\s*/i.exec(seg);
    if (t) { tag = /^pre- or/i.test(t[1]) ? 'preco' : /^co/i.test(t[1]) ? 'co' : 'pre'; seg = seg.slice(t[0].length); lastTag = tag; }
    else if (/^(a |the )?(grade|[A-D][+-]? or better|permission|C-? or)/i.test(seg) || /^or\s+permission/i.test(seg)) { if (/permission/i.test(seg)) res.soft = true; continue; }
    else if (!lastTag) continue;
    if (/permission|placement|AP |advanced placement|instructor|consent|standing|major|enrolled/i.test(seg)) res.soft = true;
    seg = seg.replace(/\b(with )?(a )?grade of [A-D][+-]? or better\b/gi, '').replace(/\b[A-D][+-]? or better( is| are)?( required)?( in [^;]*)?/gi, '').replace(/\s+/g, ' ').trim();
    if (tag === 'co') continue;        // plain corequisites are not checked
    const orLead = /^or\s+/i.test(seg);
    seg = seg.replace(/^or\s+/i, '').replace(/\bpermission.*$/i, '').replace(/[,\s]+$/, '');
    const ps = parts(seg, '');
    if (!ps.length) continue;
    const list = res[tag];
    if (orLead && list.length) list.push(ps);
    else if (list.length) list[list.length - 1].push(...ps);
    else list.push(ps);
  }
  return res;
}
// `before` = Set of courses finished in earlier terms; `same` = Set planned in this same term.
export function missingPrereqs(req, before, same) {
  const unmet = (alts, has) => {
    if (!alts.length) return [];
    let best = null;
    for (const alt of alts) {
      const miss = alt.filter((part) => !part.some(has));
      if (!miss.length) return [];
      if (!best || miss.length < best.length) best = miss;
    }
    return best.map((part) => part.join(' or '));
  };
  return [...unmet(req.pre, (id) => before.has(id)), ...unmet(req.preco, (id) => before.has(id) || same.has(id))];
}

/* ---------- offering pattern ---------- */
// `fall` and `spring` are Sets of course ids with a section that term. Returns 'both' | 'F' | 'S' | 'none'.
export const pattern = (id, fall, spring) => (fall.has(id) && spring.has(id) ? 'both' : fall.has(id) ? 'F' : spring.has(id) ? 'S' : 'none');
export function offerProblem(id, termKey, fall, spring, exact) {
  const pt = pattern(id, fall, spring), season = termKey.endsWith('F') ? 'F' : 'S';
  if (exact[termKey]) return exact[termKey].has(id) ? null : { kind: 'notoffered', msg: `Not on the ${termLabel(termKey)} schedule.` };
  if (pt === 'none') return { kind: 'unknown', msg: 'Not on the Fall 2026 or Spring 2027 schedules, so we can’t tell when it runs.' };
  if (pt !== 'both' && pt !== season) return { kind: 'season', msg: `Usually offered in the ${pt === 'F' ? 'fall' : 'spring'} only (based on Fall 2026 and Spring 2027).` };
  return null;
}
