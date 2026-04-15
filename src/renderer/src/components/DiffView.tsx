import React, { useCallback, useRef, useEffect, useState } from 'react'
import Editor from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import { Panel } from '../hooks/useDiff'
import { LineChange, Hunk, computeHunks, applyHunkToBase, applyHunkToOther } from '../utils/computeDiff'
import { computeUnifiedDiff } from '../utils/computeDiff'
import { DisplayMode } from '../types'
import { TableDiff } from '../utils/computeTableDiff'
import { TableGrid } from './TableGrid'
import { parseTable } from '../utils/tableParser'

interface DiffViewProps {
  panels: Panel[]
  basePanelId: string
  diffMap: Map<string, LineChange[]>
  viewMode: 'sidebyside' | 'unified'
  displayMode: DisplayMode
  tableDiffMap: Map<string, TableDiff>
  onMerge: (targetId: string, text: string) => void
}

const MONACO_THEME = 'vs-dark'

const DECORATION_ADDED: Monaco.editor.IModelDecorationOptions = {
  isWholeLine: true,
  className: 'diff-added-line',
  glyphMarginClassName: 'diff-added-glyph',
  overviewRuler: { color: '#3c7a3c', position: 1 }
}

const DECORATION_REMOVED: Monaco.editor.IModelDecorationOptions = {
  isWholeLine: true,
  className: 'diff-removed-line',
  glyphMarginClassName: 'diff-removed-glyph',
  overviewRuler: { color: '#7a3c3c', position: 1 }
}

function TwoPanelHeader({
  base,
  other,
  onMerge
}: {
  base: Panel
  other: Panel
  onMerge: (targetId: string, text: string) => void
}) {
  return (
    <div style={styles.header2Panel}>
      <span style={styles.headerLabel}>{base.fileName || 'Base'}</span>
      <div style={styles.headerActions}>
        <button
          style={styles.mergeBtn}
          onClick={() => onMerge(base.id, other.text)}
          title="Replace left panel content with right panel content"
        >
          ← Overwrite left
        </button>
        <button
          style={styles.mergeBtn}
          onClick={() => onMerge(other.id, base.text)}
          title="Replace right panel content with left panel content"
        >
          Overwrite right →
        </button>
      </div>
      <span style={{ ...styles.headerLabel, textAlign: 'right' }}>
        {other.fileName || 'Modified'}
      </span>
    </div>
  )
}

function MultiPanelHeader({
  panel,
  basePanel,
  isBase,
  onMerge
}: {
  panel: Panel
  basePanel: Panel
  isBase: boolean
  onMerge: (targetId: string, text: string) => void
}) {
  return (
    <div style={styles.panelHeader}>
      <span style={styles.headerLabel}>{panel.fileName || panel.id}</span>
      <div style={styles.headerActions}>
        {isBase ? (
          <span style={styles.baseTag}>base</span>
        ) : (
          <>
            <button
              style={styles.mergeBtn}
              onClick={() => onMerge(panel.id, basePanel.text)}
              title="Replace this panel with base content"
            >
              ← From base
            </button>
            <button
              style={styles.mergeBtn}
              onClick={() => onMerge(basePanel.id, panel.text)}
              title="Replace base with this panel's content"
            >
              → To base
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function SingleEditorPanel({
  panel,
  changes,
  scrollSyncRef,
  editorIndex,
  hunks,
  onHunkToBase,
  onHunkRevert
}: {
  panel: Panel
  changes: LineChange[]
  scrollSyncRef: React.MutableRefObject<Array<Monaco.editor.IStandaloneCodeEditor | null>>
  editorIndex: number
  hunks?: Hunk[]
  onHunkToBase?: (hunk: Hunk) => void
  onHunkRevert?: (hunk: Hunk) => void
}) {
  const decorationsRef = useRef<string[]>([])
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
  const [scrollTop, setScrollTop] = useState(0)

  const handleMount = useCallback(
    (editor: Monaco.editor.IStandaloneCodeEditor) => {
      editorRef.current = editor
      scrollSyncRef.current[editorIndex] = editor

      applyDecorations(editor, changes, decorationsRef)

      editor.onDidScrollChange(() => {
        const top = editor.getScrollTop()
        const left = editor.getScrollLeft()
        setScrollTop(top)
        scrollSyncRef.current.forEach((other, i) => {
          if (i !== editorIndex && other) {
            other.setScrollPosition({ scrollTop: top, scrollLeft: left })
          }
        })
      })
    },
    [editorIndex, changes]
  )

  useEffect(() => {
    if (editorRef.current) {
      applyDecorations(editorRef.current, changes, decorationsRef)
    }
  }, [changes])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Editor
        height="100%"
        language={panel.language}
        value={panel.text}
        theme={MONACO_THEME}
        options={{
          readOnly: true,
          lineNumbers: 'on',
          glyphMargin: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: 'off',
          renderLineHighlight: 'none'
        }}
        onMount={handleMount}
      />
      {hunks && hunks.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          {hunks.map((hunk) => {
            const top = editorRef.current
              ? editorRef.current.getTopForLineNumber(hunk.otherStart) - scrollTop
              : -9999
            return (
              <div
                key={hunk.index}
                style={{
                  position: 'absolute',
                  top,
                  right: 4,
                  pointerEvents: 'auto',
                  display: 'flex',
                  gap: 2
                }}
              >
                <button style={styles.hunkBtn} onClick={() => onHunkToBase?.(hunk)} title="Accept into base">
                  ← base
                </button>
                <button style={styles.hunkBtn} onClick={() => onHunkRevert?.(hunk)} title="Revert to base">
                  ↺
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function applyDecorations(
  editor: Monaco.editor.IStandaloneCodeEditor,
  changes: LineChange[],
  decorationsRef: React.MutableRefObject<string[]>
) {
  const decorations: Monaco.editor.IModelDeltaDecoration[] = changes.map((c) => ({
    range: {
      startLineNumber: c.lineNumber,
      startColumn: 1,
      endLineNumber: c.lineNumber,
      endColumn: 1
    },
    options: c.type === 'added' ? DECORATION_ADDED : DECORATION_REMOVED
  }))

  decorationsRef.current = editor.deltaDecorations(decorationsRef.current, decorations)
}

export function DiffView({
  panels,
  basePanelId,
  diffMap,
  viewMode,
  displayMode,
  tableDiffMap,
  onMerge,
}: DiffViewProps) {
  const scrollSyncRef = useRef<Array<Monaco.editor.IStandaloneCodeEditor | null>>(
    Array(panels.length).fill(null)
  )

  useEffect(() => {
    scrollSyncRef.current = Array(panels.length).fill(null)
  }, [panels.length])

  // Table mode: render side-by-side TableGrids. Always side-by-side (no
  // unified table view in v1).
  if (displayMode === 'table') {
    return renderTableDiff({ panels, basePanelId, tableDiffMap, onMerge })
  }

  if (viewMode === 'unified') {
    const unifiedText = computeUnifiedDiff(
      panels.map((p) => ({ id: p.id, text: p.text, label: p.fileName || p.id })),
      basePanelId
    )

    return (
      <div style={styles.container}>
        <Editor
          height="100%"
          language="diff"
          value={unifiedText}
          theme={MONACO_THEME}
          options={{
            readOnly: true,
            lineNumbers: 'on',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            wordWrap: 'off'
          }}
        />
      </div>
    )
  }

  // 2-panel: TwoPanelHeader + two SingleEditorPanels with hunk overlay
  if (panels.length === 2) {
    const base = panels.find((p) => p.id === basePanelId) || panels[0]
    const other = panels.find((p) => p.id !== basePanelId) || panels[1]
    const hunks = computeHunks(base.text, other.text)

    return (
      <div style={styles.columnContainer}>
        <TwoPanelHeader base={base} other={other} onMerge={onMerge} />
        <div style={styles.row}>
          <div style={styles.editorArea}>
            <SingleEditorPanel
              panel={base}
              changes={[]}
              scrollSyncRef={scrollSyncRef}
              editorIndex={0}
            />
          </div>
          <div style={styles.editorArea}>
            <SingleEditorPanel
              panel={other}
              changes={diffMap.get(other.id) || []}
              scrollSyncRef={scrollSyncRef}
              editorIndex={1}
              hunks={hunks}
              onHunkToBase={(hunk) => onMerge(base.id, applyHunkToBase(base.text, hunk))}
              onHunkRevert={(hunk) => onMerge(other.id, applyHunkToOther(other.text, hunk))}
            />
          </div>
        </div>
      </div>
    )
  }

  // N > 2 panels: row of editors with decorations and hunk buttons on non-base panels
  const basePanel = panels.find((p) => p.id === basePanelId) || panels[0]

  return (
    <div style={styles.row}>
      {panels.map((panel, i) => {
        const isBase = panel.id === basePanelId
        const hunks = isBase ? undefined : computeHunks(basePanel.text, panel.text)

        return (
          <div key={panel.id} style={styles.editorWrapper}>
            <MultiPanelHeader
              panel={panel}
              basePanel={basePanel}
              isBase={isBase}
              onMerge={onMerge}
            />
            <div style={styles.editorArea}>
              <SingleEditorPanel
                panel={panel}
                changes={diffMap.get(panel.id) || []}
                scrollSyncRef={scrollSyncRef}
                editorIndex={i}
                hunks={hunks}
                onHunkToBase={isBase ? undefined : (hunk) => onMerge(basePanel.id, applyHunkToBase(basePanel.text, hunk))}
                onHunkRevert={isBase ? undefined : (hunk) => onMerge(panel.id, applyHunkToOther(panel.text, hunk))}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function renderTableDiff({
  panels,
  basePanelId,
  tableDiffMap,
  onMerge,
}: {
  panels: Panel[]
  basePanelId: string
  tableDiffMap: Map<string, TableDiff>
  onMerge: (targetId: string, text: string) => void
}) {
  const basePanel = panels.find((p) => p.id === basePanelId) || panels[0]

  // 2-panel layout uses the TwoPanelHeader (overwrite buttons spanning the row).
  if (panels.length === 2) {
    const other = panels.find((p) => p.id !== basePanelId) || panels[1]
    return (
      <div style={styles.columnContainer}>
        <TwoPanelHeader base={basePanel} other={other} onMerge={onMerge} />
        <div style={styles.row}>
          <div style={styles.editorArea}>
            <TableGrid
              rows={parseTable(basePanel.text, basePanel.delimiter ?? '\t')}
              readOnly
              diff={tableDiffMap.get(basePanel.id)}
            />
          </div>
          <div style={styles.editorArea}>
            <TableGrid
              rows={parseTable(other.text, other.delimiter ?? '\t')}
              readOnly
              diff={tableDiffMap.get(other.id)}
            />
          </div>
        </div>
      </div>
    )
  }

  // N > 2: row of grids with per-panel headers and merge buttons.
  return (
    <div style={styles.row}>
      {panels.map((panel) => {
        const isBase = panel.id === basePanelId
        return (
          <div key={panel.id} style={styles.editorWrapper}>
            <MultiPanelHeader
              panel={panel}
              basePanel={basePanel}
              isBase={isBase}
              onMerge={onMerge}
            />
            <div style={styles.editorArea}>
              <TableGrid
                rows={parseTable(panel.text, panel.delimiter ?? '\t')}
                readOnly
                diff={tableDiffMap.get(panel.id)}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    overflow: 'hidden'
  },
  columnContainer: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    overflow: 'hidden'
  },
  row: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
    gap: '2px'
  },
  editorWrapper: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    overflow: 'hidden',
    borderLeft: '1px solid #3c3c3c'
  },
  editorArea: {
    flex: 1,
    overflow: 'hidden'
  },
  header2Panel: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '4px 12px',
    background: '#252526',
    borderBottom: '1px solid #3c3c3c',
    flexShrink: 0,
    gap: '8px'
  },
  panelHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '4px 8px',
    background: '#252526',
    borderBottom: '1px solid #3c3c3c',
    flexShrink: 0,
    gap: '8px',
    minHeight: '30px'
  },
  headerLabel: {
    color: '#cccccc',
    fontSize: '12px',
    fontFamily: 'monospace',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    flex: 1
  },
  headerActions: {
    display: 'flex',
    gap: '4px',
    flexShrink: 0
  },
  mergeBtn: {
    background: '#2d4a6e',
    color: '#9cdcfe',
    border: '1px solid #3a6ea5',
    borderRadius: '3px',
    padding: '2px 8px',
    fontSize: '11px',
    cursor: 'pointer',
    fontFamily: 'monospace',
    whiteSpace: 'nowrap'
  },
  baseTag: {
    color: '#888',
    fontSize: '11px',
    fontFamily: 'monospace',
    padding: '2px 6px',
    border: '1px solid #444',
    borderRadius: '3px'
  },
  hunkBtn: {
    background: '#1e3a1e',
    color: '#6dbf6d',
    border: '1px solid #3a6a3a',
    borderRadius: '3px',
    padding: '1px 6px',
    fontSize: '11px',
    cursor: 'pointer',
    fontFamily: 'monospace',
    whiteSpace: 'nowrap',
    lineHeight: '18px'
  }
}
