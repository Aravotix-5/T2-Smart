const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aravotix', {
  list: () => ipcRenderer.invoke('list'),
  create: name => ipcRenderer.invoke('create', name),
  open: id => ipcRenderer.invoke('open', id),
  save: (id, notes) => ipcRenderer.invoke('save', id, notes),
  saveNow: (id, notes) => ipcRenderer.sendSync('save-now', id, notes)
});
