import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { readFile, writeFile } from 'fs/promises'

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#1e1e1e',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('open-file-dialog', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'All Files', extensions: ['*'] }]
  })
  if (canceled || filePaths.length === 0) return null

  const filePath = filePaths[0]
  return readFileBinary(filePath)
})

ipcMain.handle('read-file-binary', async (_event, filePath: string) => {
  return readFileBinary(filePath)
})

ipcMain.handle('save-file', async (_, { filePath, content }: { filePath: string; content: string }) => {
  await writeFile(filePath, content, 'utf-8')
  return true
})

ipcMain.handle('save-file-as', async (_, { content, defaultName }: { content: string; defaultName?: string }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    defaultPath: defaultName,
    filters: [{ name: 'All Files', extensions: ['*'] }]
  })
  if (canceled || !filePath) return null
  await writeFile(filePath, content, 'utf-8')
  const name = filePath.split('/').pop()!
  return { filePath, name }
})

async function readFileBinary(filePath: string) {
  const buffer = await readFile(filePath)
  const parts = filePath.split('/')
  const name = parts[parts.length - 1]
  const extParts = name.split('.')
  const ext = extParts.length > 1 ? extParts[extParts.length - 1].toLowerCase() : ''

  return {
    buffer: Array.from(buffer),
    name,
    ext,
    path: filePath
  }
}
