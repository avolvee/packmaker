const { app, BrowserWindow, Menu, shell, ipcMain, dialog, nativeTheme } = require('electron');
const path = require('path');
const { spawn, exec } = require('child_process');
const net = require('net');
const http = require('http');
const fs = require('fs');

// Force dark mode for OS window chrome
nativeTheme.themeSource = 'dark';

let mainWindow = null;
let pyProcess = null;
let serverPort = null;
let serverUrl = null;

// Minecraft path resolution
function getMinecraftResourcePacksDir() {
    const appdata = process.env.APPDATA;
    if (appdata) {
        const mcDir = path.join(appdata, '.minecraft');
        if (fs.existsSync(mcDir)) {
            const rpDir = path.join(mcDir, 'resourcepacks');
            if (!fs.existsSync(rpDir)) fs.mkdirSync(rpDir, { recursive: true });
            return rpDir;
        }
    }
    const home = process.env.USERPROFILE || process.env.HOME;
    if (home) {
        const mcDir = path.join(home, '.minecraft');
        if (fs.existsSync(mcDir)) {
            const rpDir = path.join(mcDir, 'resourcepacks');
            if (!fs.existsSync(rpDir)) fs.mkdirSync(rpDir, { recursive: true });
            return rpDir;
        }
    }
    return null;
}

// Find a free TCP port dynamically
function getAvailablePort() {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.unref();
        server.on('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const port = server.address().port;
            server.close(() => resolve(port));
        });
    });
}

// Wait for HTTP server to become responsive
function waitForServer(url, timeoutMs = 30000) {
    const start = Date.now();
    return new Promise((resolve, reject) => {
        function check() {
            http.get(`${url}/api/desktop/status`, (res) => {
                if (res.statusCode === 200) {
                    resolve(true);
                } else {
                    retry();
                }
            }).on('error', () => {
                retry();
            });
        }
        function retry() {
            if (Date.now() - start > timeoutMs) {
                reject(new Error(`Timeout (${timeoutMs}ms) en attendant le serveur Python.`));
            } else {
                setTimeout(check, 300);
            }
        }
        check();
    });
}

// Launch Python backend process
async function startPythonBackend(port) {
    console.log(`[PackMaker] Démarrage du serveur backend sur le port ${port}...`);

    if (app.isPackaged) {
        const exePath = path.join(process.resourcesPath, 'backend', 'desktop_server.exe');
        const userDataDir = app.getPath('userData');
        fs.mkdirSync(userDataDir, { recursive: true });
        pyProcess = spawn(exePath, ['--port', String(port)], {
            cwd: process.resourcesPath,
            windowsHide: true,
            env: {
                ...process.env,
                PYTHONUNBUFFERED: '1',
                PACKMAKER_ASSETS_DIR: process.resourcesPath,
                PACKMAKER_DATA_DIR: userDataDir
            },
            stdio: ['ignore', 'pipe', 'pipe']
        });
    } else {
        const scriptPath = path.join(__dirname, 'desktop_server.py');
        pyProcess = spawn('python', [scriptPath, '--port', String(port)], {
            cwd: __dirname,
            env: { ...process.env, PYTHONUNBUFFERED: '1' },
            stdio: ['ignore', 'pipe', 'pipe']
        });
    }

    pyProcess.stdout.on('data', (data) => {
        const msg = data.toString().trim();
        console.log(`[Python stdout] ${msg}`);
    });

    pyProcess.stderr.on('data', (data) => {
        console.error(`[Python stderr] ${data.toString().trim()}`);
    });

    pyProcess.on('exit', (code, signal) => {
        console.log(`[Python process exited] code: ${code}, signal: ${signal}`);
        pyProcess = null;
    });

    // Wait for the server to answer
    serverUrl = `http://127.0.0.1:${port}`;
    await waitForServer(serverUrl);
    console.log(`[PackMaker] Serveur backend prêt sur ${serverUrl}`);
}

// Terminate Python process safely
function stopPythonBackend() {
    if (pyProcess && pyProcess.pid) {
        console.log('[PackMaker] Arrêt du serveur Python...');
        try {
            if (process.platform === 'win32') {
                exec(`taskkill /pid ${pyProcess.pid} /T /F`);
            } else {
                pyProcess.kill('SIGTERM');
            }
        } catch (e) {
            console.error('Erreur arrêt Python:', e);
        }
        pyProcess = null;
    }
}

// Create Electron Main Window
function createMainWindow() {
    const baseAssetsDir = app.isPackaged ? process.resourcesPath : __dirname;
    const iconCandidates = [
        path.join(baseAssetsDir, 'static', 'site', 'icon.ico'),
        path.join(baseAssetsDir, 'static', 'site', 'favicon.png')
    ];
    const iconPath = iconCandidates.find(p => fs.existsSync(p));

    // Remove legacy white Windows menu bar completely
    Menu.setApplicationMenu(null);

    mainWindow = new BrowserWindow({
        width: 1440,
        height: 920,
        minWidth: 1024,
        minHeight: 700,
        backgroundColor: '#0f0f14',
        title: 'PackMaker',
        icon: fs.existsSync(iconPath) ? iconPath : undefined,
        autoHideMenuBar: true,
        // Seamless dark title bar matching the rest of the application
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#101016',
            symbolColor: '#a1a1aa',
            height: 38
        },
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: false,
        },
        show: false
    });

    // Keyboard shortcuts
    mainWindow.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown') return;

        // Ctrl+H -> Accueil
        if (input.control && input.key.toLowerCase() === 'h') {
            event.preventDefault();
            mainWindow.loadURL(`${serverUrl}/`);
        }
        // Ctrl+M -> Dossier Minecraft
        else if (input.control && input.key.toLowerCase() === 'm') {
            event.preventDefault();
            const mcDir = getMinecraftResourcePacksDir();
            if (mcDir) shell.openPath(mcDir);
        }
        // F5 or Ctrl+R -> Reload
        else if (input.key === 'F5' || (input.control && input.key.toLowerCase() === 'r')) {
            event.preventDefault();
            mainWindow.reload();
        }
        // F11 -> Toggle Fullscreen
        else if (input.key === 'F11') {
            event.preventDefault();
            mainWindow.setFullScreen(!mainWindow.isFullScreen());
        }
        // F12 or Ctrl+Shift+I -> DevTools
        else if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
            event.preventDefault();
            mainWindow.webContents.toggleDevTools();
        }
    });

    mainWindow.loadURL(`${serverUrl}/`);

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    // Open external links in system browser
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (!url.startsWith(`http://127.0.0.1:${serverPort}`)) {
            shell.openExternal(url);
            return { action: 'deny' };
        }
        return { action: 'allow' };
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// ─── IPC HANDLERS ─────────────────────────────────────────────────────────────
ipcMain.handle('open-minecraft-folder', async () => {
    const mcDir = getMinecraftResourcePacksDir();
    if (mcDir) {
        await shell.openPath(mcDir);
        return { success: true, path: mcDir };
    }
    return { success: false, error: 'Dossier Minecraft introuvable' };
});

ipcMain.handle('show-item-in-folder', async (event, filePath) => {
    if (fs.existsSync(filePath)) {
        shell.showItemInFolder(filePath);
        return { success: true };
    }
    return { success: false, error: 'Fichier introuvable' };
});

ipcMain.handle('export-to-minecraft', async (event, filename) => {
    try {
        if (filename.includes('/download/')) {
            filename = filename.split('/download/')[1];
        }
        filename = path.basename(filename);
        const dataDir = app.isPackaged ? app.getPath('userData') : __dirname;
        const srcPath = path.join(dataDir, 'pack_finis', filename);
        if (!fs.existsSync(srcPath)) {
            return { success: false, error: `Fichier introuvable: ${filename}` };
        }
        const mcDir = getMinecraftResourcePacksDir();
        if (!mcDir) {
            return { success: false, error: 'Dossier Minecraft introuvable' };
        }
        const cleanName = filename.replace(/_[0-9a-f]{8}(\.zip)$/i, '$1');
        const destPath = path.join(mcDir, cleanName);
        fs.copyFileSync(srcPath, destPath);
        return { success: true, destPath, cleanName };
    } catch (err) {
        return { success: false, error: err.message };
    }
});

ipcMain.handle('get-app-version', () => app.getVersion());

// ─── APP LIFECYCLE ────────────────────────────────────────────────────────────
app.whenReady().then(async () => {
    try {
        serverPort = await getAvailablePort();
        await startPythonBackend(serverPort);
        createMainWindow();
    } catch (err) {
        console.error('Erreur au lancement:', err);
        dialog.showErrorBox(
            'Erreur de démarrage',
            `Impossible de démarrer le serveur PackMaker:\n${err.message}\n\nVérifiez que Python et Pillow sont bien installés.`
        );
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
    }
});

app.on('window-all-closed', () => {
    stopPythonBackend();
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('before-quit', () => {
    stopPythonBackend();
});

process.on('SIGINT', () => {
    stopPythonBackend();
    process.exit(0);
});

process.on('SIGTERM', () => {
    stopPythonBackend();
    process.exit(0);
});
