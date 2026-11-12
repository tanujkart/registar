// Usage: node scrape/scrape.js "2027 Spring"
// Pulls every section UNC's public Class Search lists for one term and writes public/data/sections-<term>.json.
// Polite: one request at a time, a pause between requests.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const URL_ = 'https://reports.unc.edu/class-search/';
const term = process.argv[2] || '2027 Spring';
const BATCH = 8, PAUSE = 1500;
const here = dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'RegiSTAR student planner (personal project)' };

const text = (h) => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

async function session() {
  const r = await fetch(URL_, { headers: UA });
  const html = await r.text();
  const cookie = (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
  const token = html.match(/csrfmiddlewaretoken" value="([^"]+)/)[1];
  const subjects = JSON.parse(html.match(/id="json_subjects"[^>]*>([^<]+)/)[1]);
  const terms = JSON.parse(html.match(/id="json_terms"[^>]*>([^<]+)/)[1]);
  return { cookie, token, subjects, terms };
}

async function query(s, subjects) {
  const body = new URLSearchParams({ csrfmiddlewaretoken: s.token, term, subject: subjects.join(','), catalog_number: '' });
  const r = await fetch(URL_, { method: 'POST', body, headers: { ...UA, Cookie: s.cookie, Referer: URL_, 'Content-Type': 'application/x-www-form-urlencoded' } });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + subjects.join(','));
  return r.text();
}

function parse(html) {
  const out = [];
  let subject = '', number = '';
  for (const m of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const cells = [...m[1].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map((c) => ({ attrs: c[1], v: text(c[2]) }));
    if (cells.length < 10) continue;
    let c = cells;
    if (cells.length === 12) { subject = cells[0].v; number = cells[1].v; c = cells.slice(2); }
    else if (cells.length === 11) { number = cells[0].v; c = cells.slice(1); }
    const [sameAs, section, classNo, name, tm, hours, dates, schedule, mode, seats] = c.map((x) => x.v);
    out.push({ subject, number, id: `${subject} ${number}`, sameAs, section, classNo, name, term: tm, hours, dates, schedule, mode, seats: seats === '' ? null : Number(seats) });
  }
  return out;
}

const s = await session();
if (!s.terms.includes(term)) { console.error(`"${term}" isn't published. Available: ${s.terms.join(', ')}`); process.exit(1); }
console.log(`${term}: ${s.subjects.length} subjects`);
const rows = [];
for (let i = 0; i < s.subjects.length; i += BATCH) {
  const batch = s.subjects.slice(i, i + BATCH);
  let html;
  for (let tries = 0; ; tries++) {
    try { html = await query(s, batch); break; } catch (e) { if (tries >= 2) throw e; await sleep(5000); }
  }
  const got = parse(html);
  rows.push(...got);
  console.log(`${batch.join(',')}: ${got.length} sections (total ${rows.length})`);
  await sleep(PAUSE);
}
const slug = term.replace(/(\d{4}) (\w+)/, (_, y, n) => y + (n === 'Fall' ? 'F' : n === 'Spring' ? 'S' : n));
const dir = join(here, '..', 'public', 'data');
mkdirSync(dir, { recursive: true });
const file = join(dir, `sections-${slug}.json`);
writeFileSync(file, JSON.stringify({ term, scrapedAt: new Date().toISOString(), source: URL_, sections: rows }));
console.log('wrote', file, rows.length, 'sections,', new Set(rows.map((r) => r.id)).size, 'courses');
