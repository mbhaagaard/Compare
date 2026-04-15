"use strict";
const electron = require("electron");
const path = require("path");
const promises = require("fs/promises");
function createWindow() {
  const win = new electron.BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: "#1e1e1e",
    titleBarStyle: "hiddenInset",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      sandbox: false,
      contextIsolation: true
    }
  });
  if (process.env["ELECTRON_RENDERER_URL"]) {
    win.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    win.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
}
electron.app.whenReady().then(() => {
  createWindow();
  electron.app.on("activate", () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") electron.app.quit();
});
electron.ipcMain.handle("open-file-dialog", async () => {
  const { canceled, filePaths } = await electron.dialog.showOpenDialog({
    properties: ["openFile"],
    filters: [{ name: "All Files", extensions: ["*"] }]
  });
  if (canceled || filePaths.length === 0) return null;
  const filePath = filePaths[0];
  return readFileBinary(filePath);
});
electron.ipcMain.handle("read-file-binary", async (_event, filePath) => {
  return readFileBinary(filePath);
});
electron.ipcMain.handle("save-file", async (_, { filePath, content }) => {
  await promises.writeFile(filePath, content, "utf-8");
  return true;
});
electron.ipcMain.handle("save-file-as", async (_, { content, defaultName }) => {
  const { canceled, filePath } = await electron.dialog.showSaveDialog({
    defaultPath: defaultName,
    filters: [{ name: "All Files", extensions: ["*"] }]
  });
  if (canceled || !filePath) return null;
  await promises.writeFile(filePath, content, "utf-8");
  const name = filePath.split("/").pop();
  return { filePath, name };
});
async function readFileBinary(filePath) {
  const buffer = await promises.readFile(filePath);
  const parts = filePath.split("/");
  const name = parts[parts.length - 1];
  const extParts = name.split(".");
  const ext = extParts.length > 1 ? extParts[extParts.length - 1].toLowerCase() : "";
  return {
    buffer: Array.from(buffer),
    name,
    ext,
    path: filePath
  };
}
