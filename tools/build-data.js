'use strict';
// Builds data/tactics.json from a clone of the Tactic Benchmark League repository
// (https://gitlab.com/nakre/cm0102-tactic-benchmark).
// Usage: node tools/build-data.js <path to cm0102-tactic-benchmark clone>
// Then:  python tools/game-masks.py <cm0102.exe>  (adds the positions the game shows)
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');


const repo = process.argv[2];
if (!repo) { console.error('usage: node tools/build-data.js <repo>'); process.exit(1); }

function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

const csv = parseCsv(fs.readFileSync(path.join(repo, 'stats', 'tactics_stats.csv'), 'utf8').replace(/^﻿/, ''));
const head = csv[0];
const col = n => { const i = head.indexOf(n); if (i < 0) throw new Error('column ' + n); return i; };

// tactic name -> folder, same rules as the repository's stats/build_html.py
const tt = path.join(repo, 'tested tactics');
const folders = {};
for (const f of fs.readdirSync(tt)) if (fs.statSync(path.join(tt, f)).isDirectory()) folders[f] = fs.readdirSync(path.join(tt, f));
const norm = s => s.toLowerCase().trim().replace(/[\s._]+$/, '');
const low = {}, nrm = {};
for (const f of Object.keys(folders)) { low[f.toLowerCase()] = f; if (!(norm(f) in nrm)) nrm[norm(f)] = f; }
const find = n => low[n.toLowerCase()] || nrm[norm(n)] || low[(n + '.tct').toLowerCase()];

const G = { 'Human tactics': 'H', 'TS Spectral test tactics': 'T', 'Spec formation tests': 'S' };
const num = s => (s === '' || s == null ? null : Number(s));
const out = []; const problems = [];
for (const r of csv.slice(1)) {
  if (r.length < head.length) continue;
  const name = r[col('Tactic')];
  const folder = find(name);
  const file = folder && folders[folder].find(x => x.toLowerCase().includes('.tct'));
  if (!file) { problems.push(name + ': no .tct'); continue; }
  const bytes = fs.readFileSync(path.join(tt, folder, file));
  out.push({
    n: name, g: G[r[col('Group')]], r: num(r[col('Rank in group')]), c: r[col('Creator')] === 'TS Spectral' ? 'Spectral' : r[col('Creator')], f: r[col('Formation')],
    w: r[col('WW/NWW')], t: num(r[col('Tier')]), a: num(r[col('AvgPts')]), lo: num(r[col('CI_lo')]), hi: num(r[col('CI_hi')]),
    sd: num(r[col('SD')]), med: num(r[col('Med')]), p10: num(r[col('P10')]), p90: num(r[col('P90')]),
    min: num(r[col('Min')]), max: num(r[col('Max')]), ti: num(r[col('Title%')]), ap: num(r[col('AvgPos')]),
    gf: num(r[col('GF')]), ga: num(r[col('GA')]), gd: num(r[col('GD')]), hp: num(r[col('HomePts')]), awp: num(r[col('AwayPts')]),
    sk: r[col('Stacked Players')] === 'Yes' ? 1 : 0, sc: num(r[col('Stacked Player Count')]) || 0,
    u: r[col('URL')], pos: Array.from({ length: 14 }, (_, k) => num(r[col('Pos' + (k + 1))])),
    file, b: bytes.toString('base64'),
  });
}
if (!out.length) throw new Error('no tactics read');
let commit = '', date = '';
try {
  commit = execSync('git -C "' + repo + '" log -1 --format=%h', { encoding: 'utf8' }).trim();
  date = execSync('git -C "' + repo + '" log -1 --format=%cs', { encoding: 'utf8' }).trim();
} catch (e) { /* not a git clone */ }
const meta = { source: 'https://gitlab.com/nakre/cm0102-tactic-benchmark', site: 'https://nakre.gitlab.io/cm0102-tactic-benchmark/', commit, date, count: out.length };
fs.mkdirSync(path.join(__dirname, '..', 'data'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'data', 'tactics.json'), JSON.stringify({ meta, tactics: out }));
console.log('tactics:', out.length, 'problems:', problems.length);
for (const p of problems) console.log('  ' + p);
