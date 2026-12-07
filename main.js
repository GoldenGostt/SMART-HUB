'use strict';
const { app, BrowserWindow, ipcMain, shell, screen, Menu, session } = require('electron');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

// Para desarrollo en ventana:  npm run start:windowed
const WINDOWED = process.argv.includes('--windowed');

let win = null;      // launcher
let appWin = null;   // ventana donde se abren las aplicaciones dentro de SMART HUB
const APP_PARTITION = 'persist:smarthub-apps';   // guarda tus inicios de sesión entre usos

function setupAppSession() {
  const ses = session.fromPartition(APP_PARTITION);
  // Que las webs vean un Chrome normal y no "Electron"
  ses.setUserAgent(ses.getUserAgent().replace(/\s*Electron\/\S+/i, '').replace(/\s*smart[-\s]?hub\/\S+/i, ''));
  const allowed = ['fullscreen', 'media', 'mediaKeySystem', 'clipboard-sanitized-write'];
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.includes(permission)));
}

// Abre una web dentro de SMART HUB. Alt+Inicio vuelve al launcher.
function openInApp(url) {
  if (appWin && !appWin.isDestroyed()) {
    appWin.loadURL(url);
    appWin.focus();
    return;
  }
  appWin = new BrowserWindow({
    width: 1280,
    height: 720,
    fullscreen: !WINDOWED,
    backgroundColor: '#07111F',
    autoHideMenuBar: true,
    title: 'SMART HUB',
    webPreferences: {
      partition: APP_PARTITION,
      preload: path.join(__dirname, 'preload-app.js'),   // soporte de mando dentro de las apps
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const wc = appWin.webContents;
  let lastEsc = 0;
  const isWeb = u => /^https?:\/\//i.test(u);

  wc.setWindowOpenHandler(({ url: u }) => {
    if (isWeb(u)) wc.loadURL(u);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, u) => { if (!isWeb(u)) e.preventDefault(); });
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const nav = wc.navigationHistory;
    if (input.key === 'Escape') {
      // Esc dos veces seguidas: volver a SMART HUB (la primera pulsación sigue llegando a la web)
      const t = Date.now();
      if (t - lastEsc < 700) { e.preventDefault(); lastEsc = 0; appWin.close(); }
      else lastEsc = t;
    }
    else if (input.alt && input.key === 'Home') { e.preventDefault(); appWin.close(); }
    else if (input.alt && input.key === 'ArrowLeft') { e.preventDefault(); if (nav.canGoBack()) nav.goBack(); }
    else if (input.alt && input.key === 'ArrowRight') { e.preventDefault(); if (nav.canGoForward()) nav.goForward(); }
    else if (input.key === 'F5') { e.preventDefault(); wc.reload(); }
    else if (input.key === 'F11') { e.preventDefault(); appWin.setFullScreen(!appWin.isFullScreen()); }
  });
  appWin.on('closed', () => {
    appWin = null;
    if (win && !win.isDestroyed()) win.focus();
  });
  appWin.loadURL(url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 720,
    fullscreen: !WINDOWED,
    backgroundColor: '#07111F',
    autoHideMenuBar: true,
    show: false,
    title: 'SMART HUB',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => win.show());

  // Nada se abre dentro del launcher: los enlaces externos van al navegador
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) e.preventDefault();
  });
  win.on('closed', () => {
    win = null;
    if (appWin && !appWin.isDestroyed()) appWin.close();
  });
}

function registerIpc() {
  // Abrir una web (navegador por defecto) o un programa instalado (ruta absoluta)
  ipcMain.handle('hub:open', async (_e, target, opts) => {
    if (typeof target !== 'string' || !target.trim() || target.length > 2048) {
      return { ok: false, error: 'Destino no válido.' };
    }
    const t = target.trim();
    try {
      if (/^https?:\/\//i.test(t)) {
        if (opts && opts.inApp === true) openInApp(t);
        else await shell.openExternal(t);
        return { ok: true };
      }
      if (path.isAbsolute(t)) {
        const err = await shell.openPath(t);
        return err ? { ok: false, error: 'No se pudo abrir el programa: ' + err } : { ok: true };
      }
      return { ok: false, error: 'Destino no válido.' };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });

  ipcMain.handle('hub:quit', () => { app.quit(); });

  // Mando dentro de las aplicaciones: preload-app.js envía aquí cursor, clics y teclas
  ipcMain.on('hub:pad', (e, msg) => {
    if (!appWin || appWin.isDestroyed() || e.sender !== appWin.webContents) return;
    if (!msg || typeof msg !== 'object') return;
    const wc = appWin.webContents;
    const [w, h] = appWin.getContentSize();
    const num = v => (Number.isFinite(v) ? v : 0);
    const x = Math.round(Math.min(Math.max(num(msg.x), 0), Math.max(w - 1, 0)));
    const y = Math.round(Math.min(Math.max(num(msg.y), 0), Math.max(h - 1, 0)));
    switch (msg.t) {
      case 'move': wc.sendInputEvent({ type: 'mouseMove', x, y }); break;
      case 'down': wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }); break;
      case 'up':   wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 }); break;
      case 'wheel': {
        // en Chromium un delta positivo desplaza hacia arriba, por eso se invierte
        const dy = -Math.max(-300, Math.min(300, num(msg.dy)));
        wc.sendInputEvent({ type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy, hasPreciseScrollingDeltas: true, canScroll: true });
        break;
      }
      case 'key': {
        const allowed = { Up: 'Up', Down: 'Down', Left: 'Left', Right: 'Right', Space: 'Space', F: 'F' };
        const k = allowed[msg.k];
        if (!k) break;
        wc.sendInputEvent({ type: 'keyDown', keyCode: k });
        wc.sendInputEvent({ type: 'keyUp', keyCode: k });
        break;
      }
      case 'back': {
        const nav = wc.navigationHistory;
        if (nav.canGoBack()) nav.goBack(); else appWin.close();
        break;
      }
      case 'home': appWin.close(); break;
      default: break;
    }
  });

  ipcMain.handle('hub:isFullscreen', () => (win ? win.isFullScreen() : false));
  ipcMain.handle('hub:toggleFullscreen', () => {
    if (!win) return false;
    const next = !win.isFullScreen();
    win.setFullScreen(next);
    return next;
  });

  ipcMain.handle('hub:getAutostart', () => ({
    enabled: app.isPackaged ? app.getLoginItemSettings().openAtLogin : false,
    available: app.isPackaged,
  }));
  ipcMain.handle('hub:setAutostart', (_e, enabled) => {
    if (!app.isPackaged) return { ok: false, error: 'Solo disponible en la versión instalada.' };
    app.setLoginItemSettings({ openAtLogin: !!enabled });
    return { ok: true };
  });

  // Volumen de Windows: se envían las teclas multimedia (subir, bajar, silencio)
  ipcMain.handle('hub:volume', (_e, action) => new Promise(resolve => {
    if (process.platform !== 'win32') return resolve({ ok: false, error: 'Solo disponible en Windows.' });
    const code = { up: 175, down: 174, mute: 173 }[action];
    if (!code) return resolve({ ok: false, error: 'Acción no válida.' });
    const presses = action === 'mute' ? 1 : 5;
    const script = `$w = New-Object -ComObject WScript.Shell; 1..${presses} | ForEach-Object { $w.SendKeys([char]${code}) }`;
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true },
      err => resolve(err ? { ok: false, error: 'No se pudo cambiar el volumen.' } : { ok: true }));
  }));

  // La resolución se cambia desde Windows
  ipcMain.handle('hub:displaySettings', async () => {
    if (process.platform !== 'win32') return { ok: false, error: 'Solo disponible en Windows.' };
    try { await shell.openExternal('ms-settings:display'); return { ok: true }; }
    catch { return { ok: false, error: 'No se pudieron abrir los ajustes de pantalla.' }; }
  });

  ipcMain.handle('hub:sysinfo', () => {
    const d = screen.getPrimaryDisplay();
    const cpus = os.cpus();
    return {
      version: app.getVersion(),
      os: `${os.type()} ${os.release()} (${os.arch()})`,
      cpu: cpus.length ? `${cpus[0].model.trim()} · ${cpus.length} hilos` : '—',
      ram: `${(os.totalmem() / 1073741824).toFixed(1)} GB`,
      screen: `${Math.round(d.size.width * d.scaleFactor)}×${Math.round(d.size.height * d.scaleFactor)}`,
      electron: process.versions.electron,
    };
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    setupAppSession();
    registerIpc();
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
