// Puente de la ventana oculta de exportación: sólo recoge su encargo y avisa al acabar.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  printPayload: () => ipcRenderer.invoke('print:payload'),
  printReady: (error) => ipcRenderer.invoke('print:ready', error),
});
