// Puente seguro entre la interfaz y el proceso principal.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const invoke = (ch) => (...args) => ipcRenderer.invoke(ch, ...args);

contextBridge.exposeInMainWorld('api', {
  onMenu: (fn) => ipcRenderer.on('menu', (_e, cmd) => fn(cmd)),
  setDirty: invoke('app:set-dirty'),
  setTitle: invoke('app:set-title'),
  closeNow: invoke('app:close-now'),
  appVersion: invoke('app:version'),
  onUpdate: (fn) => ipcRenderer.on('update', (_e, status) => fn(status)),
  updateStatus: invoke('update:status'),
  checkUpdates: invoke('update:check'),
  installUpdate: invoke('update:install'),
  openExternal: invoke('shell:external'),
  smokeDir: invoke('app:smoke-dir'),
  smokeOnly: invoke('app:smoke-only'),
  smokeLong: invoke('app:smoke-long'),
  initialFile: invoke('app:initial-file'),
  openProject: invoke('project:open'),
  saveProject: invoke('project:save'),
  fetchPlaylist: invoke('playlist:fetch'),
  // MusicBrainz / Cover Art Archive: (url, 'json' | 'dataUrl') → { ok, status, data }.
  mbFetch: invoke('mb:fetch'),
  saveTextFile: invoke('file:save-text'),
  canFetchPlaylist: () => true,
  openCue: invoke('cue:open'),
  readCue: invoke('cue:read'),
  // Ruta real de un archivo soltado en la ventana (arrastrar y soltar).
  pathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch { return ''; } },
  exportPdf: invoke('export:pdf'),
  exportPng: invoke('export:png'),
  exportLabels: invoke('export:labels'),
  exportLabelPng: invoke('export:label-png'),
  exportTray: invoke('export:tray'),
  exportCalibration: invoke('export:calibration'),
  // Grabar CD: carpeta donde se guardan los WAV.
  pickOutputFolder: invoke('burn:pick-folder'),
  writeOutput: invoke('burn:write'),
  finishOutput: invoke('burn:finish'),
  // Grabar CD directamente en la grabadora (sólo Windows, IMAPI2).
  canBurnDisc: () => (process.platform === 'win32' ? { available: true } : { available: false, reason: 'platform' }),
  burnDrives: invoke('burn:drives'),
  burnPrepare: invoke('burn:prepare'),
  burnWriteTrack: invoke('burn:track'),
  burnDisc: invoke('burn:disc'),
  burnCancel: invoke('burn:cancel'),
  burnDiscard: invoke('burn:discard'),
  onBurnProgress: (fn) => {
    const listener = (_e, msg) => fn(msg);
    ipcRenderer.on('burn:progress', listener);
    return () => ipcRenderer.removeListener('burn:progress', listener);
  },
  smokeFixtures: invoke('app:smoke-fixtures'),
  showInFolder: invoke('shell:show'),
  openPath: invoke('shell:open'),
  listTemplates: invoke('templates:list'),
  saveTemplate: invoke('templates:save'),
  deleteTemplate: invoke('templates:delete'),
  exportTemplate: invoke('templates:export'),
  importTemplate: invoke('templates:import'),
  printPayload: invoke('print:payload'),
  printReady: invoke('print:ready'),
  smokeCapture: invoke('smoke:capture'),
  smokeDone: invoke('smoke:done'),
});
