const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pinkTomato', {
  onState: callback => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('pink:widget-state', (_event, state) => callback(state));
  },
  menu: () => ipcRenderer.send('pink:widget-menu'),
  openApp: () => ipcRenderer.send('pink:widget-open-app'),
  hide: () => ipcRenderer.send('pink:widget-hide'),
  resize: () => ipcRenderer.send('pink:widget-resize'),
  dragStart: () => ipcRenderer.send('pink:widget-drag-start'),
  dragMove: () => ipcRenderer.send('pink:widget-drag-move'),
  dragEnd: () => ipcRenderer.send('pink:widget-drag-end'),
});
