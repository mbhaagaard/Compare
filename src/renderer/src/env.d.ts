/// <reference types="vite/client" />

interface FileData {
  buffer: number[]
  name: string
  ext: string
  path: string
}

interface Window {
  api: {
    openFile(): Promise<FileData | null>
    readFile(path: string): Promise<FileData | null>
    saveFile(filePath: string, content: string): Promise<boolean>
    saveFileAs(content: string, defaultName?: string): Promise<{ filePath: string; name: string } | null>
  }
}
