"use strict";
const {app, BrowserWindow, clipboard, ClipboardItem, dialog, ipcMain, Menu, nativeImage, session, shell} = require("electron");
const {spawn} = require("node:child_process");
const {randomUUID} = require("node:crypto");
const {readFile} = require("node:fs/promises");
const {existsSync} = require("node:fs");
const path = require("node:path");
const {setTimeout: pause} = require("node:timers/promises");

const title = "RDR2 亡命手记";
const pages = new Set(["/", "/index.html", "/map.html", "/compendium.html"]);
const referenceHosts = new Set([
  "github.com", "reddead.fandom.com", "www.nexusmods.com", "www.gtabase.com", "outlawdb.com",
  "www.gamesradar.com", "gamefaqs.gamespot.com", "www.shacknews.com", "www.rdr2.org", "www.gamerguides.com", "www.powerpyx.com",
  "primewikis.com", "support.rockstargames.com",
]);
let win, origin, backend, closed, stopping = false, serviceReady = false;
let picker;

// 升级时复用旧版浏览器配置，实际勾选记录仍由本地服务单独保存。
const oldProfile = path.join(app.getPath("appData"), "荒野大镖客2 · 收集助手");
if (!app.commandLine.hasSwitch("user-data-dir") && existsSync(oldProfile)) {
  app.setPath("userData", oldProfile);
  app.setPath("sessionData", oldProfile);
}
app.setName(title);
app.commandLine.appendSwitch("disable-background-networking");
const debugPort = process.env.RDR2_QA_DEBUG_PORT;
if (/^[1-9]\d{0,4}$/.test(debugPort || "") && Number(debugPort) <= 65535) {
  app.commandLine.appendSwitch("remote-debugging-address", "127.0.0.1");
  app.commandLine.appendSwitch("remote-debugging-port", debugPort);
}

function stateDirectory() {
  const index = process.argv.indexOf("--state-dir");
  if (index < 0) return path.join(process.env.LOCALAPPDATA, "RDR2Collection");
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error("缺少进度目录路径。");
  return path.resolve(value);
}

function localURL(value) {
  const url = URL.parse(value);
  return url && url.origin === origin && !url.username && !url.password ? url : null;
}

function localPage(value) {
  const url = localURL(value);
  return Boolean(url && pages.has(url.pathname));
}

function fromWindow(event) {
  return win && !win.isDestroyed() && event.sender === win.webContents && event.senderFrame &&
    event.senderFrame === win.webContents.mainFrame && localPage(event.senderFrame.url);
}

function fail(error) {
  if (stopping) return;
  dialog.showErrorBox(title, error.message);
  app.quit();
}

async function startService() {
  const ready = path.join(app.getPath("temp"), "rdr2-ready-" + randomUUID() + ".json");
  const exe = path.join(path.dirname(process.execPath), "backend", "RDR2Service.exe");
  backend = spawn(exe, ["--serve", "--state-dir", stateDirectory(), "--port", "0", "--ready-file", ready], {
    cwd: path.dirname(exe), windowsHide: true, stdio: ["pipe", "ignore", "ignore"]
  });
  let spawnError;
  backend.once("error", err => { spawnError = err; });
  backend.stdin.on("error", () => {}); // 后台先退出时，关闭管道可能返回 EPIPE。
  closed = new Promise(resolve => backend.once("close", code => {
    resolve();
    if (serviceReady && !stopping) fail(new Error("本地存档服务已退出（" + code + "）。请重新打开" + title + "。"));
  }));
  const deadline = Date.now() + 60000;
  while (!stopping) {
    try {
      const info = JSON.parse(await readFile(ready, "utf8"));
      if (info.error) throw new Error(String(info.error));
      if (!Number.isInteger(info.port) || info.port < 1 || info.port > 65535) throw new Error("本地服务未返回有效端口。");
      origin = "http://127.0.0.1:" + info.port;
      serviceReady = true;
      return;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (spawnError) throw new Error("无法启动本地存档服务。" + spawnError.message);
    if (backend.exitCode !== null || backend.signalCode !== null)
      throw new Error("本地存档服务启动失败（" + (backend.exitCode ?? backend.signalCode) + "）。");
    if (Date.now() >= deadline) throw new Error("等待本地存档服务启动超时。");
    await pause(50);
  }
}

async function openWindow() {
  await startService();
  if (stopping) return;
  const browserSession = session.fromPartition("rdr2-local", {cache: false});
  await browserSession.setProxy({mode: "direct"});
  browserSession.webRequest.onBeforeRequest((details, callback) => {
    const inlineImage = details.resourceType === "image" && details.url.startsWith("data:image/");
    callback({cancel: !localURL(details.url) && !inlineImage});
  });
  browserSession.setPermissionCheckHandler(() => false);
  browserSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
  browserSession.on("will-download", event => event.preventDefault());

  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    title, width: 1440, height: 900, show: false, backgroundColor: "#281c14", icon: path.join(__dirname, "collector.ico"),
    webPreferences: {session: browserSession, sandbox: true, nodeIntegration: false, contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs")}
  });
  const contents = win.webContents;
  win.on("page-title-updated", (event, pageTitle) => {
    event.preventDefault();
    win.setTitle(pageTitle.includes("RDR2 Outlaw Journal") ? "RDR2 Outlaw Journal" : title);
  });
  const guard = event => { if (!localPage(event.url)) event.preventDefault(); };
  contents.on("will-frame-navigate", guard);
  contents.on("will-redirect", guard);
  contents.setWindowOpenHandler(() => ({action: "deny"}));
  contents.on("will-attach-webview", event => event.preventDefault());
  win.once("ready-to-show", () => debugPort ? win.showInactive() : win.show());
  await win.loadURL(origin + "/");
}

ipcMain.handle("rdr2:select-save", async event => {
  if (!fromWindow(event)) throw new Error("选档请求来源无效。");
  if (!picker) {
    // 故事存档通常没有扩展名，保留全部文件，选中后由后台读取实际格式。
    picker = dialog.showOpenDialog(win, {title: "选择故事模式存档", defaultPath: app.getPath("documents"),
      properties: ["openFile"], filters: [{name: "故事存档（SRDR 开头）", extensions: ["*"]}]})
      .finally(() => { picker = undefined; });
  }
  const result = await picker;
  return {path: result.canceled ? "" : result.filePaths[0]};
});

ipcMain.handle("rdr2:copy-photo", async (event, id, save) => {
  if (!fromWindow(event) || typeof id !== "string" || !/^PRDR[0-9]+(?:_[0-9]+)?$/.test(id) || typeof save !== "string")
    throw new Error("照片请求无效。");
  const url = new URL("/api/photos/" + id, origin);
  url.searchParams.set("save", save);
  const response = await fetch(url, {redirect: "error"});
  if (!response.ok || response.headers.get("content-type") !== "image/jpeg") throw new Error("无法读取这张照片。");
  const picture = nativeImage.createFromBuffer(Buffer.from(await response.arrayBuffer()));
  if (picture.isEmpty()) throw new Error("无法打开照片原图。");
  const png = new Blob([picture.toPNG()], {type: "image/png"});
  await clipboard.write([new ClipboardItem({"image/png": png})]);
});

ipcMain.on("rdr2:open-reference", (event, value) => {
  if (!fromWindow(event) || typeof value !== "string") return;
  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.username || url.password || url.port || !referenceHosts.has(url.hostname)) return;
  shell.openExternal(url.href).catch(() => {
    if (win && !win.isDestroyed()) dialog.showMessageBox(win, {type: "error", title, message: "无法用系统浏览器打开来源链接。"});
  });
});

app.on("window-all-closed", () => app.quit());
app.on("before-quit", event => {
  if (!backend?.pid || backend.exitCode !== null || backend.signalCode !== null) { stopping = true; return; }
  event.preventDefault();
  if (stopping) return;
  stopping = true;
  backend.stdin.end();
  // 正常退出会保存完当前操作再释放锁；服务卡住时才结束本次启动的子进程。
  const timer = setTimeout(() => backend.kill(), 5000);
  closed.then(() => { clearTimeout(timer); app.quit(); });
});
app.whenReady().then(openWindow).catch(fail);
