import React, { useState, useEffect, useRef } from 'react'
import { Tab, LineOperation } from '../types'

interface TabBarProps {
  tabs: Tab[]
  activeTabId: string
  isBase: boolean
  canRemovePanel: boolean
  onSelectTab(tabId: string): void
  onCloseTab(tabId: string): void
  onNewTab(): void
  onOpenFile(): void
  onSetBase(): void
  onRemovePanel(): void
  onSave(): void
  onSaveAs(): void
  onLineOp(op: LineOperation): void
}

const LINE_OPS: { label: string; op: LineOperation }[] = [
  { label: 'Sort A→Z', op: 'sort-asc' },
  { label: 'Sort Z→A', op: 'sort-desc' },
  { label: 'Remove Duplicates', op: 'remove-duplicates' },
  { label: 'Trim Whitespace', op: 'trim-whitespace' },
  { label: 'UPPERCASE', op: 'uppercase' },
  { label: 'lowercase', op: 'lowercase' },
]

export function TabBar({
  tabs,
  activeTabId,
  isBase,
  canRemovePanel,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onOpenFile,
  onSetBase,
  onRemovePanel,
  onSave,
  onSaveAs,
  onLineOp,
}: TabBarProps) {
  const [linesOpen, setLinesOpen] = useState(false)
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null)
  const linesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!linesOpen) return
    function handleClick(e: MouseEvent) {
      if (linesRef.current && !linesRef.current.contains(e.target as Node)) {
        setLinesOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [linesOpen])

  return (
    <div style={styles.tabBar}>
      {/* Tab strip */}
      <div style={styles.tabStrip}>
        {tabs.map((tab) => {
          const active = tab.id === activeTabId
          const dirty = tab.text !== tab.savedText
          return (
            <div
              key={tab.id}
              style={{
                ...styles.tab,
                ...(active ? styles.tabActive : styles.tabInactive),
              }}
              onClick={() => onSelectTab(tab.id)}
              onMouseEnter={() => setHoveredTabId(tab.id)}
              onMouseLeave={() => setHoveredTabId(null)}
              title={tab.filePath ?? tab.fileName ?? 'Untitled'}
            >
              {dirty && <span style={styles.dirty}>•&nbsp;</span>}
              <span style={styles.tabName}>{tab.fileName ?? 'Untitled'}</span>
              {tabs.length > 1 && (
                <button
                  style={{ ...styles.closeBtn, opacity: hoveredTabId === tab.id ? 1 : 0 }}
                  onClick={(e) => {
                    e.stopPropagation()
                    onCloseTab(tab.id)
                  }}
                  title="Close tab"
                >
                  ×
                </button>
              )}
            </div>
          )
        })}
        <button style={styles.newTabBtn} onClick={onNewTab} title="New tab">
          +
        </button>
      </div>

      {/* Toolbar */}
      <div style={styles.toolbar}>
        <button style={styles.btn} onClick={onOpenFile}>
          Open
        </button>
        <button style={styles.btn} onClick={onSave} title="Save (⌘S)">
          Save
        </button>
        <button style={styles.btn} onClick={onSaveAs} title="Save As (⌘⇧S)">
          Save As
        </button>

        {/* Lines dropdown */}
        <div style={styles.dropdown} ref={linesRef}>
          <button style={styles.btn} onClick={() => setLinesOpen((v) => !v)}>
            Lines ▾
          </button>
          {linesOpen && (
            <div style={styles.menu}>
              {LINE_OPS.map(({ label, op }) => (
                <button
                  key={op}
                  style={styles.menuItem}
                  onClick={() => {
                    onLineOp(op)
                    setLinesOpen(false)
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {!isBase && (
          <button style={styles.btn} onClick={onSetBase}>
            Set Base
          </button>
        )}
        {isBase && <span style={styles.baseBadge}>BASE</span>}

        {canRemovePanel && (
          <button style={{ ...styles.btn, ...styles.removeBtn }} onClick={onRemovePanel} title="Remove panel">
            ×
          </button>
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  tabBar: {
    display: 'flex',
    alignItems: 'stretch',
    background: '#252526',
    borderBottom: '1px solid #3c3c3c',
    flexShrink: 0,
    minHeight: '34px',
  },
  tabStrip: {
    display: 'flex',
    alignItems: 'stretch',
    overflowX: 'auto',
    flex: 1,
    minWidth: 0,
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    padding: '0 10px',
    fontSize: '12px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    borderRight: '1px solid #3c3c3c',
    gap: '4px',
    minWidth: 0,
    maxWidth: '180px',
  },
  tabActive: {
    background: '#1e1e1e',
    color: '#cccccc',
    borderBottom: '2px solid #1e1e1e',
  },
  tabInactive: {
    background: '#2d2d2d',
    color: '#888',
  },
  tabName: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    flex: 1,
    minWidth: 0,
  },
  dirty: {
    color: '#e5c07b',
    flexShrink: 0,
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#888',
    cursor: 'pointer',
    fontSize: '14px',
    lineHeight: '1',
    padding: '0 2px',
    flexShrink: 0,
    opacity: 0,
  },
  newTabBtn: {
    background: 'none',
    border: 'none',
    color: '#888',
    cursor: 'pointer',
    fontSize: '16px',
    padding: '0 10px',
    flexShrink: 0,
    alignSelf: 'center',
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '0 6px',
    flexShrink: 0,
    borderLeft: '1px solid #3c3c3c',
  },
  btn: {
    fontSize: '11px',
    padding: '2px 8px',
    background: '#3c3c3c',
    color: '#cccccc',
    border: '1px solid #555',
    borderRadius: '3px',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  removeBtn: {
    fontSize: '16px',
    padding: '0 7px',
    lineHeight: '20px',
    color: '#f48771',
  },
  baseBadge: {
    fontSize: '10px',
    padding: '2px 6px',
    borderRadius: '3px',
    background: '#2a2a5a',
    color: '#9cdcfe',
    fontFamily: 'monospace',
    whiteSpace: 'nowrap',
  },
  dropdown: {
    position: 'relative',
  },
  menu: {
    position: 'absolute',
    top: '100%',
    right: 0,
    background: '#252526',
    border: '1px solid #3c3c3c',
    borderRadius: '3px',
    zIndex: 100,
    minWidth: '160px',
    display: 'flex',
    flexDirection: 'column',
  },
  menuItem: {
    background: 'none',
    border: 'none',
    color: '#cccccc',
    fontSize: '12px',
    padding: '6px 12px',
    cursor: 'pointer',
    textAlign: 'left',
  },
}
