const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Info disco
  getDiskInfo: () => ipcRenderer.invoke('get-disk-info'),

  // Scansione (restituisce Promise)
  scan: (categories) => ipcRenderer.invoke('scan', categories),

  // Pulizia (evento bidirezionale)
  startClean: (categories) => ipcRenderer.send('clean', categories),
  onCleanLog:      (cb) => ipcRenderer.on('clean-log',      (_, msg)  => cb(msg)),
  onCleanProgress: (cb) => ipcRenderer.on('clean-progress', (_, data) => cb(data)),
  onCleanDone:     (cb) => ipcRenderer.on('clean-done',     (_, data) => cb(data)),
  removeCleanListeners: () => {
    ipcRenderer.removeAllListeners('clean-log');
    ipcRenderer.removeAllListeners('clean-progress');
    ipcRenderer.removeAllListeners('clean-done');
  },

  // Controlli finestra
  minimizeWindow: () => ipcRenderer.send('minimize-window'),
  maximizeWindow: () => ipcRenderer.send('maximize-window'),
  closeWindow:    () => ipcRenderer.send('close-window'),

  // Apri cartella in Explorer
  openFolder: (p) => ipcRenderer.send('open-folder', p),
});