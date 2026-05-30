const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const { autoUpdater } = require("electron-updater");

let backendProcess;

function startBackend() {
  const isDev = !app.isPackaged;
  
  if (isDev) {
    const pythonExe = path.join(__dirname, '..', 'backend', 'venv', 'Scripts', 'python.exe');
    const backendScript = path.join(__dirname, '..', 'backend', 'run_backend.py');
    console.log('Starting backend via script at:', backendScript);
    backendProcess = spawn(pythonExe, [backendScript], {
      cwd: path.join(__dirname, '..', 'backend'),
      shell: true
    });
  } else {
    const backendPath = path.join(process.resourcesPath, 'backend.exe');
    console.log('Starting backend at:', backendPath);
    backendProcess = spawn(backendPath, [], {
      cwd: path.dirname(backendPath),
      shell: true
    });
  }

  backendProcess.stdout.on('data', (data) => {
    console.log(`Backend: ${data}`);
  });

  backendProcess.stderr.on('data', (data) => {
    console.error(`Backend Error: ${data}`);
  });

  backendProcess.on('close', (code) => {
    console.log(`Backend process exited with code ${code}`);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    }
  });

  const isDev = !app.isPackaged;
  if (isDev) {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  startBackend();
  // Wait a bit for backend to start before showing window
  setTimeout(createWindow, 2000);
  autoUpdater.checkForUpdatesAndNotify();
});

// Auto-updater event listeners
autoUpdater.on("update-available", () => {
  console.log("Update available");
});

autoUpdater.on("update-downloaded", () => {
  console.log("Update downloaded");
  autoUpdater.quitAndInstall();
});

app.on('window-all-closed', () => {
  if (backendProcess) {
    backendProcess.kill();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (backendProcess) {
    backendProcess.kill();
  }
});
