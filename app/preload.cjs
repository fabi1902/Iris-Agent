const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('iris', { senden: (t, o = {}) => ipcRenderer.send('ui', { ...o, t }), auf: (f) => ipcRenderer.on('haupt', (_, m) => f(m)) });
