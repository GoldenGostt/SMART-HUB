'use strict';
const { contextBridge, ipcRenderer } = require('electron');

// Puente seguro entre la interfaz y el sistema
contextBridge.exposeInMainWorld('hub', {
  open: (target, opts) => ipcRenderer.invoke('hub:open', target, opts),
  quit: () => ipcRenderer.invoke('hub:quit'),
  isFullscreen: () => ipcRenderer.invoke('hub:isFullscreen'),
  toggleFullscreen: () => ipcRenderer.invoke('hub:toggleFullscreen'),
  getAutostart: () => ipcRenderer.invoke('hub:getAutostart'),
  setAutostart: enabled => ipcRenderer.invoke('hub:setAutostart', enabled),
  volume: action => ipcRenderer.invoke('hub:volume', action),
  displaySettings: () => ipcRenderer.invoke('hub:displaySettings'),
  sysinfo: () => ipcRenderer.invoke('hub:sysinfo'),
});
