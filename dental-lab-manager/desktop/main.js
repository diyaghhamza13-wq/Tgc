// Dental Manager — Windows desktop shell.
// Starts on a local page where the user picks clinic or laboratory (choose.html).
// The laboratory is the hosted web app, so its updates arrive automatically.
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

const APP_URL = 'https://dental-lab-manager.netlify.app/';
const APP_ORIGIN = new URL(APP_URL).origin;

let win;

function isAppUrl(url) {
  try { return new URL(url).origin === APP_ORIGIN; } catch { return false; }
}

function openExternal(url) {
  // Only hand normal web, mail and phone links to the system.
  if (/^(https?:|mailto:|tel:)/i.test(url)) shell.openExternal(url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    title: 'Dental Manager',
    backgroundColor: '#050b15',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Links to other sites open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) return { action: 'allow' };
    openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });

  // No internet: show a local page with a retry button.
  win.webContents.on('did-fail-load', (_e, code, _desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3 /* aborted */) {
      win.loadFile(path.join(__dirname, 'offline.html'), { query: { retry: url || APP_URL } });
    }
  });

  // Keep the app's own name in the title bar, whatever page is open.
  win.on('page-title-updated', (event) => event.preventDefault());

  win.loadFile(path.join(__dirname, 'choose.html'));
}

// One window only: a second launch focuses the existing one.
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
}

// Deny camera, microphone, location, notifications etc.; the app needs none of them.
app.whenReady().then(() => {
  const { session } = require('electron');
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(['clipboard-sanitized-write', 'fullscreen'].includes(permission));
  });
  Menu.setApplicationMenu(null);
  createWindow();
});

app.on('window-all-closed', () => app.quit());
