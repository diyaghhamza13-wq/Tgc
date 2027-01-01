// Dental Manager — Windows desktop shell.
// Starts on a local page where the user picks clinic or laboratory (choose.html).
// The laboratory is the hosted web app, so its updates arrive automatically.
const { app, BrowserWindow, Menu, screen, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');

const APP_URL = 'https://dental-lab-manager.netlify.app/';
const APP_ORIGIN = new URL(APP_URL).origin;
const LABELS = {
  fr: { home: 'Accueil', reload: 'Actualiser', view: 'Affichage', bigger: 'Agrandir', smaller: 'Réduire', normal: 'Taille normale', full: 'Plein écran' },
  en: { home: 'Home', reload: 'Refresh', view: 'View', bigger: 'Zoom in', smaller: 'Zoom out', normal: 'Normal size', full: 'Full screen' },
  ar: { home: 'الرئيسية', reload: 'تحديث', view: 'عرض', bigger: 'تكبير', smaller: 'تصغير', normal: 'الحجم العادي', full: 'ملء الشاشة' },
};

let win;

function isAppUrl(url) {
  try { return new URL(url).origin === APP_ORIGIN; } catch { return false; }
}

function openExternal(url) {
  // Only hand normal web, mail and phone links to the system.
  if (/^(https?:|mailto:|tel:)/i.test(url)) shell.openExternal(url).catch(() => {});
}

function showHome() {
  if (win) win.loadFile(path.join(__dirname, 'choose.html'));
}

function showOffline(url) {
  if (win) win.loadFile(path.join(__dirname, 'offline.html'), { query: { retry: isAppUrl(url) ? url : APP_URL } });
}

function reload() {
  if (!win) return;
  // On the offline page, refreshing means trying the app again.
  if (/\/offline\.html/.test(win.webContents.getURL())) win.loadURL(APP_URL);
  else win.webContents.reload();
}

function buildMenu() {
  const t = LABELS[app.getLocale().slice(0, 2)] || LABELS.en;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { id: 'home', label: t.home, click: showHome },
    { id: 'reload', label: t.reload, accelerator: 'F5', click: reload },
    {
      label: t.view,
      submenu: [
        { label: t.bigger, role: 'zoomIn', accelerator: 'CmdOrCtrl+=' },
        { label: t.smaller, role: 'zoomOut' },
        { label: t.normal, role: 'resetZoom' },
        { type: 'separator' },
        { label: t.full, role: 'togglefullscreen' },
      ],
    },
  ]));
}

const stateFile = () => path.join(app.getPath('userData'), 'window.json');

/** Last window size and place, if it is still on a connected screen. */
function savedWindow() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const { x, y, width, height } = s;
    if (![x, y, width, height].every(Number.isInteger)) return {};
    const a = screen.getDisplayMatching({ x, y, width, height }).workArea;
    const visible = x + width > a.x + 100 && x < a.x + a.width - 100 && y >= a.y - 10 && y < a.y + a.height - 100;
    const size = { width: Math.min(width, a.width), height: Math.min(height, a.height) };
    return { bounds: visible ? { x, y, ...size } : size, maximized: s.maximized === true };
  } catch {
    return {}; // first start, or an unreadable file
  }
}

function saveWindow() {
  try {
    fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }));
  } catch { /* the size is only a convenience */ }
}

function createWindow() {
  // Never open larger than the screen (small laptops, 125–150 % scaling).
  const area = screen.getPrimaryDisplay().workAreaSize;
  const saved = savedWindow();
  win = new BrowserWindow({
    width: Math.min(1366, area.width),
    height: Math.min(820, area.height),
    ...saved.bounds,
    minWidth: 380,
    minHeight: Math.min(600, area.height),
    title: 'Dental Manager',
    backgroundColor: '#050b15',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  if (saved.maximized) win.maximize();
  const wc = win.webContents;

  // Links to other sites open in the default browser, never inside the app.
  wc.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) win.loadURL(url);
    else openExternal(url);
    return { action: 'deny' };
  });
  const guard = (event, url) => {
    if (isAppUrl(url)) return;
    event.preventDefault();
    openExternal(url);
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', guard);

  // No internet: show a local page with a retry button.
  wc.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3 /* aborted */ && isAppUrl(url)) showOffline(url);
  });

  // The page crashed (for example, out of memory): start again instead of a blank window.
  wc.on('render-process-gone', (_e, details) => {
    if (details.reason !== 'clean-exit') setTimeout(showHome, 500);
  });

  // Keep the app's own name in the title bar, whatever page is open.
  win.on('page-title-updated', (event) => event.preventDefault());
  win.on('close', saveWindow);
  win.on('closed', () => { win = null; });

  showHome();
}

// One window only: a second launch focuses the existing one.
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(() => {
    // Deny camera, microphone, location, notifications etc.; the app needs none of them.
    const allowed = ['clipboard-sanitized-write', 'fullscreen'];
    session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.includes(permission)));
    buildMenu();
    createWindow();
  });

  app.on('window-all-closed', () => app.quit());
}
