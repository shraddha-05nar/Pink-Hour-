const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pinkDesktop', {
  updateTimer: state => ipcRenderer.send('pink:timer-state', state),
  onCommand: callback => {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('pink:timer-command', (_event, command) => {
      if (['pause-resume', 'end', 'hide'].includes(command)) callback(command);
    });
  },
});
