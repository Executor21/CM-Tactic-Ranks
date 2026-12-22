'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_NAME = 'CM Tactic Ranks';
app.setName(APP_NAME);
// settings in %APPDATA%\CM Tactic Ranks, also for the portable exe
app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));

let win = null;
let DATA = null;           // { meta, tactics: [...] }, tactics[i].b = .tct bytes (base64)

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch (e) { return {}; } }
function writeSettings(obj) {
  try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(obj, null, 2)); } catch (e) { /* ignore */ }
}
function patchSettings(p) { const s = { ...readSettings(), ...p }; writeSettings(s); return s; }

function loadData() {
  if (!DATA) DATA = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'tactics.json'), 'utf8'));
  return DATA;
}

const send = (action) => { if (win && !win.isDestroyed()) win.webContents.send('menu', action); };

function buildMenu() {
  const meta = loadData().meta;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '&File', submenu: [
      { label: '&Copy Tactic To Folder', accelerator: 'CmdOrCtrl+S', click: () => send('copy') },
      { type: 'separator' },
      { label: 'C&hoose Tactics Folder…', click: () => send('chooseFolder') },
      { label: '&Open Tactics Folder', click: () => send('openFolder') },
      { type: 'separator' },
      { label: 'E&xit', click: () => app.quit() },
    ] },
    { label: '&Edit', submenu: [
      { label: '&Find', accelerator: 'CmdOrCtrl+F', click: () => send('find') },
      { role: 'copy' }, { role: 'selectAll' },
    ] },
    { label: '&View', submenu: [
      { label: '&Columns...', click: () => send('columns') },
      { type: 'separator' },
      { label: '&Dark Theme', click: () => send('themeDark') },
      { label: '&Light Theme', click: () => send('themeLight') },
    ] },
    { label: '&Help', submenu: [
      { label: 'Tactic Benchmark &Website', click: () => shell.openExternal(meta.site) },
      { label: 'Benchmark &Data (GitLab)', click: () => shell.openExternal(meta.source) },
      { label: 'Forum &Topic', click: () => shell.openExternal('https://champman0102.co.uk/viewtopic.php?t=3031') },
      { type: 'separator' },
      { label: '&About ' + APP_NAME, click: () => send('about') },
    ] },
  ]));
}

function createWindow() {
  const s = readSettings();
  const b = s.bounds || {};
  win = new BrowserWindow({
    width: b.width || 1280, height: b.height || 800, x: b.x, y: b.y, minWidth: 900, minHeight: 560,
    title: APP_NAME, backgroundColor: '#ffffff', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (s.maximized) win.maximize();
  buildMenu();
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); });
  win.on('close', () => {
    const cur = readSettings();
    cur.maximized = win.isMaximized();
    if (!win.isMaximized() && !win.isMinimized()) cur.bounds = win.getBounds();
    writeSettings(cur);
  });
  win.on('closed', () => { win = null; });
}

// ---------------------------------------------------------------- IPC
ipcMain.handle('data:get', () => {
  const d = loadData();
  return { meta: d.meta, version: app.getVersion().replace(/\.0$/, ''), tactics: d.tactics.map(({ b, ...rest }) => rest) };
});
ipcMain.handle('settings:get', () => readSettings());
ipcMain.handle('settings:set', (_e, p) => patchSettings(p));

ipcMain.handle('folder:choose', async () => {
  const s = readSettings();
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose the folder to put tactics in (for example the game\'s Tactics folder)',
    defaultPath: s.folder || undefined, properties: ['openDirectory', 'createDirectory'],
  });
  if (r.canceled || !r.filePaths.length) return null;
  patchSettings({ folder: r.filePaths[0] });
  return r.filePaths[0];
});

ipcMain.handle('folder:open', async () => {
  const f = readSettings().folder;
  if (!f) return { ok: false, error: 'No folder chosen yet.' };
  const err = await shell.openPath(f);
  return err ? { ok: false, error: err } : { ok: true };
});

// Windows file name from the benchmark's file name
function safeName(n) {
  let s = String(n).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '');
  if (!/\.tct$/i.test(s)) s += '.tct';
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s)) s = '_' + s;
  return s;
}

async function targetFolder() {
  const folder = readSettings().folder;
  if (folder && fs.existsSync(folder)) return folder;
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose the folder to put tactics in (for example the game\'s Tactics folder)',
    defaultPath: folder || undefined, properties: ['openDirectory', 'createDirectory'],
  });
  if (r.canceled || !r.filePaths.length) return null;
  patchSettings({ folder: r.filePaths[0] });
  return r.filePaths[0];
}
function writeFileSafe(file, bytes) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, bytes);
  fs.renameSync(tmp, file);
}

// The "already exists" questions are asked by the window with its own dialog (same look as the app):
// the first call answers { exists } / { clash }, the window asks and calls again with its answer.
ipcMain.handle('tactic:copy', async (_e, index, replaceOk) => {
  const t = loadData().tactics[index];
  if (!t) return { ok: false, error: 'Unknown tactic.' };
  const folder = await targetFolder();
  if (!folder) return { ok: false, canceled: true };
  const bytes = Buffer.from(t.b, 'base64');
  const file = path.join(folder, safeName(t.file));
  try {
    if (fs.existsSync(file)) {
      const old = fs.readFileSync(file);
      if (old.equals(bytes)) return { ok: true, file, same: true, folder };
      if (!replaceOk) return { ok: false, exists: true, name: path.basename(file), folder };
    }
    writeFileSafe(file, bytes);
    return { ok: true, file, folder };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// Several tactics at once. Files that exist with other content are listed in one question.
ipcMain.handle('tactic:copyMany', async (_e, list, mode) => {
  const all = loadData().tactics;
  const items = [...new Set(Array.isArray(list) ? list : [])].map(i => all[i]).filter(Boolean);
  if (!items.length) return { ok: false, error: 'Nothing ticked.' };
  const folder = await targetFolder();
  if (!folder) return { ok: false, canceled: true };
  const plan = []; const names = new Set(); const clash = [];
  for (const t of items) {
    let name = safeName(t.file);
    // two ticked tactics with the same file name: keep both
    for (let k = 2; names.has(name.toLowerCase()); k++) name = safeName(t.file.replace(/\.tct$/i, '') + ' (' + k + ')');
    names.add(name.toLowerCase());
    const file = path.join(folder, name); const bytes = Buffer.from(t.b, 'base64');
    let state = 'new';
    try { if (fs.existsSync(file)) state = fs.readFileSync(file).equals(bytes) ? 'same' : 'differs'; } catch (e) { state = 'differs'; }
    if (state === 'differs') clash.push(name);
    plan.push({ t, file, bytes, state });
  }
  if (clash.length && mode !== 'replace' && mode !== 'skip') return { ok: false, clash, folder };
  const replace = mode === 'replace';
  let written = 0, same = 0, skipped = 0; const failed = [];
  for (const p of plan) {
    if (p.state === 'same') { same++; continue; }
    if (p.state === 'differs' && !replace) { skipped++; continue; }
    try { writeFileSafe(p.file, p.bytes); written++; } catch (e) { failed.push(p.t.n); }
  }
  return { ok: true, folder, written, same, skipped, failed };
});

ipcMain.handle('open-url', (_e, url) => { if (/^https:\/\//.test(String(url))) shell.openExternal(url); });

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
