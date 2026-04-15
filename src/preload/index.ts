import { contextBridge, ipcRenderer } from 'electron'

export interface FileData {
  buffer: number[]
  name: string
  ext: string
  path: string
}

contextBridge.exposeInMainWorld('api', {
  openFile: (): Promise<FileData | null> => ipcRenderer.invoke('open-file-dialog'),
  readFile: (path: string): Promise<FileData | null> => ipcRenderer.invoke('read-file-binary', path),
  saveFile: (filePath: string, content: string): Promise<boolean> =>
    ipcRenderer.invoke('save-file', { filePath, content }),
  saveFileAs: (content: string, defaultName?: string): Promise<{ filePath: string; name: string } | null> =>
    ipcRenderer.invoke('save-file-as', { content, defaultName }),
})
