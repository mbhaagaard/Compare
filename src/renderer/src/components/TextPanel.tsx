import React, { useCallback, useMemo, useRef } from 'react'
import Editor from '@monaco-editor/react'
import { PanelGroup, LineOperation, DisplayMode, Delimiter } from '../types'
import { TabBar } from './TabBar'
import { TableGrid } from './TableGrid'
import { parseTable, serializeTable } from '../utils/tableParser'

interface TextPanelProps {
  group: PanelGroup
  isBase: boolean
  canRemove: boolean
  displayMode: DisplayMode
  delimiter: Delimiter
  onSelectTab(groupId: string, tabId: string): void
  onCloseTab(groupId: string, tabId: string): void
  onNewTab(groupId: string): void
  onTextChange(groupId: string, tabId: string, text: string): void
  onLoadFile(groupId: string): void
  onRemove(groupId: string): void
  onSetBase(groupId: string): void
  onFileDrop(groupId: string, filePath: string): void
  onSave(groupId: string, tabId: string): void
  onSaveAs(groupId: string, tabId: string): void
  onLineOp(groupId: string, tabId: string, op: LineOperation): void
}

export function TextPanel({
  group,
  isBase,
  canRemove,
  displayMode,
  delimiter,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onTextChange,
  onLoadFile,
  onRemove,
  onSetBase,
  onFileDrop,
  onSave,
  onSaveAs,
  onLineOp,
}: TextPanelProps) {
  const isDragging = useRef(false)
  const activeTab = group.tabs.find((t) => t.id === group.activeTabId) ?? group.tabs[0]
  const tableRows = useMemo(
    () => (displayMode === 'table' ? parseTable(activeTab.text, delimiter) : []),
    [displayMode, activeTab.text, delimiter]
  )
  const handleTableChange = useCallback(
    (rows: string[][]) => {
      onTextChange(group.id, activeTab.id, serializeTable(rows, delimiter))
    },
    [group.id, activeTab.id, delimiter, onTextChange]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const files = Array.from(e.dataTransfer.files)
      if (files.length > 0) {
        const file = files[0] as File & { path?: string }
        if (file.path) {
          onFileDrop(group.id, file.path)
        }
      }
    },
    [group.id, onFileDrop]
  )

  return (
    <div style={styles.panel} onDragOver={handleDragOver} onDrop={handleDrop}>
      <TabBar
        tabs={group.tabs}
        activeTabId={group.activeTabId}
        isBase={isBase}
        canRemovePanel={canRemove}
        onSelectTab={(tabId) => onSelectTab(group.id, tabId)}
        onCloseTab={(tabId) => onCloseTab(group.id, tabId)}
        onNewTab={() => onNewTab(group.id)}
        onOpenFile={() => onLoadFile(group.id)}
        onSetBase={() => onSetBase(group.id)}
        onRemovePanel={() => onRemove(group.id)}
        onSave={() => onSave(group.id, activeTab.id)}
        onSaveAs={() => onSaveAs(group.id, activeTab.id)}
        onLineOp={(op) => onLineOp(group.id, activeTab.id, op)}
      />
      <div style={styles.editorWrapper}>
        {displayMode === 'table' ? (
          <TableGrid
            key={activeTab.id}
            rows={tableRows}
            readOnly={false}
            onChange={handleTableChange}
          />
        ) : (
          <Editor
            key={activeTab.id}
            height="100%"
            value={activeTab.text}
            language={activeTab.language}
            theme="vs-dark"
            options={{
              readOnly: false,
              lineNumbers: 'on',
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              wordWrap: 'off',
              automaticLayout: true,
              folding: true,
            }}
            onChange={(value) => onTextChange(group.id, activeTab.id, value ?? '')}
            onMount={(editor, monaco) => {
              editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () =>
                onSave(group.id, activeTab.id)
              )
              editor.addCommand(
                monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyS,
                () => onSaveAs(group.id, activeTab.id)
              )
              editor.focus()
            }}
          />
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    minWidth: 0,
    border: '1px solid #3c3c3c',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  editorWrapper: {
    flex: 1,
    overflow: 'hidden',
  },
}
