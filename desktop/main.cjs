const { app, BrowserWindow, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const http = require('http');

const PORT = 3001;
const isDev = !app.isPackaged;

let mainWindow = null;
let serverProcess = null;

function getUserDataDbPath() {
  // Example: C:\Users\<name>\AppData\Roaming\POS System\pos.db
  return path.join(app.getPath('userData'), 'pos.db');
}

function getProjectRoot() {
  return path.join(__dirname, '..');
}

function getServerEntry() {
  if (isDev) {
    return path.join(getProjectRoot(), 'server', 'index.js');
  }
  return path.join(process.resourcesPath, 'server', 'index.js');
}

function getClientDist() {
  if (isDev) {
    return path.join(getProjectRoot(), 'client', 'dist');
  }
  return path.join(process.resourcesPath, 'client', 'dist');
}

function migrateLegacyDatabase(targetDbPath) {
  if (fs.existsSync(targetDbPath)) return;

  const candidates = [path.join(getProjectRoot(), 'server', 'pos.db')];

  for (const legacy of candidates) {
    if (fs.existsSync(legacy)) {
      fs.mkdirSync(path.dirname(targetDbPath), { recursive: true });
      fs.copyFileSync(legacy, targetDbPath);
      for (const suffix of ['-wal', '-shm']) {
        const side = `${legacy}${suffix}`;
        if (fs.existsSync(side)) {
          fs.copyFileSync(side, `${targetDbPath}${suffix}`);
        }
      }
      console.log(`Migrated database to ${targetDbPath}`);
      return;
    }
  }
}

function waitForServer(url, attempts = 50) {
  return new Promise((resolve, reject) => {
    let tries = 0;
    const tick = () => {
      tries += 1;
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else if (tries >= attempts) {
          reject(new Error('POS server did not become ready'));
        } else {
          setTimeout(tick, 250);
        }
      });
      req.on('error', () => {
        if (tries >= attempts) {
          reject(new Error('POS server did not become ready'));
        } else {
          setTimeout(tick, 250);
        }
      });
    };
    tick();
  });
}

function startServer() {
  const dbPath = getUserDataDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  migrateLegacyDatabase(dbPath);

  const serverEntry = getServerEntry();
  const clientDist = getClientDist();

  if (!fs.existsSync(serverEntry)) {
    throw new Error(`Server entry not found: ${serverEntry}`);
  }
  if (!fs.existsSync(clientDist)) {
    throw new Error(
      `Client build not found: ${clientDist}\nRun "npm run build" first.`
    );
  }

  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    POS_DESKTOP: '1',
    POS_DB_PATH: dbPath,
    POS_CLIENT_DIST: clientDist,
    PORT: String(PORT),
  };

  serverProcess = spawn(process.execPath, [serverEntry], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  serverProcess.stdout.on('data', (chunk) => {
    console.log(`[server] ${chunk.toString().trim()}`);
  });
  serverProcess.stderr.on('data', (chunk) => {
    console.error(`[server] ${chunk.toString().trim()}`);
  });
  serverProcess.on('exit', (code) => {
    console.log(`POS server exited with code ${code}`);
    serverProcess = null;
  });

  return waitForServer(`http://127.0.0.1:${PORT}/api/health`);
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    backgroundColor: '#eef3ef',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'POS System',
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${PORT}`);
}

function stopServer() {
  if (!serverProcess) return;
  try {
    serverProcess.kill();
  } catch {
    // ignore
  }
  serverProcess = null;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      console.log(`Database path: ${getUserDataDbPath()}`);
      await startServer();
      await createWindow();
    } catch (err) {
      console.error(err);
      dialog.showErrorBox(
        'POS failed to start',
        `${err.message}\n\nDatabase folder:\n${app.getPath('userData')}`
      );
      stopServer();
      app.quit();
    }
  });

  app.on('window-all-closed', () => {
    stopServer();
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    stopServer();
  });
}
