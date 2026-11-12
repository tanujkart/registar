// Synthetic catalog, professors, majors and sample students.
// Everything here is illustrative: course relationships are UNC-flavored, but not official.

/* ---------- terms ---------- */
export const termLabel = (k) => (k.endsWith('S') ? 'Spring ' : 'Fall ') + k.slice(0, 4);
export const termShort = (k) => (k.endsWith('S') ? 'Spr ' : 'Fall ') + "'" + k.slice(2, 4);
export const termIdx = (k) => +k.slice(0, 4) * 2 + (k.endsWith('F') ? 1 : 0);
export const nextTerm = (k) => (k.endsWith('S') ? k.slice(0, 4) + 'F' : +k.slice(0, 4) + 1 + 'S');
export function termRange(a, b) {
  const out = [];
  for (let k = a; termIdx(k) <= termIdx(b); k = nextTerm(k)) out.push(k);
  return out;
}

/* ---------- deterministic randomness ---------- */
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- professors (fictional, RateMyProfessor-style) ---------- */
// [name, group, rating, difficulty, wouldTakeAgain %, numRatings]
const PROF_ROWS = [
  ['Elena Marsh', 'COMP', 4.7, 2.9, 94, 212], ['David Okonkwo', 'COMP', 3.4, 4.2, 58, 187],
  ['Karl Lindqvist', 'COMP', 4.1, 3.5, 82, 143], ['Anjali Rao', 'COMP', 2.8, 4.5, 41, 96],
  ['Tom Hollis', 'COMP', 4.4, 3.1, 88, 121],
  ['Ruth Feldman', 'MATH', 4.2, 3.8, 80, 310], ['Kenji Yamamoto', 'MATH', 3.1, 4.4, 49, 265],
  ['Lucia Castellano', 'MATH', 4.6, 3.4, 91, 178], ['Arne Brandt', 'MATH', 2.6, 4.7, 33, 204],
  ['Paul Whitfield', 'STOR', 4.3, 3.2, 85, 150], ['Deepa Nair', 'STOR', 3.5, 3.9, 62, 133],
  ['Marc Delacroix', 'STOR', 4.0, 3.0, 79, 88],
  ['Grace Abernathy', 'BIOL', 4.5, 3.3, 90, 260], ['Neil Teague', 'BIOL', 3.2, 4.1, 52, 310],
  ['Ingrid Sorensen', 'BIOL', 4.0, 3.6, 76, 190], ['Thandi Mbeki', 'BIOL', 4.8, 2.8, 96, 140],
  ['Saul Rosenthal', 'CHEM', 3.0, 4.6, 44, 380], ['Helen Quillen', 'CHEM', 4.2, 3.7, 81, 220],
  ['Jae Park', 'CHEM', 3.7, 3.9, 67, 175],
  ['Victor Haldane', 'PHYS', 3.9, 4.0, 70, 200], ['Mari Ito', 'PHYS', 4.4, 3.5, 84, 160],
  ['Susan Kessler', 'PSYC', 4.6, 2.5, 93, 410], ['Omar Dube', 'PSYC', 4.1, 3.0, 80, 330],
  ['Claire Morrow', 'PSYC', 3.3, 3.6, 55, 150], ['Diego Alvarado', 'PSYC', 4.5, 2.9, 90, 120],
  ['Neal Whitmore', 'ECON', 3.8, 3.9, 66, 270], ['Farah Chowdhury', 'ECON', 4.4, 3.3, 87, 190],
  ['Per Lund', 'ECON', 3.0, 4.2, 47, 160],
  ['Beth Calloway', 'ENGL', 4.5, 2.4, 92, 300], ['Sam Reeves', 'ENGL', 3.6, 3.0, 65, 220],
  ['Julian Ashworth', 'HUM', 4.7, 2.2, 95, 330], ['Rhea Brennan', 'HUM', 3.9, 3.0, 74, 200],
  ['Minh Ngo', 'HUM', 4.2, 2.8, 83, 120],
  ['Odette Vance', 'ARTS', 4.8, 1.9, 97, 260], ['Marco Solis', 'ARTS', 4.3, 2.2, 88, 140],
  ['Tunde Okafor', 'SOC', 4.4, 2.6, 89, 180], ['Anna Beck', 'SOC', 3.5, 3.0, 62, 110],
  ['Imani Rhodes', 'SOC', 4.6, 2.7, 92, 95],
  ['Chris Dalton', 'EXSS', 4.6, 1.5, 95, 400], ['Pam Greer', 'EXSS', 4.0, 1.7, 82, 280],
];
export const PROFS = PROF_ROWS.map(([name, group, rating, difficulty, wta, n], i) => ({ id: i, name, group, rating, difficulty, wta, n }));
const DEPT_GROUP = {
  COMP: 'COMP', MATH: 'MATH', STOR: 'STOR', BIOL: 'BIOL', CHEM: 'CHEM', PHYS: 'PHYS', PSYC: 'PSYC', ECON: 'ECON',
  ENGL: 'ENGL', PHIL: 'HUM', HIST: 'HUM', CLAS: 'HUM', MUSC: 'ARTS', DRAM: 'ARTS', ARTH: 'ARTS',
  ANTH: 'SOC', GEOG: 'SOC', ASIA: 'SOC', EXSS: 'EXSS',
};

/* ---------- catalog ---------- */
export const GENED_TAGS = { HUM: 'Humanities', ARTS: 'Fine arts', SS: 'Social science', GLOBAL: 'Global', FIT: 'Lifetime fitness', WRIT: 'Writing' };
export const COURSES = {};
function c(id, name, credits, terms, prereq, tags, o = {}) {
  const [dept, num] = id.split(' ');
  const pool = PROFS.filter((p) => p.group === DEPT_GROUP[dept]).map((p) => p.id);
  const start = hash(id) % pool.length;
  const profs = [0, 1, 2].slice(0, Math.min(3, pool.length)).map((k) => pool[(start + k) % pool.length]);
  COURSES[id] = {
    id, name, credits, terms, prereq: prereq || [], tags: tags || [], dept, level: +num[0],
    lab: !!o.lab, abroad: o.abroad ?? (tags || []).length > 0, desc: o.desc || '', profs,
  };
}

// Computer science
c('COMP 110', 'Introduction to Programming and Data Science', 3, 'FS', [], [], { desc: 'First programming course. Python, data wrangling and basic algorithms.' });
c('COMP 210', 'Data Structures and Analysis', 4, 'FS', [['COMP 110']], [], { desc: 'Lists, trees, hash tables, graphs and the analysis of the code that uses them.' });
c('COMP 283', 'Discrete Structures', 3, 'FS', [['COMP 110'], ['MATH 231']], [], { desc: 'Logic, proofs, sets, relations, counting and graph basics.' });
c('COMP 301', 'Foundations of Programming', 3, 'FS', [['COMP 210']], [], { desc: 'Software design, testing, and building larger programs in teams.' });
c('COMP 311', 'Computer Organization', 4, 'FS', [['COMP 210']], [], { desc: 'How machines run code: assembly, memory hierarchy and digital logic.' });
c('COMP 455', 'Models of Languages and Computation', 3, 'F', [['COMP 210'], ['COMP 283']], [], { desc: 'Automata, grammars, Turing machines and computability.' });
c('COMP 421', 'Files and Databases', 3, 'F', [['COMP 210']], [], { desc: 'Storage, indexing, relational design and query processing.' });
c('COMP 426', 'Modern Web Programming', 3, 'S', [['COMP 301']], [], { desc: 'Front-end and back-end web applications with current frameworks.' });
c('COMP 431', 'Internet Services and Protocols', 3, 'F', [['COMP 311']], [], { desc: 'How the internet works, from sockets to HTTP.' });
c('COMP 433', 'Mobile Computing Systems', 3, 'S', [['COMP 301']], [], { desc: 'Building and shipping mobile apps.' });
c('COMP 475', 'Computer Graphics', 3, 'S', [['COMP 301'], ['MATH 347']], [], { desc: 'Rendering pipelines, transformations, shading and ray tracing.' });
c('COMP 486', 'Applications of Artificial Intelligence', 3, 'F', [['COMP 210'], ['STOR 155', 'STOR 435']], [], { desc: 'Search, planning, knowledge representation and machine learning in practice.' });
c('COMP 562', 'Introduction to Machine Learning', 3, 'S', [['COMP 210'], ['MATH 347'], ['STOR 435']], [], { desc: 'Probabilistic and statistical foundations of learning from data.' });
// Math & stats
c('MATH 231', 'Calculus of Functions of One Variable I', 4, 'FS', [], [], { desc: 'Limits, derivatives and an introduction to integration.' });
c('MATH 232', 'Calculus of Functions of One Variable II', 4, 'FS', [['MATH 231']], [], { desc: 'Integration techniques, sequences and series.' });
c('MATH 233', 'Calculus of Functions of Several Variables', 4, 'FS', [['MATH 232']], [], { desc: 'Multivariable calculus and vector fields.' });
c('MATH 347', 'Linear Algebra for Applications', 3, 'FS', [['MATH 232']], [], { desc: 'Matrices, vector spaces, eigenvalues, with applications.' });
c('STOR 155', 'Introduction to Data Analysis', 3, 'FS', [], [], { desc: 'Descriptive statistics, regression and inference with real data.' });
c('STOR 435', 'Introduction to Probability', 3, 'FS', [['MATH 233']], [], { desc: 'Random variables, distributions, expectation and limit theorems.' });
// Biology & chemistry & physics
c('BIOL 101', 'Principles of Biology', 4, 'FS', [], [], { lab: true, desc: 'Introduction to cells, genetics and evolution, with lab.' });
c('BIOL 201', 'Ecology and Evolution', 4, 'FS', [['BIOL 101']], [], { lab: true, desc: 'Populations, communities, ecosystems and natural selection.' });
c('BIOL 202', 'Molecular Biology and Genetics', 4, 'FS', [['BIOL 101'], ['CHEM 101']], [], { lab: true, desc: 'Gene expression, regulation and the molecular basis of heredity.' });
c('BIOL 205', 'Genetics', 4, 'S', [['BIOL 202']], [], { lab: true, desc: 'Transmission, population and human genetics.' });
c('BIOL 311', 'Animal Physiology', 3, 'F', [['BIOL 202']], [], { desc: 'How organ systems work and adapt.' });
c('BIOL 345', 'Microbiology', 3, 'S', [['BIOL 202']], [], { desc: 'Bacteria, viruses and the microbial world.' });
c('BIOL 360', 'Immunology', 3, 'F', [['BIOL 202']], [], { desc: 'Innate and adaptive immunity.' });
c('BIOL 420', 'Developmental Biology', 3, 'S', [['BIOL 205']], [], { desc: 'From fertilized egg to organism.' });
c('CHEM 101', 'General Descriptive Chemistry I', 4, 'FS', [], [], { lab: true, desc: 'Atoms, bonding, stoichiometry and thermochemistry, with lab.' });
c('CHEM 102', 'General Descriptive Chemistry II', 4, 'FS', [['CHEM 101']], [], { lab: true, desc: 'Equilibrium, kinetics, acids and bases, electrochemistry.' });
c('CHEM 261', 'Organic Chemistry I', 3, 'FS', [['CHEM 102']], [], { desc: 'Structure and reactivity of organic molecules.' });
c('CHEM 262', 'Organic Chemistry II', 3, 'FS', [['CHEM 261']], [], { desc: 'Synthesis, spectroscopy and biomolecules.' });
c('PHYS 114', 'General Physics I', 4, 'F', [['MATH 231']], [], { lab: true, desc: 'Mechanics, waves and thermodynamics.' });
c('PHYS 115', 'General Physics II', 4, 'S', [['PHYS 114']], [], { lab: true, desc: 'Electricity, magnetism and optics.' });
// Psychology
c('PSYC 101', 'General Psychology', 3, 'FS', [], ['SS'], { desc: 'Survey of the science of mind and behavior.' });
c('PSYC 210', 'Statistical Principles of Psychological Research', 3, 'FS', [['PSYC 101']], [], { desc: 'Statistics for behavioral research.' });
c('PSYC 270', 'Research Methods in Psychology', 4, 'FS', [['PSYC 101'], ['PSYC 210']], [], { desc: 'Designing, running and reporting studies.' });
c('PSYC 220', 'Cognitive Psychology', 3, 'FS', [['PSYC 101']], [], { desc: 'Attention, memory, language and reasoning.' });
c('PSYC 230', 'Developmental Psychology', 3, 'FS', [['PSYC 101']], [], { desc: 'Change across the lifespan.' });
c('PSYC 245', 'Abnormal Psychology', 3, 'FS', [['PSYC 101']], [], { desc: 'Causes and treatment of psychological disorders.' });
c('PSYC 250', 'Social Psychology', 3, 'FS', [['PSYC 101']], [], { desc: 'How people think about and affect one another.' });
c('PSYC 260', 'Behavioral Neuroscience', 3, 'FS', [['PSYC 101']], [], { desc: 'The brain and behavior.' });
c('PSYC 310', 'Personality Psychology', 3, 'S', [['PSYC 270']], [], { abroad: true, desc: 'Theories and measurement of individual differences.' });
c('PSYC 330', 'Psychology of Emotion', 3, 'F', [['PSYC 270']], [], { abroad: true, desc: 'Emotion across biology, culture and development.' });
c('PSYC 345', 'Health Psychology', 3, 'FS', [['PSYC 270']], [], { abroad: true, desc: 'Behavior, stress and health outcomes.' });
c('PSYC 410', 'Psychopharmacology', 3, 'F', [['PSYC 260']], [], { desc: 'How drugs act on the nervous system.' });
// Economics
c('ECON 101', 'Introduction to Economics', 4, 'FS', [], ['SS'], { desc: 'Micro and macro foundations.' });
c('ECON 400', 'Intermediate Microeconomic Theory', 3, 'FS', [['ECON 101'], ['MATH 231']], [], { desc: 'Consumer and firm choice, markets and welfare.' });
c('ECON 410', 'Intermediate Macroeconomic Theory', 3, 'FS', [['ECON 101'], ['MATH 231']], [], { desc: 'Growth, cycles, unemployment and policy.' });
c('ECON 468', 'Introduction to Econometrics', 3, 'S', [['ECON 400'], ['STOR 155']], [], { desc: 'Regression and causal inference for economic data.' });
c('ECON 325', 'Money and Banking', 3, 'F', [['ECON 101']], [], { abroad: true, desc: 'Financial systems and central banking.' });
c('ECON 345', 'Labor Economics', 3, 'S', [['ECON 101']], [], { abroad: true, desc: 'Wages, employment and human capital.' });
c('ECON 370', 'Economic Development', 3, 'FS', [['ECON 101']], [], { abroad: true, desc: 'Growth and poverty in low-income economies.' });
c('ECON 440', 'Game Theory', 3, 'F', [['ECON 400']], [], { desc: 'Strategic interaction and equilibrium.' });
// General education
c('ENGL 105', 'English Composition and Rhetoric', 3, 'FS', [], ['WRIT'], { desc: 'Writing and argument at the college level.' });
c('PHIL 101', 'Introduction to Philosophy', 3, 'FS', [], ['HUM'], { desc: 'Knowledge, mind, ethics and the good life.' });
c('HIST 128', 'American History Since 1865', 3, 'FS', [], ['HUM'], { desc: 'Reconstruction to the present.' });
c('CLAS 131', 'Greek and Roman Mythology', 3, 'FS', [], ['HUM'], { desc: 'Myth in the ancient world and after.' });
c('RELI 125', 'Introduction to World Religions', 3, 'FS', [], ['HUM'], { desc: 'Major traditions and how to study them.' });
c('MUSC 121', 'Introduction to Music', 3, 'FS', [], ['ARTS'], { desc: 'Listening and history, no experience needed.' });
c('DRAM 116', 'Introduction to Theatre', 3, 'FS', [], ['ARTS'], { desc: 'Theatre as an art and a practice.' });
c('ARTH 151', 'Introduction to Art History', 3, 'FS', [], ['ARTS'], { desc: 'Looking at art, from antiquity to now.' });
c('SOCI 101', 'Sociological Perspectives', 3, 'FS', [], ['SS'], { desc: 'Groups, institutions and inequality.' });
c('ANTH 102', 'Introduction to Cultural Anthropology', 3, 'FS', [], ['SS', 'GLOBAL'], { desc: 'Culture and difference around the world.' });
c('GEOG 120', 'Human Geography', 3, 'FS', [], ['GLOBAL'], { desc: 'Places, migration, cities and global change.' });
c('ASIA 153', 'Introduction to East Asian Cultures', 3, 'FS', [], ['GLOBAL'], { desc: 'China, Korea and Japan through text and image.' });
c('EXSS 101', 'Fitness Fundamentals', 1, 'FS', [], ['FIT'], { desc: 'Conditioning and wellness basics.' });
c('EXSS 144', 'Strength Training', 1, 'FS', [], ['FIT'], { desc: 'Lifting technique and programming.' });

/* ---------- majors ---------- */
// group: { name, all:[ids] } or { name, pick:n, from:[ids] } or { name, pick:n, tag }
export const MAJORS = {
  CS: { name: 'Computer Science', short: 'CS', degree: 'BS', groups: [
    { name: 'Programming core', all: ['COMP 110', 'COMP 210', 'COMP 283', 'COMP 301', 'COMP 311', 'COMP 455'] },
    { name: 'Math and statistics', all: ['MATH 231', 'MATH 232', 'MATH 233', 'MATH 347', 'STOR 435'] },
    { name: 'Advanced electives', pick: 3, from: ['COMP 421', 'COMP 426', 'COMP 431', 'COMP 433', 'COMP 475', 'COMP 486', 'COMP 562'] },
  ] },
  BIOL: { name: 'Biology', short: 'BIOL', degree: 'BS', groups: [
    { name: 'Biology core', all: ['BIOL 101', 'BIOL 201', 'BIOL 202', 'BIOL 205'] },
    { name: 'Chemistry', all: ['CHEM 101', 'CHEM 102', 'CHEM 261', 'CHEM 262'] },
    { name: 'Physics and quantitative', all: ['PHYS 114', 'PHYS 115', 'MATH 231', 'STOR 155'] },
    { name: 'Biology electives', pick: 3, from: ['BIOL 311', 'BIOL 345', 'BIOL 360', 'BIOL 420'] },
  ] },
  PSYC: { name: 'Psychology', short: 'PSYC', degree: 'BS', groups: [
    { name: 'Foundations', all: ['PSYC 101', 'PSYC 210', 'PSYC 270'] },
    { name: 'Content areas', pick: 2, from: ['PSYC 220', 'PSYC 230', 'PSYC 245', 'PSYC 250', 'PSYC 260'] },
    { name: 'Advanced electives', pick: 3, from: ['PSYC 310', 'PSYC 330', 'PSYC 345', 'PSYC 410'] },
  ] },
  ECON: { name: 'Economics', short: 'ECON', degree: 'BA', groups: [
    { name: 'Economics core', all: ['ECON 101', 'ECON 400', 'ECON 410', 'ECON 468'] },
    { name: 'Quantitative', all: ['MATH 231', 'STOR 155'] },
    { name: 'Electives', pick: 2, from: ['ECON 325', 'ECON 345', 'ECON 370', 'ECON 440'] },
  ] },
};
export const GENED = { name: 'General education', short: 'Gen ed', groups: [
  { name: 'Writing', all: ['ENGL 105'] },
  { name: 'Humanities', pick: 1, tag: 'HUM' },
  { name: 'Fine arts', pick: 1, tag: 'ARTS' },
  { name: 'Social science', pick: 1, tag: 'SS' },
  { name: 'Global', pick: 1, tag: 'GLOBAL' },
  { name: 'Lifetime fitness', pick: 1, tag: 'FIT' },
] };
export const DEGREE_CREDITS = 120;
export const groupFrom = (g) => g.from || Object.values(COURSES).filter((x) => x.tags.includes(g.tag)).map((x) => x.id);

/* ---------- sections (projected from past patterns) ---------- */
const ROOMS = ['Hanes', 'Phillips', 'Murphey', 'Gardner', 'Peabody', 'Greenlaw', 'Davis'];
const MWF = [480, 545, 610, 675, 740, 805, 870, 935];
const TR = [480, 570, 660, 750, 840, 930];
export function sectionsFor(id, term) {
  const co = COURSES[id];
  if (!co || !co.terms.includes(term.slice(-1))) return [];
  const r = rng(hash(id + term));
  const n = co.level >= 4 ? 2 + Math.floor(r() * 2) : 3 + Math.floor(r() * 2);
  const used = new Set();
  const out = [];
  for (let i = 0; i < n; i++) {
    let pat, start, tries = 0;
    do {
      pat = r() < 0.55 ? 'MWF' : 'TR';
      start = (pat === 'MWF' ? MWF : TR)[Math.floor(r() * (pat === 'MWF' ? MWF.length : TR.length))];
    } while (used.has(pat + start) && ++tries < 30);
    used.add(pat + start);
    const days = pat === 'MWF' ? ['M', 'W', 'F'] : ['T', 'R'];
    const meetings = [{ days, start, end: start + (pat === 'MWF' ? 50 : 75) }];
    if (co.lab) {
      const labDays = pat === 'MWF' ? ['T', 'R'] : ['M', 'W', 'F'];
      const ld = labDays[Math.floor(r() * labDays.length)];
      const ls = r() < 0.5 ? 780 : 840;
      meetings.push({ days: [ld], start: ls, end: ls + 110, lab: true });
    }
    const prof = co.profs[(i + Math.floor(r() * 3)) % co.profs.length];
    const open = r() < 0.18 ? 0 : 3 + Math.floor(r() * 26);
    const h = hash(`${id}${term}${i}`), cap = open + 2 + (h % 14);
    out.push({ id: `${id}.${term}.${i + 1}`, num: String(i + 1).padStart(3, '0'), course: id, term, prof, meetings, open, cap, room: `${ROOMS[h % ROOMS.length]} ${100 + ((h >> 3) % 300)}` });
  }
  return out;
}
export const seatText = (s) => (s.open > 0 ? `${s.open} of ${s.cap} seats open` : 'Full');
export const fmtTime = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')}`; };
export const fmtRange = (m) => `${fmtTime(m.start)}–${fmtTime(m.end)}${m.end >= 720 && m.start < 720 ? '' : ''}`;
export const meetingText = (s) => s.meetings.filter((m) => !m.lab).map((m) => `${m.days.join('')} ${fmtRange(m)}`).join('; ') + (s.meetings.some((m) => m.lab) ? ' + lab' : '');
export const courseRating = (id) => {
  const co = COURSES[id];
  if (!co) return 0;
  return co.profs.reduce((a, p) => a + PROFS[p].rating, 0) / co.profs.length;
};

/* ---------- sample students (stand-ins for a parsed Tar Heel Tracker) ---------- */
export const STUDENTS = {
  maya: {
    id: 'maya', name: 'Maya Chen', year: 'Sophomore', entered: '2025F', currentTerm: '2026F', gradTerm: '2029S',
    majors: ['CS', 'ECON'], abroadTerms: ['2028S'], abroadPlace: 'Copenhagen, Denmark', maxCredits: 17,
    blurb: 'Sophomore double-majoring in CS and Economics. Spending spring of junior year abroad, so the classes that can only be taken on campus have to fit around it.',
    completed: [
      { id: 'ENGL 105', term: '2025F', source: 'AP', credits: 3 }, { id: 'MATH 231', term: '2025F', source: 'AP', credits: 4 },
      { id: 'COMP 110', term: '2025F', source: 'UNC' }, { id: 'MATH 232', term: '2025F', source: 'UNC' }, { id: 'PSYC 101', term: '2025F', source: 'UNC' },
      { id: 'EXSS 101', term: '2025F', source: 'UNC' }, { id: 'PHIL 101', term: '2025F', source: 'UNC' },
      { id: 'COMP 210', term: '2026S', source: 'UNC' }, { id: 'MATH 233', term: '2026S', source: 'UNC' },
      { id: 'STOR 155', term: '2026S', source: 'UNC' }, { id: 'ARTH 151', term: '2026S', source: 'UNC' },
    ],
    inProgress: ['COMP 283', 'COMP 301', 'MATH 347', 'STOR 435', 'HIST 128'],
    transfers: [
      { from: 'AP English Language (score 5)', to: 'ENGL 105', credits: 3, status: 'applied' },
      { from: 'AP Calculus BC (score 5)', to: 'MATH 231', credits: 4, status: 'applied' },
    ],
  },
  jordan: {
    id: 'jordan', name: 'Jordan Reyes', year: 'First-year', entered: '2026F', currentTerm: '2026F', gradTerm: '2030S',
    majors: ['BIOL', 'PSYC'], abroadTerms: ['2028F'], abroadPlace: 'Madrid, Spain', maxCredits: 16,
    blurb: 'First-year coming in with AP and community-college credit, but not all of it counted. One course is still under review, which changes what the plan should include. Plans to study abroad in Madrid fall of junior year.',
    completed: [
      { id: 'BIOL 101', term: '2026F', source: 'AP', credits: 4 }, { id: 'PSYC 101', term: '2026F', source: 'AP', credits: 3 },
      { id: 'ENGL 105', term: '2026F', source: 'Transfer', credits: 3 },
    ],
    inProgress: ['BIOL 201', 'MATH 231', 'PSYC 210', 'HIST 128'],
    transfers: [
      { from: 'AP Biology (score 5)', to: 'BIOL 101', credits: 4, status: 'applied' },
      { from: 'AP Psychology (score 5)', to: 'PSYC 101', credits: 3, status: 'applied' },
      { from: 'Wake Tech CC · ENG 111', to: 'ENGL 105', credits: 3, status: 'applied' },
      { from: 'Wake Tech CC · MAT 171 Precalculus', to: null, credits: 3, status: 'elective', note: 'No UNC equivalent. Counts as general elective credit.' },
      { from: 'Wake Tech CC · CHM 151 General Chemistry I', to: 'CHEM 101', credits: 4, status: 'pending', note: 'Equivalency under review by Chemistry.' },
      { from: 'AP Calculus AB (score 3)', to: 'MATH 231', credits: 0, status: 'denied', note: 'Score below the department minimum.' },
    ],
  },
};
