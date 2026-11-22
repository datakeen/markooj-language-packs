// Markooj language packs: downloads outside sources a pack names in pack.json ("downloads"), once.
// Copyright (C) 2026 Ahmed Bilal and contributors. AGPL-3.0-or-later.
//
// Files are cached in .cache/<code>/<name> (not kept in git). When pack.json gives a sha256, the file must match it,
// so a list that changed upstream is noticed instead of shipped silently.
//
// Persian (fa): the Lilak word list (Apache-2.0, https://github.com/b00f/lilak) as hunspell files from the npm package
// dictionary-fa 2.0.0 (https://github.com/wooorm/dictionaries/tree/main/dictionaries/fa), fetched from
// https://cdn.jsdelivr.net/npm/dictionary-fa@2.0.0/ (index.aff, index.dic, license). The exact URLs and sums are in
// packs/fa/pack.json.
'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');

function get(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'markooj-language-packs-build' }, timeout: 60000 }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) { res.resume(); return resolve(get(new URL(res.headers.location, url).href, redirects - 1)); }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`${url} answered HTTP ${res.statusCode}`)); }
      const c = []; res.on('data', d => c.push(d)); res.on('end', () => resolve(Buffer.concat(c))); res.on('error', reject);
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error(`${url} did not answer in time`)));
  });
}

/**
 * Make sure every download of a pack is in the cache; returns {name: Buffer}.
 * offline: never use the network (a missing file is an error).
 */
async function fetchDownloads(pack, { cacheDir, offline = false, log = console.log } = {}) {
  const out = {};
  if (!pack.downloads.length) return out;
  const dir = path.join(cacheDir, pack.code);
  fs.mkdirSync(dir, { recursive: true });
  for (const d of pack.downloads) {
    const file = path.join(dir, d.name);
    let buf = fs.existsSync(file) ? fs.readFileSync(file) : null;
    if (buf && d.sha256 && sha256(buf) !== d.sha256) { log(`  the cached ${pack.code}/${d.name} does not match its sha256; downloading it again`); buf = null; }
    if (!buf) {
      if (offline) throw new Error(`${d.name} is not downloaded yet (run without --offline to fetch ${d.url})`);
      log(`  downloading ${d.url}`);
      buf = await get(d.url);
      if (d.sha256 && sha256(buf) !== d.sha256) {
        throw new Error(`the downloaded ${d.name} is not the expected file (its SHA-256 is ${sha256(buf)}, pack.json expects ${d.sha256}). It changed at ${d.url}; check the new file and its license, then update the sha256 in pack.json.`);
      }
      fs.writeFileSync(file, buf);
    }
    out[d.name] = buf;
  }
  return out;
}

module.exports = { fetchDownloads, sha256, get };
