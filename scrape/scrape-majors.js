// Usage: node scrape/scrape-majors.js [slug ...]
// Reads each major's page on catalog.unc.edu and saves its main requirements table to public/data/majors.json.
// Item kinds: { section, name, options:[course ids] }            one required course (options = "or" alternatives)
//             { section, name, count, options, pattern? }       "choose N" (options listed, or a subject/number rule)
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const SLUGS = process.argv.slice(2).length ? process.argv.slice(2) : [
  'computer-science-major-bs', 'computer-science-major-ba', 'biology-major-bs', 'biology-major-ba', 'psychology-major-bs', 'psychology-major-ba',
];
const UA = { 'User-Agent': 'RegiSTAR student planner (personal project)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ent = (h) => h.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const plain = (h) => ent(h.replace(/<sup>.*?<\/sup>/g, '').replace(/<img[^>]*>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const titles = (h) => [...h.matchAll(/title="([A-Z]{3,4}\s\d{3}[A-Z]?)"/g)].map((m) => m[1].replace(/\s/g, ' '));
const isLab = (id) => /\d{3}L$/.test(id);

function parse(html) {
  const t = html.indexOf('sc_courselist');
  const table = html.slice(t, html.indexOf('</table>', t));
  const items = [];
  let section = '', cur = null, pick = null;
  for (const m of table.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/g)) {
    const cls = m[1], row = m[2];
    if (/areaheader/.test(cls)) { section = plain(row); pick = null; cur = null; continue; }
    if (/orclass/.test(cls)) { if (cur) for (const id of titles(row)) if (!cur.options.includes(id)) cur.options.push(id); continue; }
    const code = /<td class="codecol[^"]*">([\s\S]*?)<\/td>/.exec(row);
    if (code) {
      const ids = titles(code[1]).filter((x) => !isLab(x));
      if (!ids.length) continue;
      if (/blockindent/.test(code[1]) && pick) { for (const id of ids) if (!pick.options.includes(id)) pick.options.push(id); continue; }
      const name = plain((/<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/.exec(row) || [, ''])[1]);
      cur = { section, name: `${ids[0]} ${name}`.trim(), options: ids };
      pick = null; items.push(cur); continue;
    }
    const cm = /courselistcomment[^>]*>([\s\S]*?)<\/span>/.exec(row);
    if (!cm) continue;
    const text = plain(cm[1]);
    const hours = plain((/class="hourscol">([\s\S]*?)<\/td>/.exec(row) || [, ''])[1]);
    const first = text.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '');
    if (!hours && !/\b(choose|chosen|select|following)\b/i.test(text)) {
      // Inside a "choose N" list this is one more option line (e.g. "ASTR 100 or ASTR 101"); otherwise it's a note.
      if (pick) for (const id of titles(cm[1]).filter((x) => !isLab(x))) if (!pick.options.includes(id)) pick.options.push(id);
      else { cur = null; }
      continue;
    }
    const count = WORDS[first] || (first === 'a' || first === 'an' ? 1 : 1);
    const pat = /\b([A-Z]{3,4}) courses? numbered (\d{3}) or higher/.exec(text);
    cur = pick = { section, name: text.replace(/\.$/, ''), count, options: [], ...(pat ? { pattern: { subject: pat[1], min: Number(pat[2]), exclude: titles(cm[1]) } } : {}) };
    items.push(pick);
  }
  return items.filter((x) => x.options.length || x.pattern || x.count);
}

const out = {};
for (const slug of SLUGS) {
  const r = await fetch(`https://catalog.unc.edu/undergraduate/programs-study/${slug}/`, { headers: UA });
  if (!r.ok) { console.log(slug, 'HTTP', r.status); continue; }
  const html = await r.text();
  const title = plain((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html) || [, slug])[1]);
  const items = parse(html);
  out[slug] = { title, source: `https://catalog.unc.edu/undergraduate/programs-study/${slug}/`, items };
  console.log(slug, '->', title, items.length, 'items,', items.filter((i) => !i.options.length && !i.pattern).length, 'unresolved');
  await sleep(1500);
}
const dir = join(here, '..', 'public', 'data');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'majors.json'), JSON.stringify({ scrapedAt: new Date().toISOString(), majors: out }));
console.log('wrote majors.json');
