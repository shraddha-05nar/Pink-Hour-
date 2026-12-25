const { app, BrowserWindow, Menu, ipcMain, screen } = require('electron');
const path = require('node:path');
const { sanitizeTimerState, resizedWidgetBounds, WIDGET_SIZES, draggedWidgetPosition, clampWidgetPosition, widgetAnchorPosition } = require('./state.cjs');

const APP_URL = 'http://127.0.0.1:4177/';
const APP_ORIGIN = new URL(APP_URL).origin;
const WIDGET_WIDTH = WIDGET_SIZES.regular.width;
const WIDGET_HEIGHT = WIDGET_SIZES.regular.height;
let mainWindow, widgetWindow, widgetReady = false, quitting = false;
let state = { active: false, visible: false };
let savedBounds = null, widgetCompact = false, dragSession = null;

app.setName('PINK HOUR');
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => revealApp());
  app.whenReady().then(createMainWindow);
}

function revealApp() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    title: 'PINK HOUR',
    width: 1200, height: 850, minWidth: 700, minHeight: 500,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  // Only the local Pink Hour app has access to the desktop bridge.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    try { if (new URL(url).origin !== APP_ORIGIN) event.preventDefault(); }
    catch { event.preventDefault(); }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.on('close', event => {
    if (!quitting && state.active && state.visible && widgetWindow && widgetWindow.isVisible()) {
      // Keep exactly one timer running while the dashboard is hidden.
      event.preventDefault();
      mainWindow.minimize();
    }
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (!quitting) app.quit();
  });
  mainWindow.webContents.on('render-process-gone', () => {
    state = { active: false, visible: false };
    if (widgetWindow && !widgetWindow.isDestroyed()) widgetWindow.hide();
  });
  mainWindow.loadURL(APP_URL).catch(error => console.error('Unable to load PINK HOUR:', error));
}

function placement() {
  const bounds = mainWindow && !mainWindow.isDestroyed() ? mainWindow.getBounds() : screen.getPrimaryDisplay().workArea;
  const area = screen.getDisplayMatching(bounds).workArea;
  return {x:area.x + Math.max(0, area.width-WIDGET_WIDTH-35),y:area.y+45,width:WIDGET_WIDTH,height:WIDGET_HEIGHT};
}

function ensureWidget() {
  if (widgetWindow && !widgetWindow.isDestroyed()) return;
  widgetReady = false;
  const bounds = savedBounds || placement();
  widgetWindow = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    title: 'PINK HOUR · Cat Pomodoro',
    webPreferences: {
      preload: path.join(__dirname, 'tomato-preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  widgetWindow.removeMenu();
  widgetWindow.setAlwaysOnTop(true, 'floating');
  widgetWindow.webContents.setWindowOpenHandler(() => ({action:'deny'}));
  widgetWindow.webContents.on('will-navigate', event => event.preventDefault());
  widgetWindow.on('close', event => {
    if (quitting) return;
    event.preventDefault();
    hideWidget();
  });
  widgetWindow.on('move', () => {
    if (!widgetWindow.isDestroyed()) savedBounds = widgetWindow.getBounds();
  });
  widgetWindow.on('blur', () => { endWidgetDrag(); });
  widgetWindow.on('hide', () => { endWidgetDrag(); });
  widgetWindow.on('closed', () => { dragSession=null; widgetWindow=null; widgetReady=false; });
  widgetWindow.webContents.on('did-finish-load', () => {
    widgetReady=true;
    refreshWidget();
  });
  widgetWindow.loadFile(path.join(__dirname, 'tomato.html')).catch(console.error);
}

function refreshWidget() {
  if (!state.active || !state.visible) {
    if (widgetWindow && !widgetWindow.isDestroyed()) widgetWindow.hide();
    return;
  }
  ensureWidget();
  if (!widgetReady || !widgetWindow || widgetWindow.isDestroyed()) return;
  widgetWindow.webContents.send('pink:widget-state', {...state,compact:widgetCompact});
  if (!widgetWindow.isVisible()) widgetWindow.showInactive();
}

function sendCommand(command) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('pink:timer-command',command);
}

function hideWidget() {
  state={...state,visible:false};
  sendCommand('hide');
  if (widgetWindow && !widgetWindow.isDestroyed()) widgetWindow.hide();
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible() && !mainWindow.isMinimized()) revealApp();
}

function toggleWidgetSize() {
  if (!widgetWindow || widgetWindow.isDestroyed()) return;
  endWidgetDrag();
  widgetCompact=!widgetCompact;
  const bounds=widgetWindow.getBounds();
  const workArea=screen.getDisplayMatching(bounds).workArea;
  savedBounds=resizedWidgetBounds(bounds,workArea,widgetCompact);
  widgetWindow.setBounds(savedBounds);
  refreshWidget();
}

// Windows transparent windows can ignore CSS app-region: drag, particularly
// on transformed artwork. Use native window positions instead, with Electron's
// DIP cursor coordinates so the same logic works across DPI-scaled displays.
function beginWidgetDrag() {
  if(!widgetWindow || widgetWindow.isDestroyed() || !widgetWindow.isVisible())return;
  dragSession={bounds:widgetWindow.getBounds(),cursor:screen.getCursorScreenPoint()};
}
function moveWidgetDrag() {
  if(!dragSession || !widgetWindow || widgetWindow.isDestroyed())return;
  const position=draggedWidgetPosition(dragSession.bounds,dragSession.cursor,screen.getCursorScreenPoint());
  const current=widgetWindow.getBounds();
  if(current.x!==position.x || current.y!==position.y)widgetWindow.setPosition(position.x,position.y);
}
function endWidgetDrag() {
  if(!dragSession)return;
  dragSession=null;
  if(!widgetWindow || widgetWindow.isDestroyed())return;
  const bounds=widgetWindow.getBounds();
  const workArea=screen.getDisplayMatching(bounds).workArea;
  const position=clampWidgetPosition(bounds,workArea);
  if(bounds.x!==position.x || bounds.y!==position.y)widgetWindow.setPosition(position.x,position.y);
  savedBounds=widgetWindow.getBounds();
}

function moveWidgetToAnchor(anchor) {
  endWidgetDrag();
  if(!widgetWindow || widgetWindow.isDestroyed())return;
  const bounds=widgetWindow.getBounds();
  const workArea=screen.getDisplayMatching(bounds).workArea;
  const position=widgetAnchorPosition(bounds,workArea,anchor);
  if(!position)return;
  widgetWindow.setPosition(position.x,position.y);
  savedBounds=widgetWindow.getBounds();
}

function trustedApp(event) {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return false;
  try {
    return event.senderFrame.parent === null && new URL(event.senderFrame.url).origin === APP_ORIGIN;
  } catch { return false; }
}

function trustedWidget(event) {
  return !!widgetWindow && !widgetWindow.isDestroyed() && event.sender === widgetWindow.webContents;
}
ipcMain.on('pink:timer-state', (event, raw) => {
  if (!trustedApp(event)) return;
  const next = sanitizeTimerState(raw);
  if (!next) return;
  state=next;
  refreshWidget();
});
ipcMain.on('pink:widget-open-app', event => {
  if (trustedWidget(event)) revealApp();
});
ipcMain.on('pink:widget-hide', event => {
  if (trustedWidget(event)) hideWidget();
});
ipcMain.on('pink:widget-resize', event => {
  if (trustedWidget(event)) toggleWidgetSize();
});
ipcMain.on('pink:widget-drag-start', event => {
  if(trustedWidget(event))beginWidgetDrag();
});
ipcMain.on('pink:widget-drag-move', event => {
  if(trustedWidget(event))moveWidgetDrag();
});
ipcMain.on('pink:widget-drag-end', event => {
  if(trustedWidget(event))endWidgetDrag();
});
ipcMain.on('pink:widget-menu', event => {
  if (!trustedWidget(event)) return;
  const template = [
    { label: 'Open PINK HOUR', click: revealApp },
    { type:'separator' },
    { label:state.running?'Pause timer':'Resume timer', enabled:state.active, click:()=>sendCommand('pause-resume') },
    { label:'End session', enabled:state.active, click:()=>sendCommand('end') },
    { label:widgetCompact?'Restore normal size':'Make smaller', click:toggleWidgetSize },
    { label:'Move widget to', submenu:[
      {label:'Top left',click:()=>moveWidgetToAnchor('top-left')},
      {label:'Top right',click:()=>moveWidgetToAnchor('top-right')},
      {label:'Bottom left',click:()=>moveWidgetToAnchor('bottom-left')},
      {label:'Bottom right',click:()=>moveWidgetToAnchor('bottom-right')},
      {label:'Center',click:()=>moveWidgetToAnchor('center')},
    ] },
    { label:'Hide widget (timer continues)', click:hideWidget },
    { type:'separator' },
    { label:'Quit PINK HOUR', click:()=>app.quit() },
  ];
  Menu.buildFromTemplate(template).popup({ window:widgetWindow });
});
app.on('before-quit',()=>{quitting=true;});
app.on('window-all-closed',()=>app.quit());
