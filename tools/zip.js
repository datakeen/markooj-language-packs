// Markooj language packs: writes a pack zip that is the same, byte for byte, every time it is built from the same files.
// Copyright (C) 2026 Ahmed Bilal and contributors. AGPL-3.0-or-later.
//
// Fixed file dates, sorted entries, no folder entries, fixed permissions and compression level.
'use strict';
const JSZip = require('jszip');
const crypto = require('crypto');

const FIXED_DATE = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');

/**
 * files: {name: Buffer} without manifest.json; manifestBase: the manifest without its files list.
 * Returns {buffer, manifest}.
 */
async function packZip(files, manifestBase) {
  const names = Object.keys(files).sort();
  const manifest = { ...manifestBase, files: Object.fromEntries(names.map(n => [n, sha256(files[n])])) };
  const all = { ...files, 'manifest.json': Buffer.from(JSON.stringify(manifest, null, 2) + '\n') };
  const zip = new JSZip();
  for (const n of Object.keys(all).sort()) zip.file(n, all[n], { date: FIXED_DATE, createFolders: false, unixPermissions: 0o644 });
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 }, platform: 'UNIX' });
  return { buffer, manifest };
}

module.exports = { packZip, FIXED_DATE, sha256 };
