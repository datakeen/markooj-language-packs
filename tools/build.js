#!/usr/bin/env node
// Markooj language packs: checks and builds every pack in packs/ into dist/.
// Copyright (C) 2026 Ahmed Bilal and contributors. AGPL-3.0-or-later.
//
//   node tools/build.js                    check and build every pack → dist/markooj-lang-<code>-<version>.zip + dist/index.json
//   node tools/build.js --only ur,ar       build some packs (index.json keeps the others already in dist/)
//   node tools/build.js --check            check every pack, build nothing
//   node tools/build.js --check ur         check some packs
//   options: --offline (never download)  --strict (notes count as problems)  --out <folder>  --packs <folder>
//
// npm run build  = node tools/build.js
// npm run check  = node tools/build.js --check
'use strict';
const fs = require('fs');
const path = require('path');
const { Report } = require('./report');
const { loadPack, compilePack } = require('./pack');
const { fetchDownloads } = require('./sources');
const { packZip, sha256 } = require('./zip');

const ROOT = path.join(__dirname, '..');
const RELEASE = 'https://github.com/datakeen/markooj-language-packs/releases/download/packs/';
const REPO_URL = 'https://github.com/datakeen/markooj-language-packs';

function parseArgs(argv) {
  const o = { check: false, only: null, offline: false, strict: false, out: path.join(ROOT, 'dist'), packs: path.join(ROOT, 'packs'), cache: path.join(ROOT, '.cache') };
  const list = v => v.split(',').map(s => s.trim()).filter(Boolean);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = argv[i + 1], hasNext = next != null && !next.startsWith('--');
    if (a === '--check') { o.check = true; if (hasNext) { o.only = list(next); i++; } }
    else if (a === '--only') { if (!hasNext) throw new Error('--only needs language codes, like --only ur,ar'); o.only = list(next); i++; }
    else if (a === '--offline') o.offline = true;
    else if (a === '--strict') o.strict = true;
    else if (a === '--out') { o.out = path.resolve(next); i++; }
    else if (a === '--packs') { o.packs = path.resolve(next); i++; }
    else if (a === '--cache') { o.cache = path.resolve(next); i++; }
    else if (a === '--help' || a === '-h') o.help = true;
    else throw new Error(`unknown option ${a} (try --help)`);
  }
  return o;
}

/** Packs to work on: every folder in packs/ that has a pack.json (or the ones asked for). */
function packFolders(o, report) {
  let names = [];
  try { names = fs.readdirSync(o.packs).filter(n => fs.statSync(path.join(o.packs, n)).isDirectory() && !n.startsWith('.')).sort(); } catch {}
  if (o.only) {
    for (const c of o.only) if (!names.includes(c)) report.error(`packs/${c}`, 0, `there is no folder packs/${c}.`);
    return names.filter(n => o.only.includes(n));
  }
  return names.filter(n => {
    if (fs.existsSync(path.join(o.packs, n, 'pack.json'))) return true;
    console.log(`(packs/${n} has no pack.json yet, so it is skipped)`);
    return false;
  });
}

/**
 * Check and (unless checkOnly) build one pack. Problems go into report.
 * Returns {entry, buffer, manifest} or null when the pack has problems.
 */
async function buildOne(dir, o, report) {
  const rel = 'packs/' + path.basename(dir);
  const before = report.errors;
  const model = loadPack(dir, report, { rel });
  if (!model) return null;
  let downloads = {};
  try { downloads = await fetchDownloads(model.pack, { cacheDir: o.cache, offline: o.offline }); } catch (e) {
    if (o.check) { report.warn(`${rel}/pack.json`, 0, `the outside word list could not be checked: ${e.message}`); return null; }
    report.error(`${rel}/pack.json`, 0, e.message); return null;
  }
  if (report.errors > before || (o.strict && report.warnings)) return null;
  const c = compilePack(model, { downloads, repoRoot: ROOT, repoUrl: REPO_URL });
  const { buffer, manifest } = await packZip(c.files, c.manifestBase);
  const p = model.pack;
  const file = `markooj-lang-${p.code}-${p.version}.zip`;
  const entry = {
    code: p.code, name: p.name, nativeName: p.nativeName, region: p.region, dir: p.dir, version: p.version, format: 2,
    file, url: RELEASE + file, size: buffer.length, sha256: sha256(buffer),
    spelling: c.spelling, spellingMode: c.spellingMode, words: c.counts.words, checked: c.counts.checked, rules: c.counts.rules,
    license: c.license, credits: c.credits, sources: c.manifestBase.sources, sourceWords: c.counts.sourceWords || 0,
    font: p.font ? p.font.family : null,
  };
  return { entry, buffer, manifest };
}

async function main(argv = process.argv.slice(2)) {
  let o;
  try { o = parseArgs(argv); } catch (e) { console.error(e.message); return 2; }
  if (o.help) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 12).filter(l => !/Copyright/.test(l)).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); return 0; }
  const report = new Report();
  const codes = packFolders(o, report);
  if (!codes.length && !report.errors) { console.log('No packs to work on.'); return 0; }
  const built = [];
  for (const code of codes) {
    const before = { e: report.errors, w: report.warnings };
    let r = null;
    try { r = await buildOne(path.join(o.packs, code), o, report); }
    catch (e) { report.error(`packs/${code}`, 0, `the build stopped: ${e.message}`); }
    const e = report.errors - before.e, w = report.warnings - before.w;
    const tally = `${e ? e + ' problem' + (e === 1 ? '' : 's') : 'no problems'}${w ? ', ' + w + ' note' + (w === 1 ? '' : 's') : ''}`;
    if (o.check) console.log(`${code}: ${tally}`);
    else if (r) {
      fs.mkdirSync(o.out, { recursive: true });
      fs.writeFileSync(path.join(o.out, r.entry.file), r.buffer);
      built.push(r.entry);
      console.log(`${code}: built ${r.entry.file}  ${(r.entry.size / 1024).toFixed(0)} KB  ${r.entry.words} words (${r.entry.checked} checked${r.manifest.counts.sourceWords ? ', ' + r.manifest.counts.sourceWords + ' from source lists' : ''}), ${r.entry.rules} rules  sha256 ${r.entry.sha256}  (${tally})`);
    } else console.log(`${code}: not built (${tally})`);
  }
  if (!o.check && built.length) {
    const idxPath = path.join(o.out, 'index.json');
    let old = { packs: [] };
    try { old = JSON.parse(fs.readFileSync(idxPath, 'utf8')); } catch {}
    // keep packs that were not rebuilt this time, while their zip is still in the folder
    const keep = (old.packs || []).filter(p => p && !built.find(b => b.code === p.code) && p.file && fs.existsSync(path.join(o.out, p.file)));
    const packs = [...built, ...keep].sort((a, b) => a.code.localeCompare(b.code));
    fs.writeFileSync(idxPath, JSON.stringify({ format: 2, updated: new Date().toISOString().slice(0, 10), release: RELEASE, packs }, null, 2) + '\n');
    console.log(`index.json lists ${packs.length} pack${packs.length === 1 ? '' : 's'}: ${packs.map(p => p.code + ' ' + p.version).join(', ')}`);
  }
  if (report.items.length || report.hidden.size) { console.log(''); report.print(); }
  const failed = report.errors || (o.strict && report.warnings);
  console.log('');
  console.log(failed ? `Found ${report.errors} problem${report.errors === 1 ? '' : 's'} to fix${report.warnings ? ' and ' + report.warnings + ' note' + (report.warnings === 1 ? '' : 's') : ''}. Each line above says the file, the line and what to change.`
    : `All good${report.warnings ? ` (${report.warnings} note${report.warnings === 1 ? '' : 's'} worth a look)` : ''}.`);
  return failed ? 1 : 0;
}

if (require.main === module) main().then(code => { process.exitCode = code; }, e => { console.error(e); process.exitCode = 1; });

module.exports = { main, buildOne, parseArgs, RELEASE, REPO_URL };
