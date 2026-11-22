// Markooj language packs: a small, forgiving reader for tab-separated text (TSV).
// Copyright (C) 2026 Ahmed Bilal and contributors. AGPL-3.0-or-later.
//
// A TSV file is a spreadsheet saved as plain text: one row per line, cells separated by a Tab.
// The first row that is not a comment is the header (column names). Rules:
//   - lines that start with # are comments; empty lines are skipped
//   - Windows line ends (CR LF) and a UTF-8 byte order mark are fine
//   - a file saved by Excel as "Unicode text" (UTF-16) is read too, with a warning
//   - a cell wrapped in double quotes (as Excel writes it) is unwrapped, and "" becomes "
//   - spaces around a cell are trimmed
'use strict';

/** Turn the bytes of a file into text. Returns {text, warnings[]}. */
function decode(buf) {
  const warnings = [];
  if (typeof buf === 'string') return { text: buf.replace(/^\uFEFF/, ''), warnings };
  if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xFE) {
    warnings.push('this file was saved as UTF-16 ("Unicode text"). It was read correctly, but please save it as "UTF-8" next time.');
    return { text: buf.slice(2).toString('utf16le'), warnings };
  }
  if (buf.length >= 2 && buf[0] === 0xFE && buf[1] === 0xFF) {
    warnings.push('this file was saved as UTF-16 big-endian. It was read correctly, but please save it as "UTF-8" next time.');
    const sw = Buffer.from(buf.slice(2)); sw.swap16();
    return { text: sw.toString('utf16le'), warnings };
  }
  let text = buf.toString('utf8');
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  return { text, warnings };
}

function unquote(cell) {
  let c = cell.trim();
  if (c.length >= 2 && c[0] === '"' && c[c.length - 1] === '"') c = c.slice(1, -1).replace(/""/g, '"').trim();
  return c;
}

/**
 * Parse TSV text.
 * @returns {{header: string[], rows: {line: number, cells: string[], extra: number}[], problems: {line, message, level}[]}}
 * `line` is the line number a person sees in an editor (the first line is 1).
 * Column names are lowercased and trimmed. `extra` is how many cells a row has beyond the header.
 */
function parseTsv(input) {
  const { text, warnings } = decode(input);
  const problems = warnings.map(m => ({ line: 0, level: 'warning', message: m }));
  if (text.includes('\uFFFD')) problems.push({ line: 0, level: 'error', message: 'this file has characters that could not be read. Save it again as "Tab-separated values" with the encoding "UTF-8".' });
  const lines = text.split(/\r\n|\n|\r/);
  let header = null; const rows = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim() || /^\s*#/.test(raw)) continue;
    const cells = raw.split('\t').map(unquote);
    if (!header) {
      header = cells.map(c => c.toLowerCase().replace(/\s+/g, '_'));
      while (header.length && !header[header.length - 1]) header.pop();
      continue;
    }
    // trailing empty cells (spreadsheets often add them) do not count as extra columns
    let n = cells.length; while (n > header.length && !cells[n - 1]) n--;
    rows.push({ line: i + 1, cells: cells.slice(0, Math.max(n, header.length)), extra: Math.max(0, n - header.length) });
  }
  return { header: header || [], rows, problems };
}

/** A row as an object keyed by column name (missing cells are ''). */
function rowObject(header, row) {
  const o = {};
  header.forEach((h, i) => { if (h) o[h] = row.cells[i] != null ? row.cells[i] : ''; });
  return o;
}

module.exports = { parseTsv, rowObject, decode };
