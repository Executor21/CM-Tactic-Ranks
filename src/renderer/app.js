'use strict';
/* global POS, Pitch */
const $ = (id) => document.getElementById(id);
const ROWH = 18;
const GROUP = { H: 'Human Tactics', T: 'Spectral Test Tactics', S: 'Spec Formation Tests' };
const GSHORT = { H: 'Human', T: 'Spectral', S: 'Spec' };

const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? '' : Number(v).toFixed(d));
const COLS = [
  { id: 'mk', title: '\u2713', w: 26, get: t => (S.marked.has(t.i) ? 1 : 0), tip: 'Ticked tactics (compare / copy together)', check: true },
  { id: 'r', title: '#', w: 46, right: true, get: t => t.r, tip: 'Rank inside the group' },
  { id: 'n', title: 'Tactic', w: 210, get: t => t.n, str: true },
  { id: 'g', title: 'Group', w: 82, get: t => GSHORT[t.g], str: true, hideUnless: 'all' },
  { id: 'c', title: 'Creator', w: 120, get: t => t.c, str: true },
  { id: 'f', title: 'Formation', w: 84, get: t => t.f, str: true, tip: 'Players per line: SW-D-DM-M-AM-F' },
  { id: 'w', title: 'WW', w: 52, get: t => t.w, str: true },
  { id: 'sk', title: 'Stacked', w: 62, right: true, get: t => t.sk, show: t => (t.sk ? 'Yes (' + t.sc + ')' : 'No'), tip: 'Two or more players in the same position cell, so the overview shows fewer than 11 (number of stacked players)' },
  { id: 't', title: 'Tier', w: 40, right: true, get: t => t.t, tip: 'Tactics in the same tier are statistically level' },
  { id: 'a', title: 'Avg Pts', w: 60, right: true, get: t => t.a, show: t => fmt(t.a, 2), tip: 'Average points per season (26 games, 78 max)' },
  { id: 'ci', title: '95% CI', w: 92, right: true, get: t => t.lo, show: t => fmt(t.lo) + ' – ' + fmt(t.hi), tip: '95% confidence interval of the average' },
  { id: 'sd', title: 'SD', w: 44, right: true, get: t => t.sd, show: t => fmt(t.sd, 2), tip: 'Standard deviation of points (lower = more consistent)' },
  { id: 'ti', title: 'Titles %', w: 64, right: true, get: t => t.ti, show: t => fmt(t.ti, 0) },
  { id: 'ap', title: 'Avg Pos', w: 62, right: true, get: t => t.ap, show: t => fmt(t.ap, 2) },
  { id: 'gf', title: 'GF', w: 46, right: true, get: t => t.gf, show: t => fmt(t.gf) },
  { id: 'ga', title: 'GA', w: 46, right: true, get: t => t.ga, show: t => fmt(t.ga) },
  { id: 'gd', title: 'GD', w: 50, right: true, get: t => t.gd, show: t => fmt(t.gd) },
  { id: 'min', title: 'Min', w: 38, right: true, get: t => t.min },
  { id: 'max', title: 'Max', w: 38, right: true, get: t => t.max },
];

const S = { all: [], view: [], sel: -1, sortCol: 'a', sortDir: -1, meta: {}, colOrder: [], colHidden: new Set(), folder: '', marked: new Set(), anchor: -1 };
const MAXCMP = 5;
const wwValue = () => (document.querySelector('input[name=ww]:checked') || {}).value || '*';
const setWW = (v) => { for (const r of document.querySelectorAll('input[name=ww]')) r.checked = r.value === v; };

const ALWAYS = new Set(['mk', 'n']);   // the tick box and the Tactic name are always shown
function orderedCols() {
  const pos = new Map(S.colOrder.map((id, k) => [id, k]));
  return COLS.slice().sort((a, b) => (a.id === 'mk' ? -1 : b.id === 'mk' ? 1 : (pos.has(a.id) ? pos.get(a.id) : 999) - (pos.has(b.id) ? pos.get(b.id) : 999)));
}
function visibleCols() { return orderedCols().filter(c => (ALWAYS.has(c.id) || !S.colHidden.has(c.id)) && (!c.hideUnless || $('fGroup').value === '*')); }
function saveCols() { window.api.setSettings({ colOrder: S.colOrder, colHidden: [...S.colHidden] }); }
function moveCol(from, to) {
  if (from === to || from === 'mk' || to === 'mk') return;
  const ids = orderedCols().map(c => c.id).filter(id => id !== 'mk');
  ids.splice(ids.indexOf(from), 1); ids.splice(ids.indexOf(to), 0, from);
  S.colOrder = ids; saveCols(); buildHeader(); renderRows(true);
}
function openColumns() {
  const box = $('colsBody'); box.textContent = '';
  for (const c of orderedCols()) {
    if (c.id === 'mk') continue;
    const l = document.createElement('label'); l.className = 'colItem';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = ALWAYS.has(c.id) || !S.colHidden.has(c.id); cb.disabled = ALWAYS.has(c.id);
    cb.onchange = () => { if (cb.checked) S.colHidden.delete(c.id); else S.colHidden.add(c.id); saveCols(); buildHeader(); renderRows(true); };
    l.appendChild(cb); l.appendChild(document.createTextNode(' ' + c.title + (c.id === 'g' ? ' (Shown With All Groups)' : '') + (ALWAYS.has(c.id) ? ' (Always On)' : '')));
    box.appendChild(l);
  }
  $('cols').showModal();
}

function buildHeader() {
  const h = $('gridHeader'); h.textContent = '';
  for (const c of visibleCols()) {
    const d = document.createElement('div');
    d.className = 'hcell' + (c.right ? ' right' : '');
    d.style.width = c.w + 'px';
    d.textContent = c.title;
    if (c.tip) d.title = c.tip;
    if (S.sortCol === c.id) { const a = document.createElement('span'); a.className = 'arrow'; a.textContent = S.sortDir < 0 ? '▼' : '▲'; d.appendChild(a); }
    if (c.id !== 'mk') {
      d.draggable = true;
      d.ondragstart = (e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; };
      d.ondragover = (e) => { e.preventDefault(); d.classList.add('dropTo'); };
      d.ondragleave = () => d.classList.remove('dropTo');
      d.ondrop = (e) => { e.preventDefault(); d.classList.remove('dropTo'); moveCol(e.dataTransfer.getData('text/plain'), c.id); };
    }
    d.onclick = () => {
      if (S.sortCol === c.id) S.sortDir = -S.sortDir; else { S.sortCol = c.id; S.sortDir = c.str || c.id === 'r' || c.id === 't' || c.id === 'ap' || c.id === 'ga' || c.id === 'sd' ? 1 : -1; }
      applyFilters(true);
    };
    h.appendChild(d);
  }
}

function fillFormations() {
  const sel = $('fForm'); const keep = sel.value;
  const g = $('fGroup').value;
  const cnt = {};
  for (const t of S.all) if (g === '*' || t.g === g) cnt[t.f] = (cnt[t.f] || 0) + 1;
  const list = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b));
  sel.textContent = '';
  const o = document.createElement('option'); o.value = '*'; o.textContent = 'All'; sel.appendChild(o);
  for (const f of list) { const x = document.createElement('option'); x.value = f; x.textContent = f + '  (' + cnt[f] + ')'; sel.appendChild(x); }
  sel.value = cnt[keep] ? keep : '*';
}

function applyFilters(keepSel) {
  const g = $('fGroup').value, stk = $('fStk').value, ww = wwValue(), tier = +$('fTier').value, form = $('fForm').value;
  const q = $('fText').value.trim().toLowerCase();
  const cur = S.view[S.sel];
  S.anchor = -1;   // Shift+click counts from a row of the list as it is now
  let v = S.all.filter(t => (g === '*' || t.g === g) && (ww === '*' || t.w === ww) && (!tier || t.t <= tier) && (stk === '*' || String(t.sk) === stk) &&
    (form === '*' || t.f === form) && (!q || t.n.toLowerCase().includes(q) || (t.c || '').toLowerCase().includes(q)));
  const top = $('fTop').value;
  if (top) {
    const key = top === 'ga' ? (a, b) => a.ga - b.ga || b.a - a.a : (a, b) => b[top] - a[top] || b.a - a.a;
    v = v.slice().sort(key).slice(0, 25);
  }
  const col = COLS.find(c => c.id === S.sortCol) || COLS[8];
  const dir = S.sortDir;
  v.sort((a, b) => {
    const x = col.get(a), y = col.get(b);
    if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
    const r = col.str ? String(x).localeCompare(String(y), undefined, { sensitivity: 'base' }) : x - y;
    return r * dir || (b.a - a.a);
  });
  S.view = v;
  buildHeader();
  $('gridBody').style.height = (v.length * ROWH) + 'px';
  $('count').textContent = v.length.toLocaleString('en') + ' of ' + S.all.length.toLocaleString('en') + ' tactics';
  let idx = keepSel && cur ? v.indexOf(cur) : -1;
  if (idx < 0 && v.length) idx = 0;
  select(idx, true);
  renderRows(true);
}

let lastRange = '';
function renderRows(force) {
  const sc = $('gridScroll');
  const top = Math.max(0, sc.scrollTop - 21);
  const first = Math.max(0, Math.floor(top / ROWH) - 5);
  const last = Math.min(S.view.length, Math.ceil((top + sc.clientHeight) / ROWH) + 5);
  const key = first + ':' + last + ':' + S.sel;
  if (!force && key === lastRange) return;
  lastRange = key;
  const rows = $('gridRows'); rows.textContent = '';
  const cols = visibleCols();
  const frag = document.createDocumentFragment();
  for (let i = first; i < last; i++) {
    const t = S.view[i];
    const r = document.createElement('div');
    r.className = 'row' + (i === S.sel ? ' sel' : '') + (S.marked.has(t.i) ? ' marked' : '') + ' g' + t.g;
    r.style.transform = `translateY(${i * ROWH}px)`;
    r.dataset.i = i;
    for (const c of cols) {
      const d = document.createElement('div');
      d.className = 'cell' + (c.right ? ' right' : '') + (c.id === 't' ? ' tier t' + Math.min(t.t, 6) : '');
      d.style.width = c.w + 'px';
      if (c.check) { d.className += ' chk'; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.tabIndex = -1; cb.checked = S.marked.has(t.i); cb.dataset.i = i; d.appendChild(cb); }
      else { const val = c.show ? c.show(t) : c.get(t); d.textContent = val == null ? '' : val; }
      r.appendChild(d);
    }
    frag.appendChild(r);
  }
  rows.appendChild(frag);
}

function select(i, noScroll) {
  if (i < 0 || i >= S.view.length) { S.sel = -1; showTactic(null); renderRows(true); return; }
  S.sel = i;
  if (!noScroll) {
    const sc = $('gridScroll'); const y = i * ROWH;
    const vis = sc.clientHeight - 21 - ROWH;
    if (y < sc.scrollTop) sc.scrollTop = y; else if (y > sc.scrollTop + vis) sc.scrollTop = y - vis;
  }
  showTactic(S.view[i]);
  renderRows(true);
}

function showTactic(t) {
  $('bCopy').disabled = !t;
  Pitch.draw($('pitchBox'), t);
  if (!t) { $('tName').textContent = ' '; $('tSub').textContent = ' '; $('stats').textContent = ''; return; }
  $('tName').textContent = t.n;
  $('tSub').textContent = GROUP[t.g] + ' · rank ' + t.r + ' · tier ' + t.t + (t.c ? ' · by ' + t.c : '');
  const st = $('stats'); st.textContent = '';
  const tbl = document.createElement('table'); tbl.className = 'kv';
  const add = (k, v) => { const tr = tbl.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = v; };
  add('Average points', fmt(t.a, 2) + '  (95%: ' + fmt(t.lo, 2) + ' – ' + fmt(t.hi, 2) + ')');
  add('Points range', t.min + ' – ' + t.max + '  · median ' + fmt(t.med, 0) + ' · worst 10% ' + fmt(t.p10, 0));
  add('Consistency (SD)', fmt(t.sd, 2));
  add('Titles', fmt(t.ti, 0) + '% of 100 seasons · avg position ' + fmt(t.ap, 2));
  add('Goals per season', fmt(t.gf) + ' for · ' + fmt(t.ga) + ' against');
  add('Home / away points', fmt(t.hp) + ' / ' + fmt(t.awp));
  add('Formation', t.f + (t.w ? ' · ' + t.w : ''));
  add('File', t.file);
  st.appendChild(tbl);
  // finishing positions over the 100 seasons
  const max = Math.max(...t.pos.map(x => x || 0), 1);
  const bars = document.createElement('div'); bars.className = 'bars';
  bars.title = 'League position in each of the 100 seasons';
  t.pos.forEach((n, k) => {
    const c = document.createElement('div'); c.className = 'bar';
    const f = document.createElement('div'); f.className = 'fill'; f.style.height = Math.round((n || 0) / max * 46) + 'px';
    const v = document.createElement('span'); v.className = 'bv'; v.textContent = n || '';
    const l = document.createElement('span'); l.className = 'bl'; l.textContent = k + 1;
    c.title = (k + 1) + ': ' + (n || 0) + ' seasons';
    c.append(v, f, l); bars.appendChild(c);
  });
  const cap = document.createElement('div'); cap.className = 'cap'; cap.textContent = 'League position, 100 seasons';
  st.append(cap, bars);
  if (t.u && /^https:\/\//.test(t.u)) {
    const a = document.createElement('a'); a.href = '#'; a.textContent = 'Tactic thread on the forum';
    a.onclick = (e) => { e.preventDefault(); window.api.openUrl(t.u); };
    st.appendChild(a);
  }
}

function setStatus(msg, kind) {
  $('stMid').textContent = msg || '';
  $('stMid').className = 'panel' + (kind ? ' ' + kind : '');
}
function showFolder() { $('folder').textContent = S.folder ? 'Folder: ' + S.folder : 'No folder chosen yet. The first copy will ask for one.'; }

/* Question in the app's own dialog (not a Windows message box). Resolves with the index of the button, or -1 (Esc). */
function ask(message, detail, buttons, def) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    const title = document.createElement('div'); title.className = 'dlgTitle'; title.textContent = 'CM Tactic Ranks';
    const body = document.createElement('div'); body.className = 'dlgBody';
    const m = document.createElement('p'); m.className = 'askMsg'; m.textContent = message; body.appendChild(m);
    if (detail) { const p = document.createElement('p'); p.className = 'askDetail'; p.textContent = detail; body.appendChild(p); }
    const row = document.createElement('div'); row.className = 'dlgButtons';
    let answer = -1;
    buttons.forEach((label, i) => {
      const b = document.createElement('button'); b.className = 'btn' + (i === def ? ' def' : ''); b.textContent = label;
      b.onclick = () => { answer = i; d.close(); };
      row.appendChild(b);
    });
    d.append(title, body, row);
    d.addEventListener('close', () => { d.remove(); resolve(answer); });
    document.body.appendChild(d);
    d.showModal();
    row.children[def || 0].focus();
  });
}

async function copyOne(t) {
  let r = await window.api.copyTactic(t.i);
  if (r.exists) {
    const k = await ask(r.name + ' already exists in this folder and is a different file.', 'Replace it with the benchmark\'s version of "' + t.n + '"?', ['Replace', 'Cancel'], 1);
    r = k === 0 ? await window.api.copyTactic(t.i, true) : { ok: false, canceled: true, folder: r.folder };
  }
  if (r.folder) { S.folder = r.folder; showFolder(); }
  if (r.ok) setStatus(r.same ? `"${t.n}" is already in the folder (same file).` : `Copied "${t.n}" to ${r.file}`, 'ok');
  else setStatus(r.canceled ? '' : 'Could not copy: ' + r.error, r.canceled ? '' : 'err');
}
async function copySelected() {
  const t = S.view[S.sel]; if (!t) return;
  await copyOne(t);
}

function toggleMark(i) {
  const t = S.view[i]; if (!t) return;
  if (S.marked.has(t.i)) S.marked.delete(t.i); else S.marked.add(t.i);
  updateMarks();
}
function markRange(a, b) {
  const [x, y] = a < b ? [a, b] : [b, a];
  for (let k = x; k <= y; k++) S.marked.add(S.view[k].i);
  updateMarks();
}
function updateMarks() {
  const n = S.marked.size;
  $('markInfo').textContent = n ? n + ' ticked' + (n > MAXCMP ? ' (compare takes up to ' + MAXCMP + ')' : '') + ': ' + [...S.marked].slice(0, 6).map(i => S.all[i].n).join(', ') + (n > 6 ? ', ...' : '')
    : 'Tick tactics (box, Ctrl+click, Shift+click, Space or Tick All Shown) to compare or copy several at once.';
  $('bCompare').disabled = n < 2 || n > MAXCMP;
  $('bCompare').textContent = 'Compare' + (n ? ' (' + n + ')' : '');
  $('bCopyMarked').disabled = !n;
  $('bCopyMarked').textContent = 'Copy Ticked To Folder' + (n ? ' (' + n + ')' : '');
  $('bUnmark').disabled = !n;
  renderRows(true);
}

async function copyMarked() {
  const list = [...S.marked]; if (!list.length) return;
  setStatus('Copying ' + list.length + ' tactics...');
  let r = await window.api.copyMany(list);
  if (r.clash) {
    const c = r.clash;
    const k = await ask(c.length + ' of the files already exist in this folder with different content.',
      c.slice(0, 15).join('\n') + (c.length > 15 ? '\n...' : ''), ['Replace them', 'Skip them', 'Cancel'], 1);
    r = k === 0 || k === 1 ? await window.api.copyMany(list, k === 0 ? 'replace' : 'skip') : { ok: false, canceled: true, folder: r.folder };
  }
  if (r.folder) { S.folder = r.folder; showFolder(); }
  if (!r.ok) { if (!r.canceled) setStatus('Could not copy: ' + r.error, 'err'); else setStatus(''); return; }
  const parts = [r.written + ' copied'];
  if (r.same) parts.push(r.same + ' already there');
  if (r.skipped) parts.push(r.skipped + ' skipped (different file with the same name)');
  if (r.failed && r.failed.length) parts.push(r.failed.length + ' failed: ' + r.failed.join(', '));
  setStatus(parts.join(', ') + ' → ' + r.folder, r.failed && r.failed.length ? 'err' : 'ok');
}

// ---------------------------------------------------------------- compare
const CMP_ROWS = [
  ['Group · rank · tier', t => GSHORT[t.g] + ' · ' + t.r + ' · tier ' + t.t, null],
  ['Average points', t => fmt(t.a, 2), t => t.a, 1],
  ['95% range', t => fmt(t.lo, 1) + ' – ' + fmt(t.hi, 1), t => t.lo, 1],
  ['Consistency (SD)', t => fmt(t.sd, 2), t => t.sd, -1],
  ['Worst 10% of seasons', t => fmt(t.p10, 0), t => t.p10, 1],
  ['Min – max points', t => t.min + ' – ' + t.max, t => t.min, 1],
  ['Titles %', t => fmt(t.ti, 0), t => t.ti, 1],
  ['Average position', t => fmt(t.ap, 2), t => t.ap, -1],
  ['Goals for', t => fmt(t.gf), t => t.gf, 1],
  ['Goals against', t => fmt(t.ga), t => t.ga, -1],
  ['Goal difference', t => fmt(t.gd), t => t.gd, 1],
  ['Home / away points', t => fmt(t.hp) + ' / ' + fmt(t.awp), t => t.hp + t.awp, 1],
  ['Formation', t => t.f + (t.w ? ' · ' + t.w : ''), null],
  ['Creator', t => t.c || '?', null],
];

function openCompare() {
  const list = [...S.marked].slice(0, MAXCMP).map(i => S.all[i]);
  if (list.length < 2) return;
  const body = $('cmpBody'); body.textContent = '';
  body.style.gridTemplateColumns = '150px repeat(' + list.length + ', minmax(0, 1fr))';
  const cell = (cls, txt) => { const d = document.createElement('div'); d.className = cls; if (txt != null) d.textContent = txt; body.appendChild(d); return d; };
  cell('cHead', '');
  for (const t of list) {
    const h = cell('cHead cName', t.n); h.title = t.n;
  }
  cell('cLbl', '');
  for (const t of list) { const p = cell('cPitch'); Pitch.draw(p, t); }
  for (const [label, show, val, dir] of CMP_ROWS) {
    cell('cLbl', label);
    let best = null;
    if (val) { const vs = list.map(val); best = dir > 0 ? Math.max(...vs) : Math.min(...vs); }
    for (const t of list) cell('cVal' + (val && val(t) === best ? ' best' : ''), show(t));
  }
  cell('cLbl', 'League position');
  for (const t of list) {
    const c = cell('cVal'); const max = Math.max(...t.pos.map(x => x || 0), 1);
    const bars = document.createElement('div'); bars.className = 'bars small';
    t.pos.slice(0, 8).forEach((n, k) => {
      const b = document.createElement('div'); b.className = 'bar'; b.title = (k + 1) + ': ' + (n || 0) + ' seasons';
      const f = document.createElement('div'); f.className = 'fill'; f.style.height = Math.round((n || 0) / max * 30) + 'px';
      const l = document.createElement('span'); l.className = 'bl'; l.textContent = k + 1;
      b.append(f, l); bars.appendChild(b);
    });
    c.appendChild(bars);
  }
  cell('cLbl', '');
  for (const t of list) {
    const c = cell('cVal cBtns');
    const b1 = document.createElement('button'); b1.className = 'btn'; b1.textContent = 'Copy .tct';
    b1.onclick = () => copyOne(t);
    const b2 = document.createElement('button'); b2.className = 'btn'; b2.textContent = 'Remove';
    b2.onclick = () => { S.marked.delete(t.i); updateMarks(); if (S.marked.size >= 2) openCompare(); else closeCompare(); };
    c.append(b1, b2);
  }
  $('cmpTitle').textContent = 'Compare ' + list.length + ' tactics · green = best value';
  $('compare').hidden = false;
}
function closeCompare() { $('compare').hidden = true; $('grid').focus(); }

function applyTheme(t) {
  S.theme = t === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = S.theme;
  $('thDark').classList.toggle('on', S.theme === 'dark');
  $('thLight').classList.toggle('on', S.theme === 'light');
}
function setTheme(t) { applyTheme(t); window.api.setSettings({ theme: S.theme }); }

async function init() {
  const [d, s] = await Promise.all([window.api.getData(), window.api.getSettings()]);
  d.tactics.forEach((t, i) => { t.i = i; });
  S.all = d.tactics; S.meta = d.meta; S.folder = s.folder || '';
  applyTheme(s.theme);
  S.colOrder = Array.isArray(s.colOrder) ? s.colOrder : []; S.colHidden = new Set(Array.isArray(s.colHidden) ? s.colHidden : []);
  $('thDark').onclick = () => setTheme('dark');
  $('thLight').onclick = () => setTheme('light');
  const f = s.filters || {};
  if (f.group) $('fGroup').value = f.group;
  if (f.ww) setWW(f.ww);
  if (f.tier != null) $('fTier').value = String(f.tier);
  fillFormations();
  showFolder();
  $('stLeft').textContent = 'Data: ' + (d.meta.date || '') + (d.meta.commit ? ' (' + d.meta.commit + ')' : '');
  $('stRight').textContent = 'v' + d.version;
  $('aboutBody').innerHTML = '';
  const ab = $('aboutBody');
  const p = (txt) => { const e = document.createElement('p'); e.textContent = txt; ab.appendChild(e); return e; };
  p('CM Tactic Ranks ' + d.version);
  p('Rankings come from the Tactic Benchmark League of the champman0102 community: every tactic played 100 seasons with PAS Giannina (identical players, mini Greek database by Tapani) against the 3.68 AI. ' +
    d.meta.count + ' tactics, data of ' + (d.meta.date || '?') + '. Source: ' + d.meta.source);
  p('Final data: 2026 is the last year of the Tactic Benchmark League (running since 2021). No new tactics will be added; everything stays online. 5,065 tactics played 100 seasons each: 2,341 Human, 477 Spectral test tactics and 2,247 Spec formation tests. Thanks to Spectral and to everyone who made, sent and discussed tactics.');
  p('The tactics belong to their creators. Positions on the pitch are worked out with the game\'s own routine from cm0102.exe 3.9.68, so they match the game\'s tactics screen.');
  p('Results are for the original 3.68 match engine. In other versions, or in the Bosman Edition, the order can differ.');
  p('Free and open source software (MIT license): everyone can take the code.');
  { const e = document.createElement('p'), a = document.createElement('a'); a.href = 'https://github.com/Executor21/CM-Tactic-Ranks'; a.target = '_blank'; a.textContent = 'github.com/Executor21/CM-Tactic-Ranks'; e.appendChild(a); ab.appendChild(e); }
  p('\u00a9 2026 Executor21');

  const saveFilters = () => window.api.setSettings({ filters: { group: $('fGroup').value, ww: wwValue(), tier: +$('fTier').value } });
  for (const id of ['fGroup', 'fTier']) $(id).onchange = () => { if (id === 'fGroup') fillFormations(); saveFilters(); applyFilters(false); };
  for (const r of document.querySelectorAll('input[name=ww]')) r.onchange = () => { saveFilters(); applyFilters(false); };
  $('fForm').onchange = () => applyFilters(false);
  $('fStk').onchange = () => applyFilters(false);
  $('fTop').onchange = () => {
    const v = $('fTop').value;
    if (v) { S.sortCol = v; S.sortDir = v === 'ga' ? 1 : -1; }
    applyFilters(false);
  };
  let tm; $('fText').oninput = () => { $('fClear').hidden = !$('fText').value; clearTimeout(tm); tm = setTimeout(() => applyFilters(false), 120); };
  $('fText').onkeydown = (e) => { if (e.key === 'Escape' && $('fText').value) { e.preventDefault(); $('fClear').onclick(); } };
  $('fClear').hidden = true;
  $('fClear').onclick = () => { $('fText').value = ''; $('fClear').hidden = true; applyFilters(true); $('fText').focus(); };
  $('bReset').onclick = () => {
    $('fGroup').value = 'H'; setWW('*'); $('fTier').value = '0'; $('fStk').value = '*'; $('fTop').value = ''; $('fText').value = ''; $('fClear').hidden = true;
    fillFormations(); $('fForm').value = '*'; S.sortCol = 'a'; S.sortDir = -1; saveFilters(); applyFilters(false); setStatus('Filters reset.');
  };
  $('bCompare').onclick = openCompare;
  $('bCopyMarked').onclick = copyMarked;
  $('bTickAll').onclick = () => { for (const t of S.view) S.marked.add(t.i); updateMarks(); };
  $('bUnmark').onclick = () => { S.marked.clear(); updateMarks(); };
  $('cmpClose').onclick = closeCompare;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('compare').hidden) { e.preventDefault(); closeCompare(); } });
  $('gridScroll').onscroll = () => renderRows(false);
  window.onresize = () => renderRows(true);
  $('gridRows').onmousedown = (e) => {
    const r = e.target.closest('.row'); if (!r) return;
    const i = +r.dataset.i;
    if (e.target.type === 'checkbox') { e.preventDefault(); toggleMark(i); S.anchor = i; }
    else if (e.shiftKey && S.anchor >= 0) { e.preventDefault(); markRange(S.anchor, i); }
    else if (e.ctrlKey || e.metaKey) { toggleMark(i); S.anchor = i; }
    else S.anchor = i;
    select(i, true); $('grid').focus();
  };
  $('gridRows').onclick = (e) => { if (e.target.type === 'checkbox') e.preventDefault(); };
  $('gridRows').ondblclick = (e) => { if (e.target.closest('.row')) copySelected(); };
  $('grid').onkeydown = (e) => {
    const page = Math.max(1, Math.floor(($('gridScroll').clientHeight - 21) / ROWH) - 1);
    const k = { ArrowDown: 1, ArrowUp: -1, PageDown: page, PageUp: -page }[e.key];
    if (k) { e.preventDefault(); select(Math.max(0, Math.min(S.view.length - 1, S.sel + k))); }
    else if (e.key === 'Home') { e.preventDefault(); select(0); }
    else if (e.key === 'End') { e.preventDefault(); select(S.view.length - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); copySelected(); }
    else if (e.key === ' ') { e.preventDefault(); if (S.sel >= 0) { toggleMark(S.sel); S.anchor = S.sel; } }
  };
  $('bCopy').onclick = copySelected;
  $('bFolder').onclick = async () => { const f2 = await window.api.chooseFolder(); if (f2) { S.folder = f2; showFolder(); } };
  $('bOpen').onclick = async () => { const r = await window.api.openFolder(); if (!r.ok) setStatus(r.error, 'err'); };
  $('colsOk').onclick = () => $('cols').close();
  $('colsReset').onclick = () => { S.colOrder = []; S.colHidden.clear(); saveCols(); buildHeader(); renderRows(true); openColumns(); };
  $('aboutOk').onclick = () => $('about').close();
  window.api.onMenu((a) => {
    if (a === 'copy') copySelected();
    else if (a === 'chooseFolder') $('bFolder').onclick();
    else if (a === 'openFolder') $('bOpen').onclick();
    else if (a === 'find') { $('fText').focus(); $('fText').select(); }
    else if (a === 'about') $('about').showModal();
    else if (a === 'columns') openColumns();
    else if (a === 'themeDark') setTheme('dark');
    else if (a === 'themeLight') setTheme('light');
  });
  updateMarks();
  applyFilters(false);
  $('grid').focus();
}

init();
