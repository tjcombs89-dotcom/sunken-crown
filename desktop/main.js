// Window around the game. Everything is on disk; nothing is fetched.
const { app, BrowserWindow, Menu } = require('electron'), path = require('path');
app.commandLine.appendSwitch('force_high_performance_gpu'); Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1280, height: 800, minWidth: 800, minHeight: 500, show: false, backgroundColor: '#0a4a78', title: 'Sunken Crown', webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  w.maximize(); w.show(); w.loadFile(path.join(__dirname, 'web', 'index.html'));
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault());
  w.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  app.on('second-instance', () => { if (w.isMinimized()) w.restore(); w.focus(); });
});
app.on('window-all-closed', () => app.quit());
