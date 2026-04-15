import React from 'react'
import { Panel } from '../hooks/useDiff'
import { DisplayMode } from '../types'

interface ControlBarProps {
  panels: Panel[]
  basePanelId: string
  viewMode: 'sidebyside' | 'unified'
  appMode: 'input' | 'diff'
  displayMode: DisplayMode
  onAddPanel: () => void
  onSetBase: (id: string) => void
  onToggleViewMode: () => void
  onToggleAppMode: () => void
  onSetDisplayMode: (mode: DisplayMode) => void
}

export function ControlBar({
  panels,
  basePanelId,
  viewMode,
  appMode,
  displayMode,
  onAddPanel,
  onSetBase,
  onToggleViewMode,
  onToggleAppMode,
  onSetDisplayMode,
}: ControlBarProps) {
  return (
    <div style={styles.bar}>
      <div style={styles.left}>
        <span style={styles.title}>Compare</span>
      </div>
      <div style={styles.center}>
        <button style={styles.btn} onClick={onAddPanel} title="Add a new panel">
          + Add Panel
        </button>

        <div style={styles.divider} />

        <div style={styles.segmented}>
          <button
            style={{ ...styles.seg, ...(appMode === 'input' ? styles.segActive : {}) }}
            onClick={() => appMode !== 'input' && onToggleAppMode()}
          >
            Input
          </button>
          <button
            style={{ ...styles.seg, ...(appMode === 'diff' ? styles.segActive : {}) }}
            onClick={() => appMode !== 'diff' && onToggleAppMode()}
          >
            Diff
          </button>
        </div>

        <div style={styles.divider} />
        <div style={styles.segmented}>
          <button
            style={{ ...styles.seg, ...(displayMode === 'text' ? styles.segActive : {}) }}
            onClick={() => displayMode !== 'text' && onSetDisplayMode('text')}
            title="Render content as text in the Monaco editor"
          >
            Text
          </button>
          <button
            style={{ ...styles.seg, ...(displayMode === 'table' ? styles.segActive : {}) }}
            onClick={() => displayMode !== 'table' && onSetDisplayMode('table')}
            title="Render content as a table (TSV/CSV)"
          >
            Table
          </button>
        </div>

        {appMode === 'diff' && displayMode === 'text' && (
          <>
            <div style={styles.divider} />
            <div style={styles.segmented}>
              <button
                style={{ ...styles.seg, ...(viewMode === 'sidebyside' ? styles.segActive : {}) }}
                onClick={() => viewMode !== 'sidebyside' && onToggleViewMode()}
              >
                Side by Side
              </button>
              <button
                style={{ ...styles.seg, ...(viewMode === 'unified' ? styles.segActive : {}) }}
                onClick={() => viewMode !== 'unified' && onToggleViewMode()}
              >
                Unified
              </button>
            </div>
          </>
        )}

        {appMode === 'diff' && panels.length > 2 && (
          <>
            <div style={styles.divider} />
            <label style={styles.label}>Base:</label>
            <select
              style={styles.select}
              value={basePanelId}
              onChange={(e) => onSetBase(e.target.value)}
            >
              {panels.map((p, i) => (
                <option key={p.id} value={p.id}>
                  {p.fileName || `Panel ${i + 1}`}
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      <div style={styles.right} />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  bar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
    height: '48px',
    background: '#323233',
    borderBottom: '1px solid #3c3c3c',
    flexShrink: 0,
    WebkitAppRegion: 'drag' as unknown as undefined,
    gap: '8px'
  },
  left: {
    display: 'flex',
    alignItems: 'center',
    minWidth: '80px',
    paddingLeft: '70px'
  },
  title: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#e0e0e0',
    letterSpacing: '0.5px'
  },
  center: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    WebkitAppRegion: 'no-drag' as unknown as undefined
  },
  right: {
    minWidth: '80px'
  },
  btn: {
    fontSize: '12px',
    padding: '4px 12px',
    background: '#0e639c',
    color: '#ffffff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 500
  },
  divider: {
    width: '1px',
    height: '20px',
    background: '#555',
    margin: '0 4px'
  },
  segmented: {
    display: 'flex',
    border: '1px solid #555',
    borderRadius: '4px',
    overflow: 'hidden'
  },
  seg: {
    fontSize: '12px',
    padding: '4px 12px',
    background: '#3c3c3c',
    color: '#cccccc',
    border: 'none',
    borderRight: '1px solid #555',
    cursor: 'pointer'
  },
  segActive: {
    background: '#0e639c',
    color: '#ffffff'
  },
  label: {
    fontSize: '12px',
    color: '#aaa'
  },
  select: {
    fontSize: '12px',
    padding: '3px 8px',
    background: '#3c3c3c',
    color: '#cccccc',
    border: '1px solid #555',
    borderRadius: '4px',
    cursor: 'pointer'
  }
}
