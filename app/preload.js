const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('werk', {
  aufStand: fn => { ipcRenderer.on('stand', (_, stand) => fn(stand)); },
  aufRoehre: fn => { ipcRenderer.on('roehre', (_, k) => fn(k)); },
  tat: name => ipcRenderer.send('tat', String(name)),
  oeffne: id => ipcRenderer.send('oeffne', String(id)),
  bereit: () => ipcRenderer.send('bereit'),
});
