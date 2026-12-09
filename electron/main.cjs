"use strict";

const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { spawn, execFile } = require("node:child_process");
const { app, BrowserWindow, ipcMain, shell } = require("electron");

let mainWindow = null;
let serverProcess = null;
let serverPort = null;
let isQuitting = false;
let resolvedEvidenceDir = "";
let resolvedLogFile = "";

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

function getStandaloneDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "standalone");
  }
  return path.join(__dirname, "..", ".next", "standalone");
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (!address || typeof address === "string") {
        srv.close(() => reject(new Error("Could not allocate local loopback port.")));
        return;
      }
      const { port } = address;
      srv.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

function probeHealth(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, { timeout: 1500 }, (res) => {
      let body = "";
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => {
        if (res.statusCode !== 200) {
          resolve(false);
          return;
        }
        try {
          const json = JSON.parse(body);
          resolve(json?.status === "ok" && json?.app === "cloud-garden");
        } catch {
          resolve(false);
        }
      });
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(port, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!serverProcess || serverProcess.exitCode !== null) {
      throw new Error(
        `Local server exited unexpectedly (code=${serverProcess?.exitCode}). Check ${resolvedLogFile}`
      );
    }
    const ok = await probeHealth(port);
    if (ok) {
      return;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for local server on 127.0.0.1:${port}. Check ${resolvedLogFile}`);
}

function stopServer() {
  const proc = serverProcess;
  if (!proc || proc.exitCode !== null) {
    serverProcess = null;
    return;
  }
  serverProcess = null;

  if (process.platform === "win32") {
    try {
      proc.kill();
    } catch {
      // ignore
    }
    if (proc.pid) {
      execFile("taskkill", ["/pid", String(proc.pid), "/T", "/F"], () => {});
    }
    return;
  }

  try {
    proc.kill("SIGTERM");
  } catch {
    return;
  }

  const killTimer = setTimeout(() => {
    try {
      if (proc.exitCode === null) {
        proc.kill("SIGKILL");
      }
    } catch {
      // ignore
    }
  }, 3000);
  if (typeof killTimer.unref === "function") {
    killTimer.unref();
  }
}

function showStartupError(message) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const escaped = String(message)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const logEscaped = String(resolvedLogFile)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const html = `<!DOCTYPE html>
  <html lang="vi">
    <head>
      <meta charset="UTF-8" />
      <title>Cloud Garden - Lỗi khởi động</title>
      <style>
        body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f3f6f3; font-family: sans-serif; color: #15251d; padding: 24px; }
        .box { max-width: 560px; background: #fff; border: 1px solid #d4e0d8; border-radius: 20px; padding: 28px; }
        h1 { margin: 0 0 12px; font-size: 18px; color: #991b1b; }
        p, code { font-size: 13px; line-height: 1.5; color: #475d51; word-break: break-word; }
        code { display: block; margin-top: 10px; background: #f8faf8; padding: 10px 12px; border-radius: 10px; border: 1px solid #d4e0d8; }
      </style>
    </head>
    <body>
      <div class="box">
        <h1>Không thể khởi động máy chủ cục bộ Cloud Garden</h1>
        <p>${escaped}</p>
        <code>Log: ${logEscaped}</code>
      </div>
    </body>
  </html>`;
  mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
}

function createWindow() {
  const iconPath = path.join(__dirname, "..", "build", "icon.png");
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 960,
    minHeight: 680,
    title: "Cloud Garden",
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (serverPort && url.startsWith(`http://127.0.0.1:${serverPort}/`)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 1040,
          height: 760,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  win.on("closed", () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  mainWindow = win;
  win.loadFile(path.join(__dirname, "loading.html"));
  return win;
}

async function startBackendAndLoad() {
  const standaloneDir = getStandaloneDir();
  const serverEntry = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverEntry)) {
    throw new Error(`Không tìm thấy server standalone tại ${serverEntry}`);
  }

  const customDataDir = process.env.CLOUD_GARDEN_DATA_DIR?.trim();
  const userDataDir = customDataDir ? path.resolve(customDataDir) : app.getPath("userData");
  const dbDir = path.join(userDataDir, "data");
  const evidenceDir = path.join(userDataDir, "evidence");
  const stagingDir = path.join(userDataDir, "staging");
  const logsDir = path.join(userDataDir, "logs");

  fs.mkdirSync(dbDir, { recursive: true });
  fs.mkdirSync(evidenceDir, { recursive: true });
  fs.mkdirSync(stagingDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });

  resolvedEvidenceDir = evidenceDir;
  resolvedLogFile = path.join(logsDir, "server.log");

  const port = await getFreePort();
  serverPort = port;

  const cleanEnv = { ...process.env };
  for (const key of Object.keys(cleanEnv)) {
    if (key.startsWith("ANTIGRAVITY_") || key.startsWith("AGY_")) {
      delete cleanEnv[key];
    }
  }

  cleanEnv.ELECTRON_RUN_AS_NODE = "1";
  cleanEnv.NODE_ENV = "production";
  cleanEnv.HOSTNAME = "127.0.0.1";
  cleanEnv.PORT = String(port);
  cleanEnv.CLOUD_GARDEN_HOST = "127.0.0.1";
  cleanEnv.CLOUD_GARDEN_PORT = String(port);
  cleanEnv.CLOUD_GARDEN_DATA_DIR = userDataDir;
  cleanEnv.CLOUD_GARDEN_DB_PATH = path.join(dbDir, "cloud-garden.db");
  cleanEnv.CLOUD_GARDEN_EVIDENCE_DIR = evidenceDir;
  cleanEnv.CLOUD_GARDEN_STAGING_DIR = stagingDir;
  cleanEnv.CLOUD_GARDEN_TESSDATA_DIR = path.join(standaloneDir, "ocr-data");

  if (process.platform === "darwin") {
    cleanEnv.CLOUD_GARDEN_OCR_BIN = path.join(
      standaloneDir,
      "tools",
      "evidence-ocr",
      "evidence-ocr"
    );
  }

  const logStream = fs.createWriteStream(resolvedLogFile, { flags: "a" });
  const proc = spawn(process.execPath, [serverEntry], {
    cwd: standaloneDir,
    env: cleanEnv,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });

  serverProcess = proc;
  proc.stdout?.pipe(logStream);
  proc.stderr?.pipe(logStream);
  proc.on("exit", () => {
    logStream.end();
  });

  await waitForServer(port);
  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(`http://127.0.0.1:${port}`);
  }
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  ipcMain.handle("cloud-garden:open-evidence-folder", async () => {
    if (!resolvedEvidenceDir) {
      return { ok: false, error: "Thư mục tài liệu chưa sẵn sàng." };
    }
    fs.mkdirSync(resolvedEvidenceDir, { recursive: true });
    const err = await shell.openPath(resolvedEvidenceDir);
    if (err) {
      return { ok: false, error: err };
    }
    return { ok: true };
  });

  ipcMain.handle("cloud-garden:open-external", async (_event, targetUrl) => {
    if (
      typeof targetUrl !== "string" ||
      !targetUrl.startsWith("https://github.com/ng-wngkh07/GrowAGarden/")
    ) {
      return { ok: false, error: "Liên kết không nằm trong danh sách phát hành chính thức." };
    }
    try {
      await shell.openExternal(targetUrl);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Không thể mở liên kết tải về.",
      };
    }
  });

  createWindow();
  try {
    await startBackendAndLoad();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    showStartupError(message);
  }
});

app.on("before-quit", () => {
  isQuitting = true;
  stopServer();
});

app.on("window-all-closed", () => {
  if (!isQuitting) {
    isQuitting = true;
    stopServer();
  }
  app.quit();
});
