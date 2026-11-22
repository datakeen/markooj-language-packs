// Markooj language packs: reads one pack's source folder (format 2), checks it, and compiles it.
// Copyright (C) 2026 Ahmed Bilal and contributors. AGPL-3.0-or-later.
//
//   loadPack(dir, report)            → model (everything read and checked; problems go into report)
//   compilePack(model, extra)        → {files: {name: Buffer}, manifestBase, counts}
//
// See docs/FORMAT.md for the files and their columns, the optional sources/ folder (outside word lists such as
// the CLE Urdu list) and similar.tsv (letters that sound or look alike).
'use strict';
const fs = require('fs');
const path = require('path');
const { parseTsv, rowObject } = require('./tsv');

// ---------------------------------------------------------------- vocabulary
const POS = ['noun-m', 'noun-f', 'noun', 'verb', 'adj', 'adv', 'pron', 'postp', 'prep', 'conj', 'part', 'num', 'name', 'intj', 'other'];
const STATUS = ['seed', 'checked'];
const CATEGORIES = ['correctness', 'punctuation', 'style', 'clarity'];
const TYPES = ['text', 'word', 'regex'];
const DIGITS = ['urdu', 'arabic', 'persian', 'latin'];
const MODES = ['near-miss', 'full', 'off'];
const CODE_RE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/;
const VERSION_RE = /^\d+\.\d+\.\d+$/;
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

const COLUMNS = {
  'words.tsv': { required: ['word'], known: ['word', 'aarab', 'roman', 'freq', 'pos', 'meaning', 'status', 'note'] },
  'rules.tsv': { required: ['id', 'category', 'type', 'find', 'message'], known: ['id', 'category', 'type', 'find', 'replace', 'message', 'why', 'wrong', 'right', 'safe'] },
  'confusables.tsv': { required: ['wrong', 'right'], known: ['wrong', 'right', 'why', 'example_wrong', 'example_right'] },
  'style.tsv': { required: ['phrase'], known: ['phrase', 'better', 'why'] },
  'roman.tsv': { required: ['roman', 'letters'], known: ['roman', 'letters', 'note'] },
  'similar.tsv': { required: ['group', 'kind'], known: ['group', 'kind', 'note'] },
};
const PACK_KEYS = ['code', 'name', 'nativeName', 'region', 'dir', 'version', 'font', 'digits', 'spelling', 'clitics', 'maintainers',
  'license', 'sources', 'downloads', 'hunspell', 'licenseFiles', 'script', 'note', 'description', 'phrases', '$comment'];
const SIMILAR_KINDS = ['sound', 'shape'];

// Outside word lists in packs/<code>/sources/*.json (see docs/FORMAT.md, "Source word lists")
const SOURCE_KEYS = ['id', 'name', 'by', 'license', 'url', 'download', 'file', 'columns', 'credit', 'note', '$comment'];
// licenses a source may have: the text that ships in the zip's licenses/ folder (from the repository's licenses/)
const SOURCE_LICENSES = {
  'GPL-3.0': 'GPL-3.0.txt', 'GPL-3.0-only': 'GPL-3.0.txt', 'GPL-3.0-or-later': 'GPL-3.0.txt',
  'AGPL-3.0-or-later': 'AGPL-3.0.txt', 'Apache-2.0': 'Apache-2.0.txt', 'CC-BY-SA-4.0': 'CC-BY-SA-4.0.txt',
};
/** How common a word is (1–5) from how often it appears in a source list */
const freqFromCount = n => (n >= 10000 ? 5 : n >= 1000 ? 4 : n >= 100 ? 3 : n >= 10 ? 2 : 1);

// Fonts Markooj bundles, and the license text that goes with each
const FONT_LICENSES = {
  'Noto Nastaliq Urdu': 'fonts/OFL-NotoNastaliqUrdu.txt',
  'Noto Naskh Arabic': 'fonts/OFL-NotoNaskhArabic.txt',
  Vazirmatn: 'fonts/OFL-Vazirmatn.txt',
};

// Arabic-script vowel marks and other harakat (not the madda U+0653 or the hamza marks U+0654/U+0655,
// which are part of a letter: NFD splits \u0622 into \u0627 + U+0653)
const HARAKAT_RE = /[\u0610-\u061A\u064B-\u0652\u0656-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u08D3-\u08E1\u08E3-\u08FF]/g;
const BIDI_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C]/g;
const HAS_BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C]/;
const ZW = '\u200C\u200D';

// ---------------------------------------------------------------- helpers
const q = s => `'${s}'`;
const nfc = s => String(s).normalize('NFC');
const stripHarakat = s => nfc(String(s).normalize('NFD').replace(HARAKAT_RE, ''));
// (no \- here: with the u flag, only syntax characters may be escaped outside a [class])
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
/** \u200C or \u{200C} written in a cell becomes the character (for invisible letters such as the half space) */
const decodeEscapes = s => String(s).replace(/\\u\{([0-9a-fA-F]{1,6})\}|\\u([0-9a-fA-F]{4})/g, (_, a, b) => String.fromCodePoint(parseInt(a || b, 16)));
const splitBar = s => String(s || '').split('|').map(x => x.trim()).filter(Boolean);
// Letters, marks and digits of the Arabic script (not its punctuation ، ؛ ؟ ۔ ٪ ﴾ ﴿), Latin word characters and the joiners.
// Written as plain ranges on purpose: a class with \p{L} costs about 1 ms to compile in V8, and Markooj compiles
// every pack rule while checking, so explicit ranges keep hundreds of whole-word rules cheap.
const BOUND = '\\w\\u00C0-\\u024F\\u0610-\\u061A\\u0620-\\u0669\\u066E-\\u06D3\\u06D5-\\u06FF\\u0750-\\u077F\\u0870-\\u089F\\u08A0-\\u08FF\\uFB50-\\uFD3D\\uFD40-\\uFDFF\\uFE70-\\uFEFC\\u200C\\u200D';
/** whole-word pattern: no letter, mark, digit or joiner right before or after */
const wholeWord = lit => `(?<![${BOUND}])${escapeRegex(lit)}(?![${BOUND}])`;

/** The scripts of the letters in a string, e.g. Set{'Arabic','Latin'} */
function scriptsOf(s) {
  const out = new Set();
  for (const ch of s) {
    if (!/\p{L}/u.test(ch)) continue;
    if (/\p{Script=Arabic}/u.test(ch)) out.add('Arabic');
    else if (/\p{Script=Latin}/u.test(ch)) out.add('Latin');
    else if (/\p{Script=Devanagari}/u.test(ch)) out.add('Devanagari');
    else if (/\p{Script=Gurmukhi}/u.test(ch)) out.add('Gurmukhi');
    else if (/\p{Script=Cyrillic}/u.test(ch)) out.add('Cyrillic');
    else if (/\p{Script=Greek}/u.test(ch)) out.add('Greek');
    else out.add('other');
  }
  return out;
}

// ---------------------------------------------------------------- reading
function readTsv(dir, name, rel, report) {
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) return null;
  const shown = `${rel}/${name}`;
  const t = parseTsv(fs.readFileSync(file));
  for (const p of t.problems) report.add(p.level, shown, p.line, p.message);
  const spec = COLUMNS[name];
  if (!t.header.length) { report.warn(shown, 0, 'this file is empty. Add a header row with the column names first.'); return { shown, rows: [] }; }
  for (const c of spec.required) if (!t.header.includes(c)) report.error(shown, 1, `the header row has no ${q(c)} column. The columns are: ${spec.known.join(', ')} (separated by Tabs).`);
  t.header.forEach((h, i) => {
    if (!h) report.warn(shown, 1, `column ${i + 1} has no name in the header row, so it is ignored.`);
    else if (!spec.known.includes(h)) report.warn(shown, 1, `the column ${q(h)} is not one Markooj knows, so it is ignored. Known columns: ${spec.known.join(', ')}.`);
  });
  const seen = new Set();
  t.header.forEach(h => { if (h && seen.has(h)) report.error(shown, 1, `the column ${q(h)} appears twice in the header row.`); seen.add(h); });
  const rows = [];
  for (const r of t.rows) {
    if (r.extra) report.error(shown, r.line, `this row has ${r.cells.length} cells but the header has ${t.header.length} columns. A Tab inside a cell is the usual cause.`, 'too many cells');
    const o = rowObject(t.header, r);
    for (const k of Object.keys(o)) {
      let v = o[k];
      if (HAS_BIDI.test(v)) { v = v.replace(BIDI_RE, ''); report.warn(shown, r.line, `the ${q(k)} cell has an invisible direction mark (often copied from a web page). The build removes it.`, 'direction marks'); }
      if (v !== nfc(v)) { report.warn(shown, r.line, `the ${q(k)} cell is not in the standard Unicode form (NFC), for example marks typed in a different order. The build fixes it; saving it fixed keeps search exact.`, 'not NFC'); v = nfc(v); }
      o[k] = v;
    }
    o.$line = r.line;
    rows.push(o);
  }
  return { shown, rows };
}

function readPackJson(dir, rel, report) {
  const shown = `${rel}/pack.json`;
  const file = path.join(dir, 'pack.json');
  if (!fs.existsSync(file)) { report.error(shown, 0, 'this pack has no pack.json, so Markooj does not know its name, direction or version.'); return null; }
  let o;
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  try { o = JSON.parse(text); } catch (e) {
    const m = /position (\d+)/.exec(e.message); const line = m ? text.slice(0, Number(m[1])).split('\n').length : 0;
    report.error(shown, line, `pack.json could not be read (${e.message}). A missing comma or quote mark is the usual cause.`);
    return null;
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) { report.error(shown, 0, 'pack.json must be one { … } object.'); return null; }
  for (const k of Object.keys(o)) if (!PACK_KEYS.includes(k)) report.warn(shown, 0, `the field ${q(k)} is not one Markooj knows, so it is ignored.`);
  const folder = path.basename(dir);
  const p = {};
  p.code = String(o.code || '');
  if (!CODE_RE.test(p.code)) report.error(shown, 0, `the code ${q(p.code)} is not a language code (two or three small letters, such as ur, ar or pnb).`);
  else if (p.code !== folder) report.error(shown, 0, `the code is ${q(p.code)} but the folder is called ${q(folder)}. They must be the same.`);
  for (const k of ['name', 'nativeName']) {
    if (typeof o[k] !== 'string' || !o[k].trim()) report.error(shown, 0, `${k} is missing. It is the language's name${k === 'nativeName' ? ' in its own script' : ' in English'}.`);
    p[k] = String(o[k] || '').trim();
  }
  p.region = typeof o.region === 'string' ? o.region.trim() : '';
  if (!p.region) report.warn(shown, 0, 'region is empty. Say where this form of the language is used, for example "Pakistan".');
  p.dir = o.dir;
  if (p.dir !== 'rtl' && p.dir !== 'ltr') report.error(shown, 0, `dir must be "rtl" (right to left) or "ltr" (left to right), found ${q(o.dir)}.`);
  p.version = String(o.version || '');
  if (!VERSION_RE.test(p.version)) report.error(shown, 0, `version must look like 2.0.0 (three numbers with dots), found ${q(p.version)}.`);
  // font
  let font = o.font;
  if (typeof font === 'string') font = { family: font };
  if (font != null && (typeof font !== 'object' || typeof font.family !== 'string' || !font.family.trim())) { report.error(shown, 0, 'font must be like {"family": "Noto Nastaliq Urdu", "bundled": true}.'); font = null; }
  if (font) {
    font = { family: font.family.trim(), bundled: font.bundled !== false, ...(typeof font.lineHeight === 'number' ? { lineHeight: font.lineHeight } : {}) };
    if (font.bundled && !FONT_LICENSES[font.family]) report.error(shown, 0, `the font ${q(font.family)} is marked as bundled, but Markooj bundles only: ${Object.keys(FONT_LICENSES).join(', ')}. Set "bundled": false for a font people install themselves.`);
    if (font.bundled && FONT_LICENSES[font.family]) font.license = 'OFL-1.1';
  }
  p.font = font || null;
  p.digits = o.digits == null ? 'latin' : String(o.digits);
  if (o.digits == null) report.warn(shown, 0, `digits is not set, so "latin" is used. Choose one of: ${DIGITS.join(', ')}.`);
  else if (!DIGITS.includes(p.digits)) report.error(shown, 0, `digits must be one of ${DIGITS.join(', ')}, found ${q(o.digits)}.`);
  const mode = o.spelling && typeof o.spelling === 'object' ? o.spelling.mode : o.spelling;
  p.spellingMode = mode == null ? 'near-miss' : String(mode);
  if (!MODES.includes(p.spellingMode)) report.error(shown, 0, `spelling.mode must be one of ${MODES.join(', ')}, found ${q(mode)}.`);
  // clitics
  const cl = o.clitics || {};
  p.clitics = { prefix: [], suffix: [] };
  for (const [k, alias] of [['prefix', 'prefixes'], ['suffix', 'suffixes']]) {
    const v = cl[k] != null ? cl[k] : cl[alias];
    if (v == null) continue;
    if (!Array.isArray(v) || v.some(x => typeof x !== 'string' || !x.trim())) { report.error(shown, 0, `clitics.${k} must be a list of letters, like ["و", "ال"].`); continue; }
    p.clitics[k] = [...new Set(v.map(x => nfc(x.trim())))];
    // Markooj refuses a pack whose clitic lists are longer (main-langpacks.js checkClitics)
    if (p.clitics[k].length > 400 || p.clitics[k].some(x => x.length > 12)) report.error(shown, 0, `clitics.${k} may have at most 400 entries of at most 12 letters each.`);
  }
  p.maintainers = Array.isArray(o.maintainers) ? o.maintainers.map(String) : [];
  p.script = typeof o.script === 'string' ? o.script : p.dir === 'rtl' ? 'Arabic' : 'Latin';
  p.license = typeof o.license === 'string' && o.license.trim() ? o.license.trim() : null;
  p.note = typeof o.note === 'string' ? o.note : null;
  if (o.phrases != null && typeof o.phrases !== 'boolean') report.error(shown, 0, `phrases must be true (ship the phrases of the source lists as phrases.json) or false, found ${q(o.phrases)}.`);
  p.phrases = o.phrases === true;
  // outside sources (a large word list downloaded at build time)
  p.sources = [];
  if (o.sources != null) {
    if (!Array.isArray(o.sources)) report.error(shown, 0, 'sources must be a list of {"what", "license", "url"}.');
    else for (const s of o.sources) {
      if (!s || typeof s.what !== 'string' || typeof s.license !== 'string') { report.error(shown, 0, 'every entry in sources needs "what" and "license" (and usually "url").'); continue; }
      p.sources.push({ what: s.what, license: s.license, ...(s.url ? { url: String(s.url) } : {}) });
    }
  }
  p.downloads = [];
  if (o.downloads != null) {
    if (!Array.isArray(o.downloads)) report.error(shown, 0, 'downloads must be a list of {"name", "url", "sha256", "license"}.');
    else for (const d of o.downloads) {
      if (!d || typeof d.name !== 'string' || !/^[\w.-]+$/.test(d.name) || typeof d.url !== 'string' || !/^https:\/\//.test(d.url)) { report.error(shown, 0, 'every download needs a plain file "name" and an https "url".'); continue; }
      if (d.sha256 != null && !/^[0-9a-f]{64}$/i.test(d.sha256)) report.error(shown, 0, `the sha256 of the download ${q(d.name)} is not 64 hexadecimal characters.`);
      p.downloads.push({ name: d.name, url: d.url, sha256: d.sha256 ? d.sha256.toLowerCase() : null, license: d.license || '', what: d.what || d.name });
    }
  }
  p.hunspell = null;
  if (o.hunspell != null) {
    const h = o.hunspell;
    const names = p.downloads.map(d => d.name);
    if (!h || typeof h.aff !== 'string' || typeof h.dic !== 'string') report.error(shown, 0, 'hunspell must be like {"aff": "index.aff", "dic": "index.dic"}, naming two downloads.');
    else if (!names.includes(h.aff) || !names.includes(h.dic)) report.error(shown, 0, `hunspell names ${q(h.aff)} and ${q(h.dic)}, which must both be listed in downloads.`);
    else p.hunspell = { aff: h.aff, dic: h.dic };
  }
  p.licenseFiles = {};
  if (o.licenseFiles != null) {
    if (typeof o.licenseFiles !== 'object' || Array.isArray(o.licenseFiles)) report.error(shown, 0, 'licenseFiles must be like {"Apache-2.0.txt": "licenses/Apache-2.0.txt", "word-list-NOTICE.txt": "download:license"}.');
    else for (const [k, v] of Object.entries(o.licenseFiles)) {
      if (!/^[\w.-]+$/.test(k) || typeof v !== 'string') { report.error(shown, 0, `licenseFiles: ${q(k)} must be a plain file name with a text source.`); continue; }
      if (v.startsWith('download:') && !p.downloads.find(d => d.name === v.slice(9))) report.error(shown, 0, `licenseFiles: ${q(v)} names a download that is not listed in downloads.`);
      p.licenseFiles[k] = v;
    }
  }
  return p;
}

// ---------------------------------------------------------------- checking each file
function checkWordCell(p, shown, line, col, value, report, { allowSpace = true } = {}) {
  const scripts = scriptsOf(value);
  if (scripts.size > 1) { report.error(shown, line, `the ${col} ${q(value)} mixes ${[...scripts].join(' and ')} letters inside one word. Type it again in one script.`, 'mixed scripts'); return false; }
  if (scripts.size === 1 && !scripts.has(p.script)) { report.error(shown, line, `the ${col} ${q(value)} is written in ${[...scripts][0]} letters, but this pack is for ${p.script} script.`, 'wrong script'); return false; }
  if (!scripts.size) { report.error(shown, line, `the ${col} ${q(value)} has no letters.`, 'no letters'); return false; }
  const bad = [...value].filter(ch => !/[\p{L}\p{M}]/u.test(ch) && !ZW.includes(ch) && !(allowSpace && ch === ' ') && ch !== "'" && ch !== '-' && ch !== 'ـ');
  if (bad.length) { report.error(shown, line, `the ${col} ${q(value)} contains ${bad.map(c => c === '\t' ? 'a Tab' : q(c)).join(', ')}, which is not a letter. Words have letters only.`, 'not a letter'); return false; }
  return true;
}

function checkWords(p, t, report) {
  const out = []; const seen = new Map();
  for (const o of t.rows) {
    const L = o.$line;
    const word = o.word;
    if (!word) { if (Object.values(o).some(v => typeof v === 'string' && v)) report.error(t.shown, L, 'the word column is empty, but other cells on this row are filled.', 'empty word'); continue; }
    if (!checkWordCell(p, t.shown, L, 'word', word, report)) continue;
    if (word.length > 64) { report.error(t.shown, L, `${q(word)} is longer than 64 characters. Markooj does not accept longer words.`, 'too long'); continue; }
    if (/\s/.test(word)) report.warn(t.shown, L, `${q(word)} has a space. Phrases are fine in the word list, but the spelling checker looks at single words only.`, 'phrases');
    if (p.script === 'Arabic' && word.replace(HARAKAT_RE, '') !== word) report.warn(t.shown, L, `the word ${q(word)} has aarab marks. Put the plain word in the word column and the marked form in the aarab column.`, 'marks in word');
    const plain = p.script === 'Arabic' ? stripHarakat(word) : word;
    let aarab = o.aarab || '';
    if (aarab) {
      if (checkWordCell(p, t.shown, L, 'aarab', aarab, report)) {
        if (stripHarakat(aarab) !== plain) report.error(t.shown, L, `the aarab ${q(aarab)} is not the same word as ${q(word)} once its marks are taken away (it reads ${q(stripHarakat(aarab))}).`, 'aarab differs');
        else if (aarab === plain) aarab = '';
      } else aarab = '';
    }
    let roman = [];
    if (o.roman) {
      roman = splitBar(o.roman);
      for (const r of roman) {
        if (r !== r.toLowerCase()) report.warn(t.shown, L, `the roman spelling ${q(r)} has capital letters; it is used in small letters.`, 'roman capitals');
        if (!/^[a-z0-9'’\- ]+$/.test(r.toLowerCase())) report.error(t.shown, L, `the roman column must use the Latin letters a to z (several spellings separated by |), found ${q(r)}.`, 'roman letters');
      }
      roman = [...new Set(roman.map(r => r.toLowerCase()))];
      // the limits Markooj checks when it installs a pack (main-langpacks.js checkLexicon)
      if (roman.length > 16 || roman.some(r => r.length > 64)) report.error(t.shown, L, `the roman column may have at most 16 spellings of at most 64 letters each.`, 'roman too long');
    }
    let freq = 3;
    if (o.freq === undefined || o.freq === '') report.warn(t.shown, L, 'the freq column is empty, so 3 is used. Fill in 1 (rare) to 5 (very common).', 'empty freq');
    else if (!/^[1-5]$/.test(o.freq)) report.error(t.shown, L, `the freq column must be a number from 1 to 5, found ${q(o.freq)}.`, 'bad freq');
    else freq = Number(o.freq);
    let pos = '';
    if (o.pos) {
      const parts = splitBar(o.pos.toLowerCase());
      const bad = parts.filter(x => !POS.includes(x));
      if (bad.length) report.error(t.shown, L, `the pos column must be one of ${POS.join(', ')} (or several separated by |), found ${q(o.pos)}.`, 'bad pos');
      else pos = parts.join('|');
    }
    const status = (o.status || 'seed').toLowerCase();
    if (!STATUS.includes(status)) report.error(t.shown, L, `the status column must be "seed" (not yet checked) or "checked", found ${q(o.status)}.`, 'bad status');
    const key = plain + '\t' + (aarab || '');
    if (seen.has(key)) { report.error(t.shown, L, `${q(word)}${aarab ? ' (' + aarab + ')' : ''} is already on line ${seen.get(key)}. Remove one of the two rows.`, 'duplicates'); continue; }
    seen.set(key, L);
    out.push({ word: plain, aarab, roman, freq, pos, status, line: L });
  }
  // the same word without aarab next to marked readings: fine, but tell when one row has no aarab and another has
  return out;
}

function checkRoman(p, t, report) {
  const out = []; const seen = new Map();
  for (const o of t.rows) {
    const L = o.$line;
    const roman = (o.roman || '').toLowerCase();
    if (!roman) { report.error(t.shown, L, 'the roman column is empty.', 'empty roman'); continue; }
    if (!/^[a-z0-9'’\-]+$/.test(roman)) { report.error(t.shown, L, `the roman column must be Latin letters a to z (or ' and -), found ${q(o.roman)}.`, 'roman letters'); continue; }
    if (roman.length > 16) { report.error(t.shown, L, `${q(roman)} is longer than 16 letters. Markooj does not accept longer Roman keys.`, 'roman too long'); continue; }
    const letters = splitBar(o.letters);
    if (!letters.length) { report.error(t.shown, L, `${q(roman)} has no letters. Write one or more letters, separated by |, most likely first.`, 'empty letters'); continue; }
    if (letters.length > 32 || letters.some(l => l.length > 16)) { report.error(t.shown, L, `${q(roman)} may stand for at most 32 letter groups of at most 16 characters each.`, 'letters too long'); continue; }
    let ok = true;
    for (const l of letters) {
      const s = scriptsOf(l);
      if ([...s].some(x => x !== p.script)) { report.error(t.shown, L, `the letters column must be in ${p.script} script, found ${q(l)}.`, 'letters script'); ok = false; }
    }
    if (!ok) continue;
    if (seen.has(roman)) { report.error(t.shown, L, `${q(roman)} is already on line ${seen.get(roman)}. Put all its letters on one row, separated by |.`, 'duplicates'); continue; }
    seen.set(roman, L);
    out.push({ roman, letters: [...new Set(letters)], note: o.note || '', line: L });
  }
  return out;
}

/** similar.tsv: letters that sound alike or look alike, used to rank spelling suggestions */
function checkSimilar(p, t, report) {
  const out = []; const seen = new Map();
  for (const o of t.rows) {
    const L = o.$line;
    if (!o.group) { if (o.kind || o.note) report.error(t.shown, L, 'the group column is empty. Write the letters, separated by spaces.', 'empty group'); continue; }
    const kind = (o.kind || '').toLowerCase();
    if (!SIMILAR_KINDS.includes(kind)) { report.error(t.shown, L, `the kind column must be sound (letters that sound alike) or shape (letters that look alike), found ${q(o.kind)}.`, 'bad kind'); continue; }
    const letters = o.group.split(/\s+/).filter(Boolean);
    const bad = letters.find(l => [...l].length !== 1 || !/\p{L}/u.test(l));
    if (bad) { report.error(t.shown, L, `the group ${q(o.group)} has ${q(bad)}, which is not one letter. Write single letters separated by spaces.`, 'not a letter'); continue; }
    const other = letters.find(l => !scriptsOf(l).has(p.script));
    if (other) { report.error(t.shown, L, `${q(other)} is not a letter of ${p.script} script.`, 'letters script'); continue; }
    const uniq = [...new Set(letters)];
    if (uniq.length !== letters.length) { report.error(t.shown, L, `the group ${q(o.group)} has the same letter twice.`, 'duplicates'); continue; }
    if (uniq.length < 2 || uniq.length > 32) { report.error(t.shown, L, `a group needs 2 to 32 letters, found ${uniq.length}.`, 'group size'); continue; }
    const key = kind + '\t' + [...uniq].sort().join(' ');
    if (seen.has(key)) { report.error(t.shown, L, `the same ${kind} group is already on line ${seen.get(key)}.`, 'duplicates'); continue; }
    seen.set(key, L);
    out.push({ kind, letters: uniq, note: o.note || '', line: L });
  }
  if (out.length > 200) report.error(t.shown, 0, `similar.tsv may have at most 200 groups, found ${out.length}.`);
  return out;
}

// ---------------------------------------------------------------- outside word lists (packs/<code>/sources/)
// Arabic-script word: letters, marks, tatweel, joiners, ' and - (and spaces for phrases); no digits or punctuation
const ARABIC_WORD_RE = /^[ء-غـ-ٟٮ-ۓە-ۭۺ-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-ﻼ‌‍' -]+$/;
const ARABIC_LETTER_RE = /[ء-غف-يٮ-ۓەۺ-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-ﻼ]/;
/** Is this cell a word (or phrase) of the pack's script? Quiet and fast: source lists have many thousand rows. */
function isScriptWord(p, w) {
  if (p.script === 'Arabic') return ARABIC_WORD_RE.test(w) && ARABIC_LETTER_RE.test(w);
  const s = scriptsOf(w);
  return s.size === 1 && s.has(p.script) && [...w].every(ch => /[\p{L}\p{M}]/u.test(ch) || ZW.includes(ch) || " '-".includes(ch));
}

/** Read every packs/<code>/sources/*.json and the word list it names. */
function readSources(dir, rel, p, report) {
  const sdir = path.join(dir, 'sources');
  let names = [];
  try { names = fs.readdirSync(sdir).filter(n => /\.json$/i.test(n)).sort(); } catch { return []; }
  const out = []; const ids = new Map();
  for (const name of names) {
    const shown = `${rel}/sources/${name}`;
    const text = fs.readFileSync(path.join(sdir, name), 'utf8').replace(/^﻿/, '');
    let o;
    try { o = JSON.parse(text); } catch (e) { report.error(shown, 0, `${name} could not be read (${e.message}). A missing comma or quote mark is the usual cause.`); continue; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) { report.error(shown, 0, `${name} must be one { … } object.`); continue; }
    for (const k of Object.keys(o)) if (!SOURCE_KEYS.includes(k)) report.warn(shown, 0, `the field ${q(k)} is not one Markooj knows, so it is ignored.`);
    let ok = true;
    const need = (k, why) => {
      if (typeof o[k] === 'string' && o[k].trim()) return o[k].trim();
      report.error(shown, 0, `${k} is missing. ${why}`); ok = false; return '';
    };
    const s = {};
    s.id = need('id', 'It is a short name for the list, such as cle-urdu-spellchecker.');
    if (s.id && !ID_RE.test(s.id)) { report.error(shown, 0, `the id ${q(s.id)} may use only small Latin letters, digits and -.`); ok = false; }
    else if (s.id && ids.has(s.id)) { report.error(shown, 0, `the id ${q(s.id)} is already used by ${ids.get(s.id)}.`); ok = false; }
    s.name = need('name', 'It is the name of the word list.');
    s.by = typeof o.by === 'string' ? o.by.trim() : '';
    s.license = need('license', `Use one of: ${Object.keys(SOURCE_LICENSES).join(', ')}.`);
    if (s.license && !SOURCE_LICENSES[s.license]) { report.error(shown, 0, `the license ${q(s.license)} is not one the build knows. Use one of: ${Object.keys(SOURCE_LICENSES).join(', ')} (or add its text to licenses/ and to SOURCE_LICENSES in tools/pack.js).`); ok = false; }
    s.credit = need('credit', 'It is the sentence that credits the authors; Markooj shows it with the pack.');
    for (const k of ['url', 'download']) {
      if (o[k] != null && (typeof o[k] !== 'string' || !/^https?:\/\/\S+$/.test(o[k]))) { report.error(shown, 0, `${k} must be a web address (https://…).`); ok = false; }
    }
    s.url = typeof o.url === 'string' ? o.url : null;
    s.download = typeof o.download === 'string' ? o.download : null;
    if (!s.url) report.warn(shown, 0, 'url is empty. A link to the home page of the word list helps people find the original.');
    s.file = need('file', 'It is the name of the word list file in the same folder, such as cle-wordlist.tsv.');
    if (s.file && (!/^[\w.-]+\.tsv$/i.test(s.file) || !fs.existsSync(path.join(sdir, s.file)))) { report.error(shown, 0, `the file ${q(s.file)} is not in ${rel}/sources/. It must be a .tsv file next to ${name}.`); ok = false; }
    const cols = o.columns && typeof o.columns === 'object' && !Array.isArray(o.columns) ? o.columns : null;
    if (!cols || typeof cols.word !== 'string' || !cols.word.trim() || (cols.count != null && (typeof cols.count !== 'string' || !cols.count.trim()))) {
      report.error(shown, 0, 'columns must be like {"word": "word", "count": "count"}: the names of the word column and (if there is one) the count column in the file.'); ok = false;
    }
    if (!ok) continue;
    ids.set(s.id, shown);
    s.columns = { word: cols.word.trim().toLowerCase().replace(/\s+/g, '_'), count: cols.count ? cols.count.trim().toLowerCase().replace(/\s+/g, '_') : null };
    // the list itself
    const fshown = `${rel}/sources/${s.file}`;
    const t = parseTsv(fs.readFileSync(path.join(sdir, s.file)));
    for (const pr of t.problems) report.add(pr.level, fshown, pr.line, pr.message);
    const wi = t.header.indexOf(s.columns.word), ci = s.columns.count ? t.header.indexOf(s.columns.count) : -1;
    if (wi < 0) { report.error(fshown, 1, `the header row has no ${q(s.columns.word)} column, which ${name} names as the word column.`); continue; }
    if (s.columns.count && ci < 0) { report.error(fshown, 1, `the header row has no ${q(s.columns.count)} column, which ${name} names as the count column.`); continue; }
    s.entries = new Map(); // word or phrase -> {count, line}
    s.junk = 0;
    const before = report.errors;
    for (const r of t.rows) {
      let w = r.cells[wi] || '';
      if (HAS_BIDI.test(w)) w = w.replace(BIDI_RE, '');
      w = nfc(w.replace(/\s+/g, ' ').trim());
      const c = ci >= 0 ? (r.cells[ci] || '') : '0';
      if (!w) { s.junk++; report.warn(fshown, r.line, 'this row has no word, so it is left out.', 'junk rows'); continue; }
      if (!/^\d{1,12}$/.test(c)) { report.error(fshown, r.line, `the count of ${q(w)} must be a whole number, found ${q(c)}.`, 'bad count'); continue; }
      if (!isScriptWord(p, w)) { s.junk++; report.warn(fshown, r.line, `${q(w)} is not a word in ${p.script} script (it has digits, Latin letters or other signs), so it is left out.`, 'junk rows'); continue; }
      const e = s.entries.get(w);
      if (e) e.count += Number(c); else s.entries.set(w, { count: Number(c), line: r.line });
    }
    if (report.errors > before) continue;
    s.shown = fshown;
    out.push(s);
  }
  return out;
}

/**
 * Merge the single words of the source lists into the pack. words.tsv wins: its words keep their own aarab, roman,
 * freq and pos, and only take the count. A source word that confusables.tsv calls a misspelling, or that a
 * correctness rule flags, is left out (with an info message, not a note). Phrases are collected separately.
 */
function mergeSources(p, words, items, sources, report) {
  const own = new Set(words.map(w => w.word));
  const conf = new Map(items.filter(i => i.src === 'confusables').map(i => [i.word, i]));
  const strict = items.filter(i => i.rule.category !== 'style' && i.src !== 'confusables');
  const single = new Map(); const phrases = new Map(); let order = 0;
  for (const s of sources) {
    s.words = 0; s.phrases = 0;
    for (const [w, { count, line }] of s.entries) {
      if (w.includes(' ')) {
        s.phrases++;
        const e = phrases.get(w);
        if (e) e.count += count; else phrases.set(w, { phrase: w, count, order: order++ });
        continue;
      }
      s.words++;
      const plain = p.script === 'Arabic' ? stripHarakat(w) : w;
      let e = single.get(plain);
      if (!e) single.set(plain, e = { word: plain, count: 0, marked: '', markedCount: -1, order: order++, source: s.id, file: s.shown, line });
      e.count += count;
      if (w !== plain && count > e.markedCount) { e.marked = w; e.markedCount = count; }
    }
  }
  const wordCounts = new Map(); const sourceWords = [];
  for (const e of single.values()) {
    if (own.has(e.word)) { wordCounts.set(e.word, e.count); continue; }
    if (e.word.length > 64) { report.info(e.file, e.line, `${q(e.word)} is longer than 64 characters, so it is left out.`, 'left out'); continue; }
    const c = conf.get(e.word);
    if (c) { report.info(e.file, e.line, `${q(e.word)} is left out: ${c.file} line ${c.line} lists it as a misspelling.`, 'left out'); continue; }
    const hit = strict.find(it => hits(it, e.word) || (e.marked && hits(it, e.marked)));
    if (hit) { report.info(e.file, e.line, `${q(e.word)} is left out: the rule ${q(hit.rule.id)} (${hit.file} line ${hit.line}) would flag it.`, 'left out'); continue; }
    sourceWords.push({ word: e.word, aarab: e.marked, roman: [], freq: freqFromCount(e.count), pos: '', status: 'source', count: e.count, source: e.source, order: e.order });
  }
  for (const s of sources) s.added = sourceWords.filter(w => w.source === s.id).length;
  return { wordCounts, sourceWords, phrases: [...phrases.values()] };
}

const YES = ['yes', 'y', 'true', '1'], NO = ['no', 'n', 'false', '0', ''];

function checkRules(p, t, report) {
  const out = []; const ids = new Map();
  for (const o of t.rows) {
    const L = o.$line;
    const id = (o.id || '').toLowerCase();
    if (!id) { report.error(t.shown, L, 'the id column is empty. Give every rule a short name such as yeh-letter.', 'empty id'); continue; }
    if (!ID_RE.test(id)) { report.error(t.shown, L, `the id ${q(o.id)} may use only small Latin letters, digits and -.`, 'bad id'); continue; }
    if (ids.has(id)) { report.error(t.shown, L, `the id ${q(id)} is already used on line ${ids.get(id)}. Every rule needs its own id.`, 'duplicates'); continue; }
    ids.set(id, L);
    const category = (o.category || '').toLowerCase();
    if (!CATEGORIES.includes(category)) { report.error(t.shown, L, `the category must be one of ${CATEGORIES.join(', ')}, found ${q(o.category)}.`, 'bad category'); continue; }
    const type = (o.type || 'text').toLowerCase();
    if (!TYPES.includes(type)) { report.error(t.shown, L, `the type must be text, word or regex, found ${q(o.type)}.`, 'bad type'); continue; }
    if (!o.find) { report.error(t.shown, L, 'the find column is empty.', 'empty find'); continue; }
    if (!o.message) report.error(t.shown, L, 'the message column is empty. Write the short advice people see, such as "Use the Urdu letter ی".', 'empty message');
    const safe = (o.safe || '').toLowerCase();
    if (![...YES, ...NO].includes(safe)) report.error(t.shown, L, `the safe column must be yes or no, found ${q(o.safe)}.`, 'bad safe');
    let pattern, flags;
    if (type === 'regex') { pattern = o.find; flags = 'gmu'; }
    else if (type === 'word') { pattern = wholeWord(decodeEscapes(o.find)); flags = 'gu'; }
    else { pattern = escapeRegex(decodeEscapes(o.find)); flags = 'gu'; }
    try { new RegExp(pattern, flags); } catch (e) { report.error(t.shown, L, `the find pattern of ${q(id)} is not a valid regular expression: ${e.message.replace(/^Invalid regular expression: /, '')}.`, 'bad regex'); continue; }
    if (type === 'regex' && /\\[pP]\{/.test(o.find)) report.warn(t.shown, L, `the rule ${q(id)} uses \\p{…}. It works, but it is slow to compile in Markooj; a range such as [\\u0600-\\u06FF] is much faster.`, 'slow regex');
    const replace = splitBar(o.replace).map(decodeEscapes);
    if (!o.wrong || !o.right) report.warn(t.shown, L, `the rule ${q(id)} has no ${!o.wrong ? 'wrong' : 'right'} example. Examples are shown in Markooj and test the rule.`, 'no examples');
    out.push({ src: 'rules', file: t.shown, line: L, lit: type === 'regex' ? null : decodeEscapes(o.find), rule: clean({ id, category, pattern, flags, replace: replace.length > 1 ? replace : replace[0], message: o.message || '', why: o.why || undefined, wrong: o.wrong ? decodeEscapes(o.wrong) : undefined, right: o.right ? decodeEscapes(o.right) : undefined, safe: YES.includes(safe) }) });
  }
  return out;
}

const slug = s => s.replace(/\s+/g, '-');
function checkConfusables(p, t, report) {
  const out = []; const seen = new Map();
  for (const o of t.rows) {
    const L = o.$line;
    if (!o.wrong || !o.right) { report.error(t.shown, L, `both wrong and right must be filled (wrong is the misspelling, right the correct word).`, 'empty cell'); continue; }
    const rights = splitBar(o.right);
    if (!checkWordCell(p, t.shown, L, 'wrong word', o.wrong, report)) continue;
    if (rights.some(r => !checkWordCell(p, t.shown, L, 'right word', r, report))) continue;
    if (rights.includes(o.wrong)) { report.error(t.shown, L, `the wrong and right words are the same (${q(o.wrong)}).`, 'same word'); continue; }
    if (seen.has(o.wrong)) { report.error(t.shown, L, `${q(o.wrong)} is already on line ${seen.get(o.wrong)}. Put all its corrections on one row, separated by |.`, 'duplicates'); continue; }
    seen.set(o.wrong, L);
    const right = rights.length > 1 ? rights : rights[0];
    out.push({ src: 'confusables', file: t.shown, line: L, word: o.wrong, lit: o.wrong, rule: clean({
      id: 'confusable-' + slug(o.wrong), category: 'correctness', pattern: wholeWord(o.wrong), flags: 'gu', replace: right,
      message: `Write ${rights.join(' or ')}`, why: o.why || `${o.wrong} is a common misspelling of ${rights.join(' or ')}.`,
      wrong: o.example_wrong || o.wrong, right: o.example_right || rights[0], safe: rights.length === 1,
    }) });
  }
  return out;
}

function checkStyle(p, t, report) {
  const out = []; const seen = new Map();
  for (const o of t.rows) {
    const L = o.$line;
    if (!o.phrase) { if (o.better || o.why) report.error(t.shown, L, 'the phrase column is empty.', 'empty phrase'); continue; }
    if (!checkWordCell(p, t.shown, L, 'phrase', o.phrase, report)) continue;
    if (seen.has(o.phrase)) { report.error(t.shown, L, `${q(o.phrase)} is already on line ${seen.get(o.phrase)}.`, 'duplicates'); continue; }
    seen.set(o.phrase, L);
    const better = splitBar(o.better);
    if (!o.why) report.warn(t.shown, L, `${q(o.phrase)} has no why. One short sentence helps people decide.`, 'no why');
    out.push({ src: 'style', file: t.shown, line: L, lit: o.phrase, rule: clean({
      id: 'style-' + slug(o.phrase), category: 'style', pattern: wholeWord(o.phrase), flags: 'gu', replace: better.length > 1 ? better : better[0],
      message: better.length ? `Consider ${better.join(' or ')}` : `Consider rewording ${o.phrase}`, why: o.why || undefined,
      wrong: o.phrase, right: better[0] || undefined, safe: false,
    }) });
  }
  return out;
}

function clean(o) { for (const k of Object.keys(o)) if (o[k] === undefined || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; return o; }

// ---------------------------------------------------------------- rule self-tests
/** Apply one rule to a text with the n-th replacement choice (as Markooj does, match by match). */
function applyRule(rule, text, choice = 0) {
  const reps = rule.replace == null ? [] : [].concat(rule.replace);
  if (!reps.length) return text;
  return text.replace(new RegExp(rule.pattern, rule.flags), reps[Math.min(choice, reps.length - 1)]);
}
const RE_CACHE = new WeakMap();
/** Does the rule find anything in the text? (each rule's pattern is compiled once) */
function matches(rule, text) {
  let re = RE_CACHE.get(rule);
  if (!re) { re = new RegExp(rule.pattern, rule.flags.replace('g', '')); RE_CACHE.set(rule, re); }
  return re.test(text);
}

/** matches() with a quick literal test first (text, word, misspelling and style rules have a literal needle) */
const hits = (item, text) => (item.lit ? text.includes(item.lit) : true) && matches(item.rule, text);

function selfTest(items, report) {
  for (const it of items) {
    const r = it.rule;
    const where = it.src === 'rules' ? `the rule ${q(r.id)}` : it.src === 'confusables' ? `the misspelling ${q(it.word)}` : `the style phrase ${q(r.wrong)}`;
    if (r.wrong) {
      if (!matches(r, r.wrong)) { report.error(it.file, it.line, `${where} finds nothing in its own wrong example ${q(r.wrong)}.`, 'self-test'); continue; }
      const reps = r.replace == null ? [] : [].concat(r.replace);
      if (reps.length && r.right) {
        const results = reps.map((_, i) => applyRule(r, r.wrong, i));
        if (!results.includes(r.right)) report.error(it.file, it.line, `${where} turns ${q(r.wrong)} into ${q(results[0])}, but the right example says ${q(r.right)}.`, 'self-test');
      }
    }
    if (r.right && matches(r, r.right)) {
      if (it.src === 'style') report.warn(it.file, it.line, `the better wording ${q(r.right)} still contains ${q(r.wrong)}, so Markooj would suggest a change again.`, 'self-test');
      else report.error(it.file, it.line, `${where} still finds something in its own right example ${q(r.right)}.`, 'self-test');
    }
  }
  // a rule's right example should not be flagged by another (non-style) rule
  const strict = items.filter(i => i.rule.category !== 'style');
  for (const it of items) {
    if (!it.rule.right) continue;
    for (const other of strict) {
      if (other === it) continue;
      if (hits(other, it.rule.right)) report.warn(it.file, it.line, `the right example ${q(it.rule.right)} is flagged by ${other.src === 'rules' ? 'the rule ' + q(other.rule.id) : 'the misspelling ' + q(other.word || other.rule.wrong)} (${other.file} line ${other.line}). One of them needs a look.`, 'rules disagree');
    }
  }
}

/** Correct words must not be flagged by correctness rules (that would be a false alarm). */
function wordsAgainstRules(words, items, wordsFile, report) {
  const strict = items.filter(i => i.rule.category !== 'style');
  const conf = new Map(items.filter(i => i.src === 'confusables').map(i => [i.word, i]));
  for (const w of words) {
    const c = conf.get(w.word);
    if (c) { report.error(wordsFile, w.line, `${q(w.word)} is listed here as a correct word, but ${c.file} line ${c.line} calls it a misspelling. Remove it from one of the two files.`, 'contradiction'); continue; }
    for (const it of strict) {
      if (it.src === 'confusables') continue;
      for (const form of [w.word, w.aarab].filter(Boolean)) {
        if (hits(it, form)) { report.warn(wordsFile, w.line, `the word ${q(form)} would be flagged by the rule ${q(it.rule.id)} (${it.file} line ${it.line}). Check the word or the rule.`, 'flagged words'); break; }
      }
    }
  }
}

// ---------------------------------------------------------------- whole pack
function loadPack(dir, report, { rel } = {}) {
  rel = rel || path.relative(process.cwd(), dir).split(path.sep).join('/') || dir;
  const p = readPackJson(dir, rel, report);
  if (!p) return null;
  const T = {};
  for (const name of Object.keys(COLUMNS)) T[name] = readTsv(dir, name, rel, report);
  const words = T['words.tsv'] ? checkWords(p, T['words.tsv'], report) : [];
  const roman = T['roman.tsv'] ? checkRoman(p, T['roman.tsv'], report) : [];
  const items = [
    ...(T['rules.tsv'] ? checkRules(p, T['rules.tsv'], report) : []),
    ...(T['confusables.tsv'] ? checkConfusables(p, T['confusables.tsv'], report) : []),
    ...(T['style.tsv'] ? checkStyle(p, T['style.tsv'], report) : []),
  ];
  const ids = new Map();
  for (const it of items) {
    if (ids.has(it.rule.id)) report.error(it.file, it.line, `this makes a rule with the id ${q(it.rule.id)}, which ${ids.get(it.rule.id)} already makes.`, 'duplicates');
    else ids.set(it.rule.id, `${it.file} line ${it.line}`);
  }
  const similar = T['similar.tsv'] ? checkSimilar(p, T['similar.tsv'], report) : [];
  selfTest(items, report);
  if (words.length) wordsAgainstRules(words, items, `${rel}/words.tsv`, report);
  const sources = readSources(dir, rel, p, report);
  const merged = sources.length ? mergeSources(p, words, items, sources, report) : { wordCounts: new Map(), sourceWords: [], phrases: [] };
  const allWords = words.length + merged.sourceWords.length;
  if (!allWords && !p.hunspell) {
    if (p.spellingMode !== 'off') report.warn(`${rel}/pack.json`, 0, 'this pack has no words.tsv and no hunspell list, so it cannot check spelling. Set spelling.mode to "off" or add words.');
  }
  if (p.spellingMode === 'full' && !p.hunspell && allWords && allWords < 20000) report.warn(`${rel}/pack.json`, 0, `spelling.mode is "full" with only ${allWords} words, so many correct words would be underlined. "near-miss" suits small lists.`);
  let readme = null;
  try { readme = fs.readFileSync(path.join(dir, 'README.md'), 'utf8').replace(/^\uFEFF/, ''); } catch {}
  if (!readme) report.warn(`${rel}/README.md`, 0, 'this pack has no README.md. A few lines on what it covers and who checked it help people trust it.');
  return { dir, rel, pack: p, words, roman, items, similar, readme, sources, ...merged };
}

// ---------------------------------------------------------------- compiling
function letterOrder(words) {
  const n = new Map();
  for (const w of words) for (const ch of w.word) if (/\p{L}/u.test(ch)) n.set(ch, (n.get(ch) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(e => e[0]).join('');
}

/** A small hunspell pair from words.tsv: SET UTF-8, TRY letters by frequency, clitics as prefix/suffix flags. */
function makeHunspell(p, words) {
  const pre = p.clitics.prefix, suf = p.clitics.suffix;
  const aff = ['# Generated by the Markooj language-packs build from words.tsv. Do not edit; edit words.tsv instead.', 'SET UTF-8', `TRY ${letterOrder(words)}`];
  if (pre.length) { aff.push('', `PFX P Y ${pre.length}`); for (const x of pre) aff.push(`PFX P 0 ${x} .`); }
  if (suf.length) { aff.push('', `SFX S Y ${suf.length}`); for (const x of suf) aff.push(`SFX S 0 ${x} .`); }
  const flags = (pre.length ? 'P' : '') + (suf.length ? 'S' : '');
  const list = [...new Set(words.map(w => w.word).filter(w => !/[\s/]/.test(w)))];
  const dic = [String(list.length), ...list.map(w => (flags ? `${w}/${flags}` : w))];
  return { aff: aff.join('\n') + '\n', dic: dic.join('\n') + '\n', count: list.length };
}

/** Add words.tsv words to a downloaded .dic (only the ones it does not have yet). */
function mergeDic(dicText, words) {
  const lines = dicText.replace(/^\uFEFF/, '').split(/\r?\n/);
  const body = lines.slice(1).filter(l => l.trim());
  const have = new Set(body.map(l => l.split('/')[0].trim()));
  const extra = [...new Set(words.map(w => w.word).filter(w => !/[\s/]/.test(w) && !have.has(w)))];
  const all = [...body, ...extra];
  return { dic: [String(all.length), ...all].join('\n') + '\n', count: all.length };
}

/** lexicon.json: compact, one word per line (small to download, easy to read in a diff) */
function lexiconText(head, rows) {
  const h = JSON.stringify(head).slice(0, -1);
  return Buffer.from(`${h},"rows":[\n${rows.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`);
}
const pretty = o => Buffer.from(JSON.stringify(o, null, 2) + '\n');

/**
 * Compile a checked pack into the files of its zip (without manifest.json).
 * extra: {downloads: {name: Buffer}, repoRoot, repoUrl}
 */
function compilePack(model, extra = {}) {
  const p = model.pack;
  const files = {};
  const repoRoot = extra.repoRoot || path.join(__dirname, '..');
  const rules = model.items.map(i => i.rule);
  files['rules.json'] = pretty({ format: 2, language: p.code, rules });
  // lexicon: most common words first, then in the order of words.tsv. Phrases (with a space) stay out: the spelling
  // checker looks at single words, and Markooj refuses a word list whose word cells have spaces.
  // With source lists (packs/<code>/sources/) the lexicon gets a trailing "count" field and the source-only words;
  // rows are sorted by freq, then count (highest first), then words.tsv before source words, then their order.
  const srcs = model.sources || [];
  const sourceWords = model.sourceWords || [];
  const ownSingle = model.words.filter(w => !/\s/.test(w.word));
  if (srcs.length) {
    const srcCounts = model.wordCounts || new Map();
    const rows = [
      ...ownSingle.map(w => ({ ...w, count: srcCounts.get(w.word) || 0, rank: 0, order: w.line })),
      ...sourceWords.map(w => ({ ...w, rank: 1 })),
    ].sort((a, b) => b.freq - a.freq || b.count - a.count || a.rank - b.rank || a.order - b.order);
    if (rows.length) files['lexicon.json'] = lexiconText({ format: 2, language: p.code, fields: ['word', 'aarab', 'roman', 'freq', 'pos', 'count'] }, rows.map(w => [w.word, w.aarab, w.roman, w.freq, w.pos, w.count]));
  } else {
    const lexWords = ownSingle.sort((a, b) => b.freq - a.freq || a.line - b.line);
    if (lexWords.length) files['lexicon.json'] = lexiconText({ format: 2, language: p.code, fields: ['word', 'aarab', 'roman', 'freq', 'pos'] }, lexWords.map(w => [w.word, w.aarab, w.roman, w.freq, w.pos]));
  }
  if (model.roman.length) {
    const map = {}; for (const r of [...model.roman].sort((a, b) => (a.roman < b.roman ? -1 : a.roman > b.roman ? 1 : 0))) map[r.roman] = r.letters;
    files['roman.json'] = pretty({ format: 2, language: p.code, maxKey: Math.max(...model.roman.map(r => r.roman.length)), map });
  }
  const similar = model.similar || [];
  if (similar.length) files['similar.json'] = Buffer.from(`{"format":2,"language":${JSON.stringify(p.code)},"groups":[\n${similar.map(g => JSON.stringify({ kind: g.kind, letters: g.letters })).join(',\n')}\n]}\n`);
  const phrases = p.phrases ? [...(model.phrases || [])].sort((a, b) => b.count - a.count || a.order - b.order) : [];
  if (phrases.length) files['phrases.json'] = lexiconText({ format: 2, language: p.code, fields: ['phrase', 'count'] }, phrases.map(x => [x.phrase, x.count]));
  const spellWords = sourceWords.length ? [...model.words, ...sourceWords] : model.words;
  let spellingFiles = null, dicCount = 0;
  if (p.hunspell) {
    const d = extra.downloads || {};
    const aff = d[p.hunspell.aff], dic = d[p.hunspell.dic];
    if (!aff || !dic) throw new Error(`the hunspell files ${p.hunspell.aff} and ${p.hunspell.dic} were not downloaded`);
    const enc = (/^SET\s+(\S+)/m.exec(aff.toString('latin1')) || [, 'UTF-8'])[1];
    if (!/^utf-?8$/i.test(enc)) throw new Error(`${p.hunspell.aff} uses the encoding ${enc}; only UTF-8 lists can be used`);
    const merged = spellWords.length ? mergeDic(dic.toString('utf8'), spellWords) : null;
    files[`${p.code}.aff`] = aff;
    files[`${p.code}.dic`] = merged ? Buffer.from(merged.dic) : dic;
    dicCount = merged ? merged.count : Number((/^\s*(\d+)/.exec(dic.toString('utf8', 0, 64)) || [, 0])[1]);
    spellingFiles = true;
  } else if (spellWords.length) {
    const h = makeHunspell(p, spellWords);
    files[`${p.code}.aff`] = Buffer.from(h.aff);
    files[`${p.code}.dic`] = Buffer.from(h.dic);
    dicCount = h.count;
    spellingFiles = true;
  }
  // licenses
  const lic = rel => fs.readFileSync(path.join(repoRoot, 'licenses', rel));
  files['licenses/AGPL-3.0.txt'] = lic('AGPL-3.0.txt');
  const hasOwnData = model.items.length || model.words.length || model.roman.length || similar.length;
  if (hasOwnData) files['licenses/CC-BY-SA-4.0.txt'] = lic('CC-BY-SA-4.0.txt');
  for (const s of srcs) files[`licenses/${SOURCE_LICENSES[s.license]}`] = lic(SOURCE_LICENSES[s.license]);
  if (p.font && p.font.bundled && FONT_LICENSES[p.font.family]) files[`licenses/font-${path.basename(FONT_LICENSES[p.font.family])}`] = lic(FONT_LICENSES[p.font.family]);
  for (const [name, src] of Object.entries(p.licenseFiles)) {
    if (src.startsWith('download:')) files[`licenses/${name}`] = (extra.downloads || {})[src.slice(9)];
    else files[`licenses/${name}`] = fs.readFileSync(path.join(repoRoot, src));
    if (!files[`licenses/${name}`]) throw new Error(`the license file ${name} (${src}) could not be found`);
  }
  // counts, license, sources
  const uniqueWords = new Set(model.words.map(w => w.word)).size;
  // words: distinct words of words.tsv plus the words only the source lists have; sourceWords: those source-only words
  const counts = { words: (uniqueWords + sourceWords.length) || dicCount, checked: model.words.filter(w => w.status === 'checked').length, rules: rules.length, sourceWords: sourceWords.length };
  if (phrases.length) counts.phrases = phrases.length;
  const license = p.license || (p.hunspell ? 'see sources' : 'CC-BY-SA-4.0 (word list and rules)');
  const repoUrl = extra.repoUrl || 'https://github.com/datakeen/markooj-language-packs';
  const sources = [...p.sources];
  if (hasOwnData) {
    const parts = [model.words.length && 'word list', model.items.length && 'writing rules', model.roman.length && 'Roman letter map', similar.length && 'similar letter groups'].filter(Boolean);
    const what = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
    sources.unshift({ what: what[0].toUpperCase() + what.slice(1) + ' written by Markooj contributors', license: 'CC-BY-SA-4.0', url: `${repoUrl}/tree/main/packs/${p.code}` });
  }
  for (const s of srcs) sources.push({ what: s.name + (s.by ? ', ' + s.by : ''), license: s.license, ...(s.url ? { url: s.url } : {}), credit: s.credit });
  for (const d of p.downloads) sources.push({ what: d.what, license: d.license || 'see licenses/', url: d.url, ...(extra.downloads && extra.downloads[d.name] ? { sha256: require('crypto').createHash('sha256').update(extra.downloads[d.name]).digest('hex') } : {}) });
  const credits = srcs.map(s => s.credit);
  // the mode Markooj can actually use: near-miss needs lexicon.json and full needs a .dic; without them, "off"
  // (Markooj refuses a near-miss pack that has no word list)
  let mode = p.spellingMode;
  if ((mode === 'near-miss' && !files['lexicon.json']) || (mode === 'full' && !spellingFiles)) mode = 'off';
  files['README.txt'] = Buffer.from(readmeText(model, { counts, license, sources, credits, spellingFiles: spellingFiles && mode !== 'off', mode, repoUrl }));
  const manifestBase = {
    format: 2, code: p.code, name: p.name, nativeName: p.nativeName, region: p.region, dir: p.dir, version: p.version,
    license, minMarkooj: '1.1.0', font: p.font, digits: p.digits,
    spelling: spellingFiles ? { mode, aff: `${p.code}.aff`, dic: `${p.code}.dic`, encoding: 'UTF-8' } : { mode },
    clitics: p.clitics, counts,
    rules: 'rules.json', lexicon: files['lexicon.json'] ? 'lexicon.json' : null, roman: files['roman.json'] ? 'roman.json' : null,
    similar: files['similar.json'] ? 'similar.json' : null, phrases: files['phrases.json'] ? 'phrases.json' : null,
    ...(p.note ? { note: p.note } : {}),
    sources, credits,
  };
  return { files, manifestBase, counts, license, credits, spellingMode: mode, spelling: mode !== 'off' && !!(spellingFiles || files['lexicon.json']) };
}

function readmeText(model, { counts, license, sources, credits = [], spellingFiles, mode: spellingMode, repoUrl }) {
  const p = model.pack;
  const mode = { 'near-miss': 'near-miss (only words one letter away from a known word are underlined)', full: 'full (every unknown word is underlined)', off: 'off' }[spellingMode || p.spellingMode];
  const fromSources = counts.sourceWords ? `; ${counts.sourceWords} of them from the word lists under Sources` : '';
  return [
    `Markooj language pack: ${p.name} (${p.nativeName}), version ${p.version}`,
    '',
    `Code: ${p.code}    Region: ${p.region || '-'}    Direction: ${p.dir === 'rtl' ? 'right to left' : 'left to right'}`,
    `Font: ${p.font ? p.font.family + (p.font.bundled ? ' (bundled with Markooj, SIL Open Font License 1.1)' : ' (install it yourself)') : 'the default font'}`,
    `Words: ${counts.words} (${counts.checked} checked by a native speaker${fromSources})    Rules: ${counts.rules}`,
    `Spelling: ${spellingFiles ? mode : 'none in this version'}`,
    '',
    `License: ${license}`,
    'Sources:',
    ...sources.map(s => `- ${s.what} (${s.license})${s.url ? ': ' + s.url : ''}`),
    ...(credits.length ? ['', 'Credits:', ...credits.map(c => `- ${c}`)] : []),
    '',
    'License texts are in the licenses folder. The build tools are AGPL-3.0-or-later; word lists and rules written',
    'by Markooj contributors are CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).',
    ...(credits.length ? ['Word lists from the sources above keep their own license, named next to each source.'] : []),
    '',
    'Install: in Markooj, open File > Options > Language and pick the language, or use "Install from file".',
    `Help with this language: ${repoUrl}`,
    ...(model.readme ? ['', '----------------------------------------------------------------', '', model.readme.trim()] : []),
    '',
  ].join('\n');
}

module.exports = {
  loadPack, compilePack, applyRule, matches, wholeWord, escapeRegex, decodeEscapes, stripHarakat, scriptsOf, makeHunspell, mergeDic,
  POS, STATUS, CATEGORIES, TYPES, DIGITS, MODES, COLUMNS, FONT_LICENSES, CODE_RE, SOURCE_LICENSES, SIMILAR_KINDS, freqFromCount, isScriptWord,
};
