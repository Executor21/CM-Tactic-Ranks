'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  getData: () => ipcRenderer.invoke('data:get'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (p) => ipcRenderer.invoke('settings:set', p),
  chooseFolder: () => ipcRenderer.invoke('folder:choose'),
  openFolder: () => ipcRenderer.invoke('folder:open'),
  copyTactic: (i, replaceOk) => ipcRenderer.invoke('tactic:copy', i, !!replaceOk),
  copyMany: (list, mode) => ipcRenderer.invoke('tactic:copyMany', list, mode || null),
  openUrl: (u) => ipcRenderer.invoke('open-url', u),
  onMenu: (fn) => ipcRenderer.on('menu', (_e, a) => fn(a)),
});
