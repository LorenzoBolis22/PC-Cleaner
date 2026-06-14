const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execSync } = require('child_process');

let mainWindow;

function isRunningAsAdmin() {
  try {
    execSync('net session', { stdio: 'ignore', timeout: 1000 });
    return true;
  } catch (e) {
    return false;
  }
}

function showAdminWarning() {
  dialog.showMessageBoxSync(mainWindow, {
    type: 'warning',
    title: 'Permessi insufficienti',
    message: 'PC Cleaner Pro non è stato avviato come amministratore.\n\nLa pulizia di cartelle di sistema (Temp, Prefetch, Log, ecc.) non funzionerà correttamente.\n\nChiudi l\'app e riavvia il terminale (o l\'eseguibile) con "Esegui come amministratore".',
    buttons: ['OK']
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 680,
    minWidth: 800,
    minHeight: 580,
    frame: false,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  if (!isRunningAsAdmin()) showAdminWarning();
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ─── Utility ──────────────────────────────────────────────────────────────
function getDirSize(dirPath) {
  let total = 0;
  try {
    if (!fs.existsSync(dirPath)) return 0;
    const stat = fs.statSync(dirPath);
    if (stat.isFile()) return stat.size;
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dirPath, entry.name);
      try {
        if (entry.isFile()) total += fs.statSync(full).size;
        else if (entry.isDirectory()) total += getDirSize(full);
      } catch (_) {}
    }
  } catch (_) {}
  return total;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024**2) return `${(bytes/1024).toFixed(1)} KB`;
  if (bytes < 1024**3) return `${(bytes/1024**2).toFixed(1)} MB`;
  return `${(bytes/1024**3).toFixed(2)} GB`;
}

function deleteDirContents(dirPath, sendLog) {
  let deletedBytes = 0, deletedFiles = 0;
  if (!fs.existsSync(dirPath)) return { deletedBytes, deletedFiles };
  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch (e) {
    sendLog(`  ⚠ Impossibile leggere ${dirPath}: ${e.message}`);
    return { deletedBytes, deletedFiles };
  }
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    try {
      if (entry.isSymbolicLink()) continue;
      if (entry.isFile()) {
        const size = fs.statSync(full).size;
        fs.unlinkSync(full);
        deletedBytes += size;
        deletedFiles++;
        sendLog(`  ✓ ${full}`);
      } else if (entry.isDirectory()) {
        const size = getDirSize(full);
        fs.rmSync(full, { recursive: true, force: true });
        deletedBytes += size;
        deletedFiles++;
        sendLog(`  ✓ [cartella] ${full}`);
      }
    } catch (e) {
      sendLog(`  ⚠ Saltato: ${entry.name} (${e.message})`);
    }
  }
  return { deletedBytes, deletedFiles };
}

function getCleanTargets() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const appData = process.env.APPDATA || '';
  const winDir = process.env.WINDIR || 'C:\\Windows';
  const systemDrive = process.env.SYSTEMDRIVE || 'C:';
  const temp = process.env.TEMP || os.tmpdir();
  const tmp = process.env.TMP || os.tmpdir();
  const userProfile = process.env.USERPROFILE || os.homedir();

  function getFirefoxCachePaths() {
    const result = [];
    const roots = [
      path.join(localAppData, 'Mozilla', 'Firefox', 'Profiles'),
      path.join(appData, 'Mozilla', 'Firefox', 'Profiles')
    ];
    for (const root of roots) {
      if (fs.existsSync(root)) {
        const profiles = fs.readdirSync(root, { withFileTypes: true })
          .filter(d => d.isDirectory())
          .map(d => path.join(root, d.name));
        for (const profile of profiles) {
          const cache2 = path.join(profile, 'cache2');
          if (fs.existsSync(cache2)) result.push(cache2);
        }
      }
    }
    return result;
  }

  const browserPaths = [
    path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Cache'),
    path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Code Cache'),
    path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'GPUCache'),
    path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Service Worker', 'CacheStorage'),
    path.join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'Cache'),
    path.join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'Code Cache'),
    path.join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'GPUCache'),
    path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data', 'Default', 'Cache'),
    path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data', 'Default', 'Code Cache'),
    path.join(appData, 'Opera Software', 'Opera Stable', 'Cache'),
  ];

  return {
    temp: [temp, tmp !== temp ? tmp : null, path.join(winDir, 'Temp'), path.join(localAppData, 'Temp')].filter(Boolean),
    browser: [...browserPaths, ...getFirefoxCachePaths()],
    logs: [path.join(winDir, 'Logs'), path.join(winDir, 'debug'), path.join(localAppData, 'CrashDumps'), path.join(userProfile, 'AppData', 'Local', 'Microsoft', 'Windows', 'WER')],
    updates: [path.join(winDir, 'SoftwareDistribution', 'Download'), path.join(winDir, 'Installer', '$PatchCache$')],
    recycle: [path.join(systemDrive, '\\$Recycle.Bin')],
    prefetch: [path.join(winDir, 'Prefetch')],
  };
}

// ─── IPC ──────────────────────────────────────────────────────────────────
ipcMain.handle('get-disk-info', () => {
  try {
    const result = execSync('wmic logicaldisk where "DeviceID=\'C:\'" get Size,FreeSpace /value', { encoding: 'utf8', timeout: 5000 });
    const free = parseInt((result.match(/FreeSpace=(\d+)/) || [])[1] || 0);
    const total = parseInt((result.match(/Size=(\d+)/) || [])[1] || 0);
    return {
      free: formatSize(free), total: formatSize(total), used: formatSize(total - free),
      pct: total > 0 ? Math.round(((total - free) / total) * 100) : 0,
      freeBytes: free, totalBytes: total,
    };
  } catch (e) {
    return { free: '?', total: '?', used: '?', pct: 0, freeBytes: 0, totalBytes: 0 };
  }
});

ipcMain.handle('scan', (event, categories) => {
  const targets = getCleanTargets();
  const results = {};
  for (const cat of categories) {
    const dirs = targets[cat] || [];
    let size = 0, count = 0;
    for (const d of dirs) {
      if (fs.existsSync(d)) {
        size += getDirSize(d);
        count++;
      }
    }
    results[cat] = { size, formattedSize: formatSize(size), dirs: count };
  }
  return results;
});

// ─── PULIZIA ────────────────────────────────────────────────────────────
ipcMain.on('clean', (event, categories) => {
  console.log('[MAIN] Ricevuto evento clean con categorie:', categories);
  const targets = getCleanTargets();
  let totalBytes = 0, totalFiles = 0;

  const sendLog = (msg) => {
    console.log('[LOG]', msg);
    if (!event.sender.isDestroyed()) event.sender.send('clean-log', msg);
  };
  const sendProgress = (pct, label) => {
    if (!event.sender.isDestroyed()) event.sender.send('clean-progress', { pct, label });
  };

  sendLog('🚀 Avvio processo di pulizia...');

  const doClean = async () => {
    try {
      const steps = categories.length;
      let step = 0;

      for (const cat of categories) {
        step++;
        sendProgress(Math.round((step / steps) * 90), `Pulizia: ${cat}...`);
        sendLog(`── Categoria: ${cat}`);

        if (cat === 'recycle') {
          sendLog('  Svuotamento Cestino...');
          try {
            execSync('powershell -NonInteractive -Command "Clear-RecycleBin -Force -ErrorAction SilentlyContinue"', { timeout: 15000 });
            sendLog('  ✓ Cestino svuotato correttamente');
          } catch (e) {
            sendLog(`  ⚠ Errore cestino: ${e.message}`);
          }
          continue;
        }

        const dirs = targets[cat] || [];
        sendLog(`  Trovati ${dirs.length} percorsi per ${cat}`);

        for (const d of dirs) {
          if (!fs.existsSync(d)) {
            sendLog(`  — Percorso non trovato: ${d}`);
            continue;
          }
          sendLog(`  📂 Elaborazione: ${d}`);
          const { deletedBytes, deletedFiles: delFiles } = deleteDirContents(d, sendLog);
          totalBytes += deletedBytes;
          totalFiles += delFiles;
          sendLog(`    → Liberati ${formatSize(deletedBytes)} (${delFiles} file) in questa cartella`);
        }
      }

      sendProgress(100, 'Completato!');
      sendLog(`✅ Pulizia terminata. Totale: ${formatSize(totalBytes)} in ${totalFiles} file.`);
      event.sender.send('clean-done', {
        totalBytes,
        formattedSize: formatSize(totalBytes),
        totalFiles,
      });
    } catch (err) {
      sendLog(`❌ Errore critico: ${err.message}`);
      event.sender.send('clean-done', { totalBytes: 0, formattedSize: '0 B', totalFiles: 0 });
    }
  };

  doClean();
});

// ─── Controlli finestra ─────────────────────────────────────────────────
ipcMain.on('minimize-window', () => mainWindow?.minimize());
ipcMain.on('maximize-window', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on('close-window', () => mainWindow?.close());
ipcMain.on('open-folder', (_, folderPath) => {
  if (fs.existsSync(folderPath)) shell.openPath(folderPath);
});