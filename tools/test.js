#!/usr/bin/env node
// Markooj language packs: tests for the TSV reader, the checks, rule self-tests, source word lists, similar letters
// and reproducible zips.
// Copyright (C) 2026 Ahmed Bilal and contributors. AGPL-3.0-or-later.
//
//   npm test   (no network needed)
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const JSZip = require('jszip');
const crypto = require('crypto');
const { parseTsv } = require('./tsv');
const { Report } = require('./report');
const P = require('./pack');
const { packZip } = require('./zip');
const build = require('./build');

const ROOT = path.join(__dirname, '..');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ------------------------------------------------------------ a small Urdu-like fixture pack, code "xx"
const TAB = '\t';
const row = (...c) => c.join(TAB);
const GOOD = {
  'pack.json': JSON.stringify({ code: 'xx', name: 'Test Urdu', nativeName: 'اردو', region: 'Pakistan', dir: 'rtl', version: '2.0.0',
    font: { family: 'Noto Nastaliq Urdu', bundled: true }, digits: 'urdu', spelling: { mode: 'near-miss' }, clitics: { prefix: ['و'], suffix: [] }, maintainers: [] }, null, 2),
  'words.tsv': [
    '# test words',
    row('word', 'aarab', 'roman', 'freq', 'pos', 'meaning', 'status', 'note'),
    row('کتاب', 'کِتاب', 'kitab|kitaab', '5', 'noun-f', 'book', 'checked', ''),
    row('قلم', 'قَلَم', 'qalam', '3', 'noun-m', 'pen', 'seed', ''),
    row('زیادہ', 'زِیادہ', 'ziyada|zyada', '4', 'adj', 'more', 'seed', ''),
    row('بہت', '', 'bohat|bahut', '5', 'adv', 'very', 'checked', ''),
  ].join('\r\n') + '\r\n',
  'rules.tsv': [
    row('id', 'category', 'type', 'find', 'replace', 'message', 'why', 'wrong', 'right', 'safe'),
    row('farsi-yeh', 'correctness', 'text', 'ي', 'ی', 'Use the Urdu letter ی', 'Urdu writes ی.', 'علي', 'علی', 'yes'),
    row('urdu-full-stop', 'punctuation', 'regex', '([\\u0600-\\u06FF])\\.(?=[ \\t]|$)', '$1۔', 'End an Urdu sentence with ۔', 'Urdu uses ۔', 'یہ کتاب ہے.', 'یہ کتاب ہے۔', 'yes'),
    row('heh', 'correctness', 'regex', '(?<=[بپتکگ])ه', 'ھ|ہ', 'Use ھ or ہ', 'Two letters.', 'کهانا', 'کھانا', 'no'),
  ].join('\n') + '\n',
  'confusables.tsv': [
    row('wrong', 'right', 'why', 'example_wrong', 'example_right'),
    row('ذیادہ', 'زیادہ', 'Written with ز.', 'بہت ذیادہ', 'بہت زیادہ'),
  ].join('\n') + '\n',
  'style.tsv': [
    row('phrase', 'better', 'why'),
    row('بہت زیادہ', 'بہت', 'Shorter.'),
  ].join('\n') + '\n',
  'roman.tsv': [
    row('roman', 'letters', 'note'),
    row('kh', 'خ', ''),
    row('s', 'س|ص|ث', ''),
  ].join('\n') + '\n',
  'README.md': '# Test pack\n',
};

function makePack(files, code = 'xx') {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mklp-'));
  const dir = path.join(base, 'packs', code);
  fs.mkdirSync(dir, { recursive: true });
  for (const [n, t] of Object.entries(files)) {
    if (t == null) continue;
    fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true });
    fs.writeFileSync(path.join(dir, n), t);
  }
  return { base, dir, packs: path.join(base, 'packs') };
}
function check(files) {
  const { dir } = makePack(files);
  const report = new Report();
  const model = P.loadPack(dir, report, { rel: 'packs/xx' });
  return { model, report, lines: report.lines() };
}
const has = (lines, text) => assert.ok(lines.some(l => l.includes(text)), `expected a message containing:\n  ${text}\ngot:\n  ${lines.join('\n  ') || '(nothing)'}`);

// ------------------------------------------------------------ TSV reader
test('TSV: header, comments, blank lines, CRLF and BOM', () => {
  const t = parseTsv(Buffer.from('\uFEFF# comment\r\nWord\tFreq\r\n\r\nکتاب\t5\r\n# another\r\nقلم\t3\r\n'));
  assert.deepStrictEqual(t.header, ['word', 'freq']);
  assert.strictEqual(t.rows.length, 2);
  assert.deepStrictEqual(t.rows[0].cells, ['کتاب', '5']);
  assert.strictEqual(t.rows[0].line, 4);
  assert.strictEqual(t.rows[1].line, 6);
});
test('TSV: quoted cells (Excel) and trailing empty cells', () => {
  const t = parseTsv('a\tb\n"say ""hi"""\t x \t\t\n');
  assert.deepStrictEqual(t.rows[0].cells, ['say "hi"', 'x']);
  assert.strictEqual(t.rows[0].extra, 0);
});
test('TSV: extra cells are counted', () => {
  const t = parseTsv('a\tb\n1\t2\t3\n');
  assert.strictEqual(t.rows[0].extra, 1);
});
test('TSV: UTF-16 files are read with a note', () => {
  const buf = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from('word\nکتاب\n', 'utf16le')]);
  const t = parseTsv(buf);
  assert.strictEqual(t.rows[0].cells[0], 'کتاب');
  assert.ok(t.problems.some(p => p.level === 'warning' && /UTF-16/.test(p.message)));
});
test('TSV: text that is not UTF-8 is an error', () => {
  const t = parseTsv(Buffer.from([0x77, 0x6f, 0x72, 0x64, 0x0a, 0xff, 0x41, 0x0a]));
  assert.ok(t.problems.some(p => p.level === 'error' && /UTF-8/.test(p.message)));
});

// ------------------------------------------------------------ checks
test('the fixture pack has no problems', () => {
  const { report, lines } = check(GOOD);
  assert.strictEqual(report.errors, 0, lines.join('\n'));
});
test('freq must be 1 to 5, with the exact friendly message', () => {
  const words = GOOD['words.tsv'].replace('qalam\t3', 'qalam\thigh');
  const { report, lines } = check({ ...GOOD, 'words.tsv': words });
  assert.strictEqual(report.errors, 1);
  has(lines, "packs/xx/words.tsv line 4: the freq column must be a number from 1 to 5, found 'high'.");
});
test('bad pos, bad status, roman in Arabic letters', () => {
  const words = GOOD['words.tsv'].replace('noun-m', 'thing').replace('\tseed\t', '\tmaybe\t').replace('ziyada|zyada', 'زیادہ');
  const { lines } = check({ ...GOOD, 'words.tsv': words });
  has(lines, "line 4: the pos column must be one of");
  has(lines, "line 4: the status column must be \"seed\" (not yet checked) or \"checked\", found 'maybe'.");
  has(lines, 'line 5: the roman column must use the Latin letters a to z');
});
test('mixed scripts inside one word', () => {
  const words = GOOD['words.tsv'].replace('قلم\t', 'قلمb\t');
  const { lines } = check({ ...GOOD, 'words.tsv': words });
  has(lines, "line 4: the word 'قلمb' mixes Arabic and Latin letters inside one word.");
});
test('duplicates are reported, different readings are not', () => {
  const dup = GOOD['words.tsv'] + row('قلم', 'قَلَم', 'qalam', '3', 'noun-m', 'pen', 'seed', '') + '\n' + row('قلم', 'قُلُم', '', '1', 'noun-m', 'other reading', 'seed', '') + '\n';
  const { report, lines } = check({ ...GOOD, 'words.tsv': dup });
  assert.strictEqual(report.errors, 1, lines.join('\n'));
  has(lines, "line 7: 'قلم' (قَلَم) is already on line 4.");
});
test('removing marks keeps the madda in آ (آٹھ and اٹھ stay different words)', () => {
  assert.strictEqual(P.stripHarakat('آٹھ'), 'آٹھ');
  assert.strictEqual(P.stripHarakat('آپ'), 'آپ');
  assert.strictEqual(P.stripHarakat('کِتاب'), 'کتاب');
  assert.notStrictEqual(P.stripHarakat('آکھ'), P.stripHarakat('اکھ'));
});
test('aarab must be the same word with marks', () => {
  const words = GOOD['words.tsv'].replace('قَلَم', 'قَلَمی');
  const { lines } = check({ ...GOOD, 'words.tsv': words });
  has(lines, "line 4: the aarab 'قَلَمی' is not the same word as 'قلم'");
});
test('text that is not NFC is noted and fixed', () => {
  // shadda then fatha is not NFC (NFC puts fatha first); alef + hamza above composes to أ
  const words = GOOD['words.tsv'] + row('اللہ', 'اللّٰہ', 'allah', '5', 'name', '', 'seed', '') + '\n' + row('سأل', '', '', '2', 'verb', '', 'seed', '').replace('سأل', 'سا\u0654ل') + '\n';
  const { report, model, lines } = check({ ...GOOD, 'words.tsv': words });
  assert.strictEqual(report.errors, 0, lines.join('\n'));
  has(lines, 'is not in the standard Unicode form (NFC)');
  assert.ok(model.words.some(w => w.word === 'سأل'));
});
test('missing columns, unknown columns and extra cells', () => {
  const { lines } = check({ ...GOOD, 'words.tsv': 'wrd\tfreq\tcolour\nکتاب\t5\tx\textra\n' });
  has(lines, "words.tsv line 1: the header row has no 'word' column.");
  has(lines, "the column 'colour' is not one Markooj knows");
  has(lines, 'line 2: this row has 4 cells but the header has 3 columns.');
});
test('pack.json mistakes are explained', () => {
  const pj = JSON.parse(GOOD['pack.json']);
  const { lines } = check({ ...GOOD, 'pack.json': JSON.stringify({ ...pj, code: 'yy', dir: 'right', version: '2.0', spelling: { mode: 'all' } }) });
  has(lines, "the code is 'yy' but the folder is called 'xx'");
  has(lines, 'dir must be "rtl" (right to left) or "ltr"');
  has(lines, "version must look like 2.0.0 (three numbers with dots), found '2.0'.");
  has(lines, "spelling.mode must be one of near-miss, full, off, found 'all'.");
  const broken = check({ ...GOOD, 'pack.json': '{ "code": "xx" "name": "x" }' });
  has(broken.lines, 'pack.json could not be read');
});

// ------------------------------------------------------------ rules
test('rules compile into the app rule shape', () => {
  const { model } = check(GOOD);
  const rules = model.items.map(i => i.rule);
  const byId = Object.fromEntries(rules.map(r => [r.id, r]));
  assert.deepStrictEqual(Object.keys(byId), ['farsi-yeh', 'urdu-full-stop', 'heh', 'confusable-ذیادہ', 'style-بہت-زیادہ']);
  for (const r of rules) {
    for (const k of ['id', 'category', 'pattern', 'flags', 'message', 'safe']) assert.ok(k in r, `${r.id} has ${k}`);
    assert.doesNotThrow(() => new RegExp(r.pattern, r.flags));
  }
  assert.deepStrictEqual(byId.heh.replace, ['ھ', 'ہ']);
  assert.strictEqual(byId.heh.safe, false);
  assert.strictEqual(byId['confusable-ذیادہ'].category, 'correctness');
  assert.strictEqual(byId['confusable-ذیادہ'].safe, true);
  assert.strictEqual(byId['style-بہت-زیادہ'].category, 'style');
  assert.strictEqual(byId['style-بہت-زیادہ'].safe, false);
});
test('confusables match whole words only', () => {
  const { model } = check(GOOD);
  const r = model.items.find(i => i.src === 'confusables').rule;
  assert.ok(P.matches(r, 'وہ ذیادہ ہے'));
  assert.ok(!P.matches(r, 'وہذیادہ ہے'));
  assert.ok(!P.matches(r, 'ذیادہی'));
  assert.strictEqual(P.applyRule(r, 'بہت ذیادہ، بہت'), 'بہت زیادہ، بہت');
});
// cells are trimmed, so a space at the end of a find is written \u0020
test('text rules may contain regex characters and \\u escapes', () => {
  const rules = row('id', 'category', 'type', 'find', 'replace', 'message', 'wrong', 'right', 'safe') + '\n' +
    row('dots', 'punctuation', 'text', '...', '…', 'Use one ellipsis character', 'کتاب...', 'کتاب…', 'yes') + '\n' +
    row('zwnj', 'correctness', 'text', 'می\\u0020', 'می\\u200C', 'Half space', 'می روم', 'می\\u200Cروم', 'yes') + '\n';
  const { report, lines, model } = check({ ...GOOD, 'rules.tsv': rules });
  assert.strictEqual(report.errors, 0, lines.join('\n'));
  assert.strictEqual(model.items[1].rule.replace, 'می\u200C');
});
test('a rule that fails its own examples is reported', () => {
  const rules = row('id', 'category', 'type', 'find', 'replace', 'message', 'why', 'wrong', 'right', 'safe') + '\n' +
    row('yeh', 'correctness', 'text', 'ي', 'ے', 'Use ی', '', 'علي', 'علی', 'yes') + '\n' +
    row('nothing', 'correctness', 'text', 'ك', 'ک', 'Use ک', '', 'کتاب', 'کتاب', 'yes') + '\n' +
    row('broken', 'correctness', 'regex', '([ا-ی', 'x', 'Broken', '', '', '', 'no') + '\n' +
    row('bad', 'grammar', 'text', 'x', 'y', 'm', '', '', '', 'maybe') + '\n';
  const { lines } = check({ ...GOOD, 'rules.tsv': rules });
  has(lines, "rules.tsv line 2: the rule 'yeh' turns 'علي' into 'علے', but the right example says 'علی'.");
  has(lines, "rules.tsv line 3: the rule 'nothing' finds nothing in its own wrong example 'کتاب'.");
  has(lines, "rules.tsv line 4: the find pattern of 'broken' is not a valid regular expression");
  has(lines, "rules.tsv line 5: the category must be one of correctness, punctuation, style, clarity, found 'grammar'.");
});
test('a right example that a rule still flags is reported', () => {
  const rules = row('id', 'category', 'type', 'find', 'replace', 'message', 'why', 'wrong', 'right', 'safe') + '\n' +
    row('loop', 'correctness', 'text', 'ا', 'اا', 'Double it', '', 'با', 'baa', 'yes') + '\n';
  const { lines } = check({ ...GOOD, 'rules.tsv': rules });
  has(lines, "turns 'با' into 'باا'");
  const rules2 = row('id', 'category', 'type', 'find', 'replace', 'message', 'why', 'wrong', 'right', 'safe') + '\n' +
    row('loop', 'correctness', 'regex', 'ا+', 'اا', 'Double it', '', 'با', 'باا', 'yes') + '\n';
  has(check({ ...GOOD, 'rules.tsv': rules2 }).lines, "the rule 'loop' still finds something in its own right example 'باا'.");
});
test('a word that is also listed as a misspelling is a contradiction', () => {
  const words = GOOD['words.tsv'] + row('ذیادہ', '', 'zyada', '1', 'adj', '', 'seed', '') + '\n';
  has(check({ ...GOOD, 'words.tsv': words }).lines, "'ذیادہ' is listed here as a correct word, but packs/xx/confusables.tsv line 2 calls it a misspelling.");
});
test('words that a rule would flag get a note', () => {
  const words = GOOD['words.tsv'] + row('علي', '', 'ali', '3', 'name', '', 'seed', '') + '\n';
  has(check({ ...GOOD, 'words.tsv': words }).lines, "the word 'علي' would be flagged by the rule 'farsi-yeh'");
});
test('roman.tsv: duplicates and wrong script', () => {
  const roman = GOOD['roman.tsv'] + row('kh', 'ک', '') + '\n' + row('gh', 'g', '') + '\n';
  const { lines } = check({ ...GOOD, 'roman.tsv': roman });
  has(lines, "roman.tsv line 4: 'kh' is already on line 2.");
  has(lines, "roman.tsv line 5: the letters column must be in Arabic script, found 'g'.");
});

// ------------------------------------------------------------ compiled files and zips
async function buildFixture(files = GOOD) {
  const { dir } = makePack(files);
  const report = new Report();
  const model = P.loadPack(dir, report, { rel: 'packs/xx' });
  assert.strictEqual(report.errors, 0, report.lines().join('\n'));
  const c = P.compilePack(model, { repoRoot: ROOT });
  return { c, ...(await packZip(c.files, c.manifestBase)) };
}
test('lexicon.json, roman.json and hunspell files', async () => {
  const { c } = await buildFixture();
  const lex = JSON.parse(c.files['lexicon.json'].toString('utf8'));
  assert.deepStrictEqual(lex.fields, ['word', 'aarab', 'roman', 'freq', 'pos']);
  assert.deepStrictEqual(lex.rows[0], ['کتاب', 'کِتاب', ['kitab', 'kitaab'], 5, 'noun-f']);
  assert.deepStrictEqual(lex.rows[lex.rows.length - 1], ['قلم', 'قَلَم', ['qalam'], 3, 'noun-m']);
  const roman = JSON.parse(c.files['roman.json'].toString('utf8'));
  assert.deepStrictEqual(roman.map.s, ['س', 'ص', 'ث']);
  assert.strictEqual(roman.maxKey, 2);
  const aff = c.files['xx.aff'].toString('utf8'), dic = c.files['xx.dic'].toString('utf8');
  assert.match(aff, /^SET UTF-8$/m);
  assert.match(aff, /^PFX P 0 و \.$/m);
  assert.strictEqual(dic.split('\n')[0], '4');
  assert.match(dic, /^کتاب\/P$/m);
  assert.deepStrictEqual(c.counts, { words: 4, checked: 2, rules: 5, sourceWords: 0 });
});
test('manifest.json (format 2) lists every file with its SHA-256', async () => {
  const { buffer, manifest } = await buildFixture();
  const zip = await JSZip.loadAsync(buffer);
  const names = Object.keys(zip.files).filter(n => !zip.files[n].dir);
  assert.deepStrictEqual(names, [...names].sort(), 'entries are sorted');
  assert.ok(!Object.values(zip.files).some(f => f.dir), 'no folder entries');
  const m = JSON.parse(await zip.file('manifest.json').async('string'));
  assert.deepStrictEqual(m, manifest);
  assert.strictEqual(m.format, 2);
  for (const k of ['code', 'name', 'nativeName', 'region', 'dir', 'version', 'license', 'font', 'digits', 'spelling', 'clitics', 'counts', 'rules', 'lexicon', 'roman', 'sources', 'files']) assert.ok(k in m, k);
  assert.deepStrictEqual(m.spelling, { mode: 'near-miss', aff: 'xx.aff', dic: 'xx.dic', encoding: 'UTF-8' });
  for (const n of names) if (n !== 'manifest.json') assert.strictEqual(m.files[n], sha(await zip.file(n).async('nodebuffer')), n);
  assert.deepStrictEqual(Object.keys(m.files).sort(), names.filter(n => n !== 'manifest.json'));
  for (const f of ['licenses/AGPL-3.0.txt', 'licenses/CC-BY-SA-4.0.txt', 'licenses/font-OFL-NotoNastaliqUrdu.txt', 'README.txt', 'rules.json', 'lexicon.json', 'roman.json']) assert.ok(m.files[f], f);
  const rules = JSON.parse(await zip.file('rules.json').async('string'));
  assert.strictEqual(rules.rules.length, 5);
});
test('what Markooj would refuse is caught or left out: phrases, long cells, a near-miss pack without words', async () => {
  // a phrase stays in the counts but not in lexicon.json (Markooj refuses word cells with spaces)
  const withPhrase = { ...GOOD, 'words.tsv': GOOD['words.tsv'] + row('بہت اچھا', '', 'bohat acha', '3', 'other', 'very good', 'seed', '') + '\r\n' };
  const { c } = await buildFixture(withPhrase);
  const lex = JSON.parse(c.files['lexicon.json'].toString('utf8'));
  assert.ok(lex.rows.every(r => !/\s/.test(r[0])), 'no phrase in lexicon.json');
  assert.strictEqual(lex.rows.length, 4);
  // limits Markooj checks when it installs a pack
  const longRoman = Array.from({ length: 17 }, (_, i) => 'k' + 'a'.repeat(i + 1)).join('|');
  has(check({ ...GOOD, 'words.tsv': row('word', 'roman', 'freq') + '\n' + row('کتاب', longRoman, '5') + '\n' }).lines, 'at most 16 spellings');
  has(check({ ...GOOD, 'roman.tsv': row('roman', 'letters') + '\n' + row('abcdefghijklmnopq', 'ا') + '\n' }).lines, 'longer than 16 letters');
  has(check({ ...GOOD, 'pack.json': GOOD['pack.json'].replace('"prefix": [\n      "و"\n    ]', '"prefix": ["ووووووووووووو"]') }).lines, 'at most 12 letters');
  // spelling.mode near-miss (the default) without words: built as "off", which Markooj installs without spelling
  const rulesOnly = { ...GOOD, 'words.tsv': null };
  const r = await buildFixture(rulesOnly);
  assert.ok(!r.c.files['lexicon.json'], 'no lexicon');
  assert.deepStrictEqual(r.manifest.spelling, { mode: 'off' });
  assert.strictEqual(r.c.spellingMode, 'off');
  assert.strictEqual(r.c.spelling, false);
});
test('the same sources give the same zip (reproducible)', async () => {
  const a = await buildFixture(), b = await buildFixture();
  assert.strictEqual(sha(a.buffer), sha(b.buffer));
  const changed = await buildFixture({ ...GOOD, 'words.tsv': GOOD['words.tsv'].replace('book', 'a book') });
  assert.strictEqual(sha(a.buffer), sha(changed.buffer), 'the meaning column is not shipped, so the zip is the same');
  const changed2 = await buildFixture({ ...GOOD, 'words.tsv': GOOD['words.tsv'].replace('qalam\t3', 'qalam\t2') });
  assert.notStrictEqual(sha(a.buffer), sha(changed2.buffer));
});
test('the command line: --check fails on problems, build writes zips and index.json', async () => {
  const bad = makePack({ ...GOOD, 'words.tsv': GOOD['words.tsv'].replace('qalam\t3', 'qalam\thigh') });
  const log = console.log; const out = [];
  console.log = (...a) => out.push(a.join(' '));
  let code1, code2;
  const good = makePack(GOOD);
  const dist = path.join(good.base, 'dist');
  try {
    code1 = await build.main(['--check', '--packs', bad.packs, '--offline']);
    code2 = await build.main(['--packs', good.packs, '--out', dist, '--offline']);
  } finally { console.log = log; }
  assert.strictEqual(code1, 1, out.join('\n'));
  assert.ok(out.some(l => l.includes("the freq column must be a number from 1 to 5, found 'high'")));
  assert.strictEqual(code2, 0, out.join('\n'));
  const idx = JSON.parse(fs.readFileSync(path.join(dist, 'index.json'), 'utf8'));
  assert.strictEqual(idx.format, 2);
  assert.strictEqual(idx.release, 'https://github.com/datakeen/markooj-language-packs/releases/download/packs/');
  const e = idx.packs[0];
  assert.deepStrictEqual(Object.keys(e), ['code', 'name', 'nativeName', 'region', 'dir', 'version', 'format', 'file', 'url', 'size', 'sha256', 'spelling', 'spellingMode', 'words', 'checked', 'rules', 'license', 'credits', 'sources', 'sourceWords', 'font']);
  assert.deepStrictEqual(e.credits, []);
  assert.strictEqual(e.sourceWords, 0);
  assert.ok(Array.isArray(e.sources));
  assert.strictEqual(e.file, 'markooj-lang-xx-2.0.0.zip');
  assert.strictEqual(e.url, idx.release + e.file);
  assert.strictEqual(e.sha256, sha(fs.readFileSync(path.join(dist, e.file))));
  assert.strictEqual(e.spelling, true);
});
// ------------------------------------------------------------ source word lists (packs/<code>/sources/)
const CREDIT = 'Test word list by Test Lab, used under the GNU GPL v3.';
const SOURCE_JSON = JSON.stringify({ id: 'test-list', name: 'Test list', by: 'Test Lab', license: 'GPL-3.0', url: 'https://example.org/list',
  file: 'list.tsv', columns: { word: 'word', count: 'count' }, credit: CREDIT }, null, 2);
const SOURCE_TSV = [
  row('word', 'count'),
  row('کتاب', '12000'), // in words.tsv: words.tsv wins, only the count is taken
  row('قلم', '50'),
  row('دریا', '15000'),
  row('پانی', '1000'),
  row('سڑک', '100'),
  row('درخت', '10'),
  row('پتھر', '9'),
  row('فوراً', '30'), // with marks: becomes word فورا with aarab فوراً
  row('فورا', '5'),
  row('ذیادہ', '500'), // confusables.tsv calls it a misspelling
  row('علي', '7'), // the rule farsi-yeh flags it
  row('دریا', '5'), // twice: counts are added
  row('بہت  اچھا', '40'), // a phrase (double space)
].join('\n') + '\n';
const WITH_SOURCE = { ...GOOD, 'sources/source.json': SOURCE_JSON, 'sources/list.tsv': SOURCE_TSV };

test('sources: words.tsv wins, counts give freq 1-5, the lexicon gets a count field, phrases stay out by default', async () => {
  const { dir } = makePack(WITH_SOURCE);
  const report = new Report();
  const model = P.loadPack(dir, report, { rel: 'packs/xx' });
  assert.strictEqual(report.errors + report.warnings, 0, report.lines().join('\n'));
  has(report.lines(), "packs/xx/sources/list.tsv line 11: 'ذیادہ' is left out: packs/xx/confusables.tsv line 2 lists it as a misspelling.");
  has(report.lines(), "packs/xx/sources/list.tsv line 12: 'علي' is left out: the rule 'farsi-yeh' (packs/xx/rules.tsv line 2) would flag it.");
  const c = P.compilePack(model, { repoRoot: ROOT });
  const lex = JSON.parse(c.files['lexicon.json'].toString('utf8'));
  assert.deepStrictEqual(lex.fields, ['word', 'aarab', 'roman', 'freq', 'pos', 'count']);
  const by = Object.fromEntries(lex.rows.map(r => [r[0], r]));
  assert.deepStrictEqual(by['کتاب'], ['کتاب', 'کِتاب', ['kitab', 'kitaab'], 5, 'noun-f', 12000]);
  assert.deepStrictEqual(by['قلم'], ['قلم', 'قَلَم', ['qalam'], 3, 'noun-m', 50]);
  assert.deepStrictEqual(by['بہت'], ['بہت', '', ['bohat', 'bahut'], 5, 'adv', 0], 'a words.tsv word that no source has gets count 0');
  assert.deepStrictEqual(by['دریا'], ['دریا', '', [], 5, '', 15005]);
  assert.deepStrictEqual([by['پانی'][3], by['سڑک'][3], by['درخت'][3], by['پتھر'][3]], [4, 3, 2, 1]);
  assert.deepStrictEqual(by['فورا'], ['فورا', 'فوراً', [], 2, '', 35]);
  assert.ok(!by['ذیادہ'] && !by['علي'] && !by['بہت اچھا'], 'misspellings, flagged words and phrases are not in the lexicon');
  assert.ok(lex.rows.every(r => r.length === 6 && Number.isInteger(r[5])));
  assert.strictEqual(lex.rows[0][0], 'دریا', 'freq first, then count');
  assert.deepStrictEqual(c.counts, { words: 10, checked: 2, rules: 5, sourceWords: 6 });
  const dic = c.files['xx.dic'].toString('utf8');
  assert.strictEqual(dic.split('\n')[0], '10');
  assert.match(dic, /^دریا\/P$/m);
  assert.ok(!c.files['phrases.json'], 'phrases are off unless pack.json says "phrases": true');
  assert.strictEqual(c.manifestBase.phrases, null);
  assert.strictEqual(model.phrases[0].phrase, 'بہت اچھا');
});
test('sources: phrases.json when pack.json says "phrases": true', async () => {
  const pj = JSON.parse(GOOD['pack.json']);
  const { c, manifest } = await buildFixture({ ...WITH_SOURCE, 'pack.json': JSON.stringify({ ...pj, phrases: true }) });
  const ph = JSON.parse(c.files['phrases.json'].toString('utf8'));
  assert.deepStrictEqual(ph, { format: 2, language: 'xx', fields: ['phrase', 'count'], rows: [['بہت اچھا', 40]] });
  assert.strictEqual(manifest.phrases, 'phrases.json');
  assert.strictEqual(manifest.counts.phrases, 1);
  has(check({ ...GOOD, 'pack.json': JSON.stringify({ ...pj, phrases: 'yes' }) }).lines, 'phrases must be true');
});
test('sources: the GPL text, the credit and the license ship with the pack and in index.json', async () => {
  const pj = JSON.parse(GOOD['pack.json']);
  const lic = 'CC BY-SA 4.0 (Markooj words and rules); GPL-3.0 (test list)';
  const good = makePack({ ...WITH_SOURCE, 'pack.json': JSON.stringify({ ...pj, license: lic }) });
  const dist = path.join(good.base, 'dist');
  const log = console.log; const out = [];
  console.log = (...a) => out.push(a.join(' '));
  let code;
  try { code = await build.main(['--packs', good.packs, '--out', dist, '--offline']); } finally { console.log = log; }
  assert.strictEqual(code, 0, out.join('\n'));
  const e = JSON.parse(fs.readFileSync(path.join(dist, 'index.json'), 'utf8')).packs[0];
  assert.strictEqual(e.license, lic);
  assert.deepStrictEqual(e.credits, [CREDIT]);
  assert.deepStrictEqual(e.sources[e.sources.length - 1], { what: 'Test list, Test Lab', license: 'GPL-3.0', url: 'https://example.org/list', credit: CREDIT });
  assert.ok(e.sourceWords > 0);
  assert.strictEqual(e.words, 10);
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(dist, e.file)));
  assert.strictEqual(await zip.file('licenses/GPL-3.0.txt').async('string'), fs.readFileSync(path.join(ROOT, 'licenses', 'GPL-3.0.txt'), 'utf8'));
  const m = JSON.parse(await zip.file('manifest.json').async('string'));
  assert.deepStrictEqual(m.credits, [CREDIT]);
  assert.deepStrictEqual(m.sources[1], { what: 'Test list, Test Lab', license: 'GPL-3.0', url: 'https://example.org/list', credit: CREDIT });
  assert.ok((await zip.file('README.txt').async('string')).includes(CREDIT));
  // a pack without sources ships no GPL text
  const plain = await buildFixture();
  assert.ok(!plain.c.files['licenses/GPL-3.0.txt']);
  assert.deepStrictEqual(plain.manifest.credits, []);
});
test('sources: junk rows are notes; bad counts and a broken source.json are problems', () => {
  const junk = row('word', 'count') + '\n' + row('دریا', '3') + '\n' + row('abc', '4') + '\n' + row('۱۲۳', '2') + '\n' + row('پانی', '1') + '\n';
  const a = check({ ...WITH_SOURCE, 'sources/list.tsv': junk });
  assert.strictEqual(a.report.errors, 0, a.lines.join('\n'));
  assert.strictEqual(a.report.warnings, 2, a.lines.join('\n'));
  has(a.lines, "packs/xx/sources/list.tsv line 3: 'abc' is not a word in Arabic script");
  has(a.lines, "packs/xx/sources/list.tsv line 4: '۱۲۳' is not a word in Arabic script");
  assert.strictEqual(a.model.sourceWords.length, 2);
  has(check({ ...WITH_SOURCE, 'sources/list.tsv': row('word', 'count') + '\n' + row('دریا', 'many') + '\n' }).lines, "list.tsv line 2: the count of 'دریا' must be a whole number, found 'many'.");
  const sj = JSON.parse(SOURCE_JSON);
  const bad = o => check({ ...WITH_SOURCE, 'sources/source.json': JSON.stringify(o) }).lines;
  has(bad({ ...sj, credit: '' }), 'packs/xx/sources/source.json: credit is missing.');
  has(bad({ ...sj, license: 'Proprietary' }), "the license 'Proprietary' is not one the build knows");
  has(bad({ ...sj, file: 'nothing.tsv' }), "the file 'nothing.tsv' is not in packs/xx/sources/.");
  has(bad({ ...sj, columns: { word: 'word', count: 'freq' } }), "the header row has no 'freq' column, which source.json names as the count column.");
  has(bad({ ...sj, columns: 'word' }), 'columns must be like');
  has(bad({ ...sj, url: 'ftp://x' }), 'url must be a web address');
  has(check({ ...WITH_SOURCE, 'sources/source.json': '{ "id": "x" ' }).lines, 'source.json could not be read');
});
const SIMILAR = [row('group', 'kind', 'note'), row('س ص ث', 'sound', 'CLE soundex'), row('ک گ', 'shape', '')].join('\n') + '\n';
test('similar.tsv: compiled to similar.json and named in the manifest', async () => {
  const { c, manifest } = await buildFixture({ ...GOOD, 'similar.tsv': SIMILAR });
  assert.deepStrictEqual(JSON.parse(c.files['similar.json'].toString('utf8')), { format: 2, language: 'xx', groups: [{ kind: 'sound', letters: ['س', 'ص', 'ث'] }, { kind: 'shape', letters: ['ک', 'گ'] }] });
  assert.strictEqual(manifest.similar, 'similar.json');
  assert.ok(manifest.files['similar.json']);
  assert.strictEqual((await buildFixture()).manifest.similar, null);
});
test('similar.tsv: kinds, letters, sizes and duplicates are checked', () => {
  const bad = SIMILAR + [row('س ص', 'look', ''), row('سص ث', 'sound', ''), row('س s', 'sound', ''), row('س', 'shape', ''), row('ث ص س', 'sound', ''), row('ک ک', 'shape', '')].join('\n') + '\n';
  const { lines, model } = check({ ...GOOD, 'similar.tsv': bad });
  has(lines, "similar.tsv line 4: the kind column must be sound (letters that sound alike) or shape (letters that look alike), found 'look'.");
  has(lines, "similar.tsv line 5: the group 'سص ث' has 'سص', which is not one letter.");
  has(lines, "similar.tsv line 6: 's' is not a letter of Arabic script.");
  has(lines, 'similar.tsv line 7: a group needs 2 to 32 letters, found 1.');
  has(lines, 'similar.tsv line 8: the same sound group is already on line 2.');
  has(lines, "similar.tsv line 9: the group 'ک ک' has the same letter twice.");
  assert.strictEqual(model.similar.length, 2);
});
test('the Urdu pack: CLE word list, similar letters and full spelling', () => {
  const report = new Report();
  const m = P.loadPack(path.join(ROOT, 'packs', 'ur'), report, { rel: 'packs/ur' });
  assert.strictEqual(report.errors + report.warnings, 0, report.lines().join('\n'));
  assert.strictEqual(m.pack.spellingMode, 'full');
  assert.strictEqual(m.sources.length, 1);
  assert.strictEqual(m.sources[0].id, 'cle-urdu-spellchecker');
  assert.ok(m.sourceWords.length > 90000, `${m.sourceWords.length} source words`);
  assert.ok(m.similar.length >= 20);
  assert.strictEqual(m.pack.phrases, false);
});

test('every pack in packs/ that has a pack.json passes the checks (without downloads)', () => {
  const dir = path.join(ROOT, 'packs');
  for (const code of fs.readdirSync(dir)) {
    if (!fs.existsSync(path.join(dir, code, 'pack.json'))) continue;
    const report = new Report();
    P.loadPack(path.join(dir, code), report, { rel: 'packs/' + code });
    assert.strictEqual(report.errors, 0, `packs/${code}:\n` + report.lines().join('\n'));
  }
});

// ------------------------------------------------------------ run
(async () => {
  let failed = 0;
  for (const t of tests) {
    try { await t.fn(); console.log(`ok    ${t.name}`); }
    catch (e) { failed++; console.log(`FAIL  ${t.name}\n      ${String(e.message).split('\n').join('\n      ')}`); }
  }
  console.log(`\n${tests.length - failed} of ${tests.length} tests passed.`);
  process.exitCode = failed ? 1 : 0;
})();
