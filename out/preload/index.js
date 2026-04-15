"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("api", {
  openFile: () => electron.ipcRenderer.invoke("open-file-dialog"),
  readFile: (path) => electron.ipcRenderer.invoke("read-file-binary", path),
  saveFile: (filePath, content) => electron.ipcRenderer.invoke("save-file", { filePath, content }),
  saveFileAs: (content, defaultName) => electron.ipcRenderer.invoke("save-file-as", { content, defaultName })
});
