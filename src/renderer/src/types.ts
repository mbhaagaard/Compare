export type LineOperation = 'sort-asc' | 'sort-desc' | 'remove-duplicates' | 'trim-whitespace' | 'uppercase' | 'lowercase'

export type DisplayMode = 'text' | 'table'

export type Delimiter = '\t' | ',' | ';'

export interface Tab {
  id: string
  text: string
  fileName?: string
  filePath?: string
  encoding: string
  language: string
  savedText: string // snapshot at last save/load; dirty = text !== savedText
  /** Per-tab delimiter remembered once the user switches that tab to table view. */
  delimiter?: Delimiter
}

export interface PanelGroup {
  id: string
  tabs: Tab[]
  activeTabId: string
}
