import React, { useState, useCallback, useEffect, useRef } from 'react'
import { Panel, useDiff, useTableDiff } from './hooks/useDiff'
import { ControlBar } from './components/ControlBar'
import { TextPanel } from './components/TextPanel'
import { DiffView } from './components/DiffView'
import { DoomOverlay } from './components/DoomOverlay'
import { detectLanguage } from './utils/detectLanguage'
import { inferDelimiter } from './utils/tableParser'
import { PanelGroup, Tab, LineOperation, DisplayMode } from './types'

let counter = 0
function newId() {
  return `id-${++counter}`
}

function makeTab(overrides?: Partial<Tab>): Tab {
  return {
    id: newId(),
    text: '',
    encoding: 'UTF-8',
    language: 'plaintext',
    savedText: '',
    ...overrides,
  }
}

function makeGroup(): PanelGroup {
  const tab = makeTab()
  return { id: newId(), tabs: [tab], activeTabId: tab.id }
}

function decodeBuffer(buffer: number[], ext?: string): { text: string; encoding: string } {
  try {
    const uint8 = new Uint8Array(buffer)
    if (uint8[0] === 0xef && uint8[1] === 0xbb && uint8[2] === 0xbf) {
      return { text: new TextDecoder('utf-8').decode(uint8.slice(3)), encoding: 'UTF-8 BOM' }
    }
    if (uint8[0] === 0xff && uint8[1] === 0xfe) {
      return { text: new TextDecoder('utf-16le').decode(uint8.slice(2)), encoding: 'UTF-16 LE' }
    }
    if (uint8[0] === 0xfe && uint8[1] === 0xff) {
      return { text: new TextDecoder('utf-16be').decode(uint8.slice(2)), encoding: 'UTF-16 BE' }
    }
    try {
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(uint8)
      return { text: decoded, encoding: 'UTF-8' }
    } catch {
      const decoded = new TextDecoder('windows-1252').decode(uint8)
      return { text: decoded, encoding: 'Windows-1252' }
    }
  } catch {
    return { text: '', encoding: 'Unknown' }
  }
}

function transformLines(text: string, op: LineOperation): string {
  const trailing = text.endsWith('\n')
  let lines = text.split('\n')
  if (trailing) lines = lines.slice(0, -1)
  switch (op) {
    case 'sort-asc':
      lines = [...lines].sort((a, b) => a.localeCompare(b))
      break
    case 'sort-desc':
      lines = [...lines].sort((a, b) => b.localeCompare(a))
      break
    case 'remove-duplicates':
      lines = [...new Set(lines)]
      break
    case 'trim-whitespace':
      lines = lines.map((l) => l.trim())
      break
    case 'uppercase':
      lines = lines.map((l) => l.toUpperCase())
      break
    case 'lowercase':
      lines = lines.map((l) => l.toLowerCase())
      break
  }
  return lines.join('\n') + (trailing ? '\n' : '')
}

export default function App() {
  const [groups, setGroups] = useState<PanelGroup[]>([makeGroup(), makeGroup()])
  const [basePanelId, setBasePanelId] = useState<string>(() => groups[0].id)
  const [viewMode, setViewMode] = useState<'sidebyside' | 'unified'>('sidebyside')
  const [appMode, setAppMode] = useState<'input' | 'diff'>('input')
  const [displayMode, setDisplayMode] = useState<DisplayMode>('text')
  const [doomOpen, setDoomOpen] = useState(false)
  const doomOpenRef = useRef(false)
  useEffect(() => { doomOpenRef.current = doomOpen }, [doomOpen])

  useEffect(() => {
    const buf: string[] = []
    function onKey(e: KeyboardEvent) {
      if (e.key.length !== 1) return
      buf.push(e.key.toUpperCase())
      if (buf.length > 5) buf.shift()
      if (buf.join('') === 'IDDQD') {
        setDoomOpen(true)
        buf.length = 0
      } else if (doomOpenRef.current && buf.slice(-4).join('') === 'QUIT') {
        setDoomOpen(false)
        buf.length = 0
      }
    }
    function onKeyClose(e: KeyboardEvent) {
      if (doomOpenRef.current && e.metaKey && e.key === 'z') {
        setDoomOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('keydown', onKeyClose)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('keydown', onKeyClose)
    }
  }, [])

  // Keep a ref in sync to avoid stale closures in Monaco's addCommand
  const groupsRef = useRef(groups)
  useEffect(() => {
    groupsRef.current = groups
  }, [groups])

  // Keep basePanelId valid when panels are removed
  useEffect(() => {
    if (!groups.find((g) => g.id === basePanelId)) {
      setBasePanelId(groups[0]?.id ?? '')
    }
  }, [groups, basePanelId])

  // While in table mode, ensure every tab has a delimiter (covers files
  // loaded or tabs added after the initial table-mode toggle).
  useEffect(() => {
    if (displayMode !== 'table') return
    const needsInfer = groups.some((g) => g.tabs.some((t) => !t.delimiter))
    if (!needsInfer) return
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        tabs: g.tabs.map((t) =>
          t.delimiter ? t : { ...t, delimiter: inferDelimiter(t.text) }
        ),
      }))
    )
  }, [displayMode, groups])

  // Derive Panel[] for diff (no useMemo — O(n) on tiny array)
  const panels: Panel[] = groups.map((g) => {
    const t = g.tabs.find((t) => t.id === g.activeTabId) ?? g.tabs[0]
    return {
      id: g.id,
      text: t.text,
      fileName: t.fileName,
      encoding: t.encoding,
      language: t.language,
      delimiter: t.delimiter,
    }
  })

  const diffMap = useDiff(panels, basePanelId)
  const tableDiffMap = useTableDiff(panels, basePanelId)

  // --- Group / tab helpers ---

  const addPanel = useCallback(() => {
    setGroups((prev) => [...prev, makeGroup()])
  }, [])

  const removePanel = useCallback((groupId: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== groupId))
  }, [])

  const addTab = useCallback((groupId: string) => {
    const tab = makeTab()
    setGroups((prev) =>
      prev.map((g) => (g.id !== groupId ? g : { ...g, tabs: [...g.tabs, tab], activeTabId: tab.id }))
    )
  }, [])

  const selectTab = useCallback((groupId: string, tabId: string) => {
    setGroups((prev) => prev.map((g) => (g.id !== groupId ? g : { ...g, activeTabId: tabId })))
  }, [])

  const closeTab = useCallback((groupId: string, tabId: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g
        if (g.tabs.length <= 1) return g // don't close last tab
        const idx = g.tabs.findIndex((t) => t.id === tabId)
        const newTabs = g.tabs.filter((t) => t.id !== tabId)
        const newActive =
          g.activeTabId === tabId
            ? (newTabs[Math.min(idx, newTabs.length - 1)]?.id ?? newTabs[0].id)
            : g.activeTabId
        return { ...g, tabs: newTabs, activeTabId: newActive }
      })
    )
  }, [])

  const updateTabText = useCallback((groupId: string, tabId: string, text: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g
        return {
          ...g,
          tabs: g.tabs.map((t) =>
            t.id !== tabId ? t : { ...t, text, language: detectLanguage(text, undefined) }
          ),
        }
      })
    )
  }, [])

  // --- File loading (appends new tab; replaces if active tab is empty) ---

  function applyFileToGroup(
    prev: PanelGroup[],
    groupId: string,
    data: { text: string; encoding: string; language: string; fileName: string; filePath: string }
  ): PanelGroup[] {
    return prev.map((g) => {
      if (g.id !== groupId) return g
      const activeTab = g.tabs.find((t) => t.id === g.activeTabId) ?? g.tabs[0]
      const isEmptySlot = activeTab.text === '' && !activeTab.filePath
      const newTab: Tab = {
        id: isEmptySlot ? activeTab.id : newId(),
        text: data.text,
        encoding: data.encoding,
        language: data.language,
        fileName: data.fileName,
        filePath: data.filePath,
        savedText: data.text,
      }
      if (isEmptySlot) {
        return { ...g, tabs: g.tabs.map((t) => (t.id === activeTab.id ? newTab : t)), activeTabId: newTab.id }
      }
      return { ...g, tabs: [...g.tabs, newTab], activeTabId: newTab.id }
    })
  }

  const loadFile = useCallback(async (groupId: string) => {
    const data = await window.api.openFile()
    if (!data) return
    const { text, encoding } = decodeBuffer(data.buffer, data.ext)
    const language = detectLanguage(text, data.ext)
    setGroups((prev) =>
      applyFileToGroup(prev, groupId, { text, encoding, language, fileName: data.name, filePath: data.path })
    )
  }, [])

  const handleFileDrop = useCallback(async (groupId: string, filePath: string) => {
    const data = await window.api.readFile(filePath)
    if (!data) return
    const { text, encoding } = decodeBuffer(data.buffer, data.ext)
    const language = detectLanguage(text, data.ext)
    setGroups((prev) =>
      applyFileToGroup(prev, groupId, { text, encoding, language, fileName: data.name, filePath: data.path })
    )
  }, [])

  // --- Save ---

  const saveTab = useCallback(async (groupId: string, tabId: string) => {
    const g = groupsRef.current.find((g) => g.id === groupId)
    const tab = g?.tabs.find((t) => t.id === tabId)
    if (!tab) return

    if (tab.filePath) {
      await window.api.saveFile(tab.filePath, tab.text)
      setGroups((prev) =>
        prev.map((g) =>
          g.id !== groupId
            ? g
            : { ...g, tabs: g.tabs.map((t) => (t.id !== tabId ? t : { ...t, savedText: t.text })) }
        )
      )
    } else {
      await saveTabAs(groupId, tabId)
    }
  }, [])

  const saveTabAs = useCallback(async (groupId: string, tabId: string) => {
    const g = groupsRef.current.find((g) => g.id === groupId)
    const tab = g?.tabs.find((t) => t.id === tabId)
    if (!tab) return

    const result = await window.api.saveFileAs(tab.text, tab.fileName)
    if (!result) return
    setGroups((prev) =>
      prev.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              tabs: g.tabs.map((t) =>
                t.id !== tabId
                  ? t
                  : { ...t, filePath: result.filePath, fileName: result.name, savedText: t.text }
              ),
            }
      )
    )
  }, [])

  // --- Line operations ---

  const applyLineOp = useCallback((groupId: string, tabId: string, op: LineOperation) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g
        return {
          ...g,
          tabs: g.tabs.map((t) => (t.id !== tabId ? t : { ...t, text: transformLines(t.text, op) })),
        }
      })
    )
  }, [])

  // --- Merge from DiffView ---

  const handleMerge = useCallback((panelId: string, text: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== panelId) return g
        return {
          ...g,
          tabs: g.tabs.map((t) =>
            t.id === g.activeTabId ? { ...t, text, language: detectLanguage(text, undefined) } : t
          ),
        }
      })
    )
  }, [])

  const toggleViewMode = useCallback(() => {
    setViewMode((m) => (m === 'sidebyside' ? 'unified' : 'sidebyside'))
  }, [])

  const toggleAppMode = useCallback(() => {
    setAppMode((m) => (m === 'input' ? 'diff' : 'input'))
  }, [])

  // Switching to table mode for the first time: infer a delimiter for any tab
  // that doesn't already have one. Inference only fires once per tab — once
  // set, the user's choice (implicit or explicit) sticks.
  const setDisplayModeWithInfer = useCallback((mode: DisplayMode) => {
    if (mode === 'table') {
      setGroups((prev) =>
        prev.map((g) => ({
          ...g,
          tabs: g.tabs.map((t) =>
            t.delimiter ? t : { ...t, delimiter: inferDelimiter(t.text) }
          ),
        }))
      )
    }
    setDisplayMode(mode)
  }, [])

  return (
    <div style={styles.root}>
      <ControlBar
        panels={panels}
        basePanelId={basePanelId}
        viewMode={viewMode}
        appMode={appMode}
        displayMode={displayMode}
        onAddPanel={addPanel}
        onSetBase={setBasePanelId}
        onToggleViewMode={toggleViewMode}
        onToggleAppMode={toggleAppMode}
        onSetDisplayMode={setDisplayModeWithInfer}
      />

      <div style={styles.content}>
        {appMode === 'input' ? (
          <div style={styles.panelRow}>
            {groups.map((group) => {
              const activeTab = group.tabs.find((t) => t.id === group.activeTabId) ?? group.tabs[0]
              return (
                <TextPanel
                  key={group.id}
                  group={group}
                  isBase={group.id === basePanelId}
                  canRemove={groups.length > 2}
                  displayMode={displayMode}
                  delimiter={activeTab.delimiter ?? '\t'}
                  onSelectTab={selectTab}
                  onCloseTab={closeTab}
                  onNewTab={addTab}
                  onTextChange={updateTabText}
                  onLoadFile={loadFile}
                  onRemove={removePanel}
                  onSetBase={setBasePanelId}
                  onFileDrop={handleFileDrop}
                  onSave={saveTab}
                  onSaveAs={saveTabAs}
                  onLineOp={applyLineOp}
                />
              )
            })}
          </div>
        ) : (
          <DiffView
            panels={panels}
            basePanelId={basePanelId}
            diffMap={diffMap}
            viewMode={viewMode}
            displayMode={displayMode}
            tableDiffMap={tableDiffMap}
            onMerge={handleMerge}
          />
        )}
      </div>
      {doomOpen && <DoomOverlay onClose={() => setDoomOpen(false)} />}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    width: '100vw',
    overflow: 'hidden',
    background: '#1e1e1e',
  },
  content: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
  },
  panelRow: {
    display: 'flex',
    flex: 1,
    gap: '4px',
    padding: '8px',
    overflow: 'hidden',
  },
}
