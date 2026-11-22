// Markooj language packs: collects problems found while checking a pack and prints them kindly.
// Copyright (C) 2026 Ahmed Bilal and contributors. AGPL-3.0-or-later.
'use strict';

const LIMIT_PER_KIND = 12; // after this many of the same kind in one file, only a count is shown

class Report {
  constructor() { this.items = []; this.hidden = new Map(); this.kinds = new Map(); }
  /** file: path shown to people (packs/ur/words.tsv); line: number or 0; kind: groups repeats */
  add(level, file, line, message, kind) {
    const key = kind ? `${file}\u0000${kind}` : null;
    if (key) {
      const n = (this.kinds.get(key) || 0) + 1; this.kinds.set(key, n);
      if (n > LIMIT_PER_KIND) { const h = this.hidden.get(key) || { level, file, kind, count: 0 }; h.count++; this.hidden.set(key, h); return; }
    }
    this.items.push({ level, file, line: line || 0, message });
  }
  error(file, line, message, kind) { this.add('error', file, line, message, kind); }
  warn(file, line, message, kind) { this.add('warning', file, line, message, kind); }
  /** for the record only: counts neither as a problem nor as a note (also not with --strict) */
  info(file, line, message, kind) { this.add('info', file, line, message, kind); }
  get errors() { return this.items.filter(i => i.level === 'error').length + [...this.hidden.values()].filter(h => h.level === 'error').reduce((a, h) => a + h.count, 0); }
  get warnings() { return this.items.filter(i => i.level === 'warning').length + [...this.hidden.values()].filter(h => h.level === 'warning').reduce((a, h) => a + h.count, 0); }
  /** One line per problem, like: packs/ur/words.tsv line 214: the freq column must be ... */
  lines() {
    const out = [];
    for (const i of this.items) out.push(format(i));
    for (const h of this.hidden.values()) out.push(`${h.file}: ${h.count} more ${h.level === 'error' ? 'problem' : h.level === 'info' ? 'message' : 'warning'}${h.count === 1 ? '' : 's'} like the ones above (${h.kind}).`);
    return out;
  }
  /** Print to the console; on GitHub Actions also as annotations, so they show next to the changed lines. */
  print(log = console.log) {
    const gh = !!process.env.GITHUB_ACTIONS;
    for (const i of this.items) {
      log(LABEL[i.level] + format(i));
      if (gh && i.level !== 'info') log(`::${i.level === 'error' ? 'error' : 'warning'} file=${i.file}${i.line ? ',line=' + i.line : ''}::${escapeGh(i.message)}`);
    }
    for (const h of this.hidden.values()) log(`${LABEL[h.level]}${h.file}: ${h.count} more like the ones above (${h.kind}).`);
  }
}
const LABEL = { error: 'Problem: ', warning: 'Note:    ', info: 'Info:    ' };
const format = i => `${i.file}${i.line ? ' line ' + i.line : ''}: ${i.message}`;
const escapeGh = s => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

module.exports = { Report };
