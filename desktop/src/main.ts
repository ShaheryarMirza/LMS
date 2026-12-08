import { app, BrowserWindow, Menu, clipboard } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

// Ignore non-fatal SSL certificate errors and background probe resets in development
app.commandLine.appendSwitch('ignore-certificate-errors');
app.commandLine.appendSwitch('disable-features', 'AutofillServerCommunication');

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  // 1. Window Creation
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1280,
    minHeight: 800,
    center: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // Remove default application menu bar
  Menu.setApplicationMenu(null);

  // 2. HARDWARE BLACKOUT ENFORCEMENT (Zero-Pixel Capture Hook)
  // Calling setContentProtection(true) instructs the Windows compositor to exclude
  // the window from frame grabbers, screen sharing, and screen recording buffers
  // by triggering SetWindowDisplayAffinity(hwnd, WDA_MONITOR).
  mainWindow.setContentProtection(true);

  // 4. User Agent Customization
  // Append custom identifier string to webContents User-Agent: VMAFINTAX-Desktop-Client/1.0
  const defaultUA = mainWindow.webContents.getUserAgent();
  mainWindow.webContents.setUserAgent(`${defaultUA} VMAFINTAX-Desktop-Client/1.0`);

  // 3. Anti-Tamper & Security Hardening
  // Disable context menu to prevent inspecting elements or copying protected media URLs
  mainWindow.webContents.on('context-menu', (event) => {
    event.preventDefault();
  });

  // Intercept before-input-event to block DevTools and screenshot shortcuts
  mainWindow.webContents.on('before-input-event', (event, input) => {
    const isMac = process.platform === 'darwin';
    const controlOrMeta = isMac ? input.meta : input.control;
    const key = input.key.toLowerCase();

    // Block F12 (DevTools toggle)
    if (input.key === 'F12') {
      event.preventDefault();
      return;
    }

    // Block Ctrl+Shift+I / Cmd+Option+I (Inspect element)
    if (controlOrMeta && (input.shift || (isMac && input.alt)) && (key === 'i' || key === 'j' || key === 'c')) {
      event.preventDefault();
      return;
    }

    // Block Ctrl+U (View Page Source)
    if (controlOrMeta && key === 'u') {
      event.preventDefault();
      return;
    }

    // Block PrintScreen / Snapshot key & purge system clipboard immediately
    if (input.key === 'PrintScreen' || input.key === 'Snapshot') {
      event.preventDefault();
      try {
        clipboard.clear();
        clipboard.writeText('');
      } catch {
        // clipboard clear fallback
      }
      return;
    }
  });

  // Immediately terminate any attempt to open DevTools
  mainWindow.webContents.on('devtools-opened', () => {
    mainWindow?.webContents.closeDevTools();
  });

  // Restrict navigation strictly to official platform domain and local paths
  const allowedHostnames = new Set(['localhost', '127.0.0.1', 'lms.vmafintax.com', 'vmafintax.com']);

  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsedUrl = new URL(navigationUrl);
      if (parsedUrl.protocol === 'file:') return;

      const isAllowedHost =
        allowedHostnames.has(parsedUrl.hostname) || parsedUrl.hostname.endsWith('.vmafintax.com');

      if (!isAllowedHost) {
        event.preventDefault();
        console.warn(`[Security] Blocked unauthorized navigation to: ${navigationUrl}`);
      }
    } catch {
      event.preventDefault();
    }
  });

  // Disallow opening new windows / popups
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    console.warn(`[Security] Blocked window.open request to: ${url}`);
    return { action: 'deny' };
  });

  // Load Application
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  const devUrl = process.env.ELECTRON_START_URL || 'http://localhost:3000';
  const localDistPath = path.join(__dirname, '../../frontend/dist/index.html');
  const packagedDistPath = path.join(process.resourcesPath, 'frontend/index.html');

  if (isDev) {
    mainWindow.loadURL(devUrl).catch(() => {
      // Fallback if local dev server is not active yet
      if (fs.existsSync(localDistPath)) {
        mainWindow?.loadFile(localDistPath);
      } else {
        mainWindow?.loadURL(devUrl);
      }
    });
  } else {
    if (fs.existsSync(packagedDistPath)) {
      mainWindow.loadFile(packagedDistPath);
    } else if (fs.existsSync(localDistPath)) {
      mainWindow.loadFile(localDistPath);
    } else {
      mainWindow.loadURL('https://lms.vmafintax.com');
    }
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// App lifecycle
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
