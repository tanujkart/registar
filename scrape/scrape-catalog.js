// Usage: node scrape/scrape-catalog.js
// For every subject that has sections in public/data/sections-*.json, reads catalog.unc.edu/courses/<subject>/
// and saves each course's IDEAs in Action gen-ed codes and its requisites text to public/data/catalog.json,
// and each course's catalog description to public/data/descriptions.json (kept separate so catalog.json stays small).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, '..', 'public', 'data');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'RegiSTAR student planner (personal project)' };
const ent = (h) => h.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const plain = (h) => ent(h.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const subjects = new Set();
for (const f of readdirSync(dataDir).filter((x) => /^sections-.*\.json$/.test(x))) {
  for (const s of JSON.parse(readFileSync(join(dataDir, f), 'utf8')).sections) subjects.add(s.subject);
}
console.log(subjects.size, 'subjects');

const out = {}, descs = {};
let pages = 0, missing = [];
for (const subj of [...subjects].sort()) {
  const url = `https://catalog.unc.edu/courses/${subj.toLowerCase()}/`;
  let html = null;
  for (let tries = 0; tries < 3; tries++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.status === 404) break;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      html = await r.text(); break;
    } catch (e) { await sleep(4000); }
  }
  if (!html) { missing.push(subj); await sleep(300); continue; }
  pages++;
  for (const b of html.split('<div class="courseblock">').slice(1)) {
    const code = /detail-code[^>]*><strong>([^<]+?)\.?<\/strong>/.exec(b);
    if (!code) continue;
    const id = ent(code[1]).replace(/\s+/g, ' ').trim();
    const ge = /IDEAs in Action Gen Ed:\s*<\/strong><\/span>([\s\S]*?)<\/span>/.exec(b);
    const gened = ge ? [...new Set(ge[1].match(/[A-Z]{2,5}-[A-Z]{2,}/g) || [])] : [];
    const rq = /detail-requisites[^>]*>([\s\S]*?)<\/span>\s*<\/div>/.exec(b);
    const req = rq ? plain(rq[1]).replace(/^Requisites:\s*/, '') : '';
    const nm = /detail-title[^>]*><strong>([^<]+?)\.?<\/strong>/.exec(b), cr = /detail-hours[^>]*><strong>([^<]+?)\s*Credits?\.?<\/strong>/i.exec(b);
    const dm = /<p class="courseblockextra">([\s\S]*?)<\/p>/.exec(b);
    if (dm && plain(dm[1])) descs[id] = plain(dm[1]);
    out[id] = { ...(nm ? { n: ent(nm[1]).trim() } : {}), ...(cr ? { c: cr[1].trim() } : {}), ...(gened.length ? { g: gened } : {}), ...(req ? { req } : {}) };
  }
  if (pages % 25 === 0) console.log(pages, 'pages,', Object.keys(out).length, 'courses with data');
  await sleep(1200);
}
writeFileSync(join(dataDir, 'catalog.json'), JSON.stringify({ scrapedAt: new Date().toISOString(), source: 'https://catalog.unc.edu/courses/', courses: out }));
writeFileSync(join(dataDir, 'descriptions.json'), JSON.stringify({ scrapedAt: new Date().toISOString(), source: 'https://catalog.unc.edu/courses/', descriptions: descs }));
console.log('wrote descriptions.json:', Object.keys(descs).length, 'descriptions');
console.log('wrote catalog.json:', Object.keys(out).length, 'courses;', pages, 'subject pages;', missing.length, 'subjects without a catalog page');
