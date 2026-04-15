import React from 'react'

interface PanelHeaderProps {
  panelId: string
  label: string
  language: string
  encoding: string
  fileName?: string
  isBase: boolean
  canRemove: boolean
  onRemove: () => void
  onSetBase: () => void
}

export function PanelHeader({
  label,
  language,
  encoding,
  fileName,
  isBase,
  canRemove,
  onRemove,
  onSetBase
}: PanelHeaderProps) {
  return (
    <div style={styles.header}>
      <div style={styles.left}>
        <span style={styles.label}>{fileName || label}</span>
        <span style={styles.badge}>{language.toUpperCase()}</span>
        <span style={{ ...styles.badge, background: '#2a4a2a' }}>{encoding}</span>
        {isBase && <span style={{ ...styles.badge, background: '#2a2a5a' }}>BASE</span>}
      </div>
      <div style={styles.right}>
        {!isBase && (
          <button style={styles.btn} onClick={onSetBase} title="Set as base panel">
            Set Base
          </button>
        )}
        {canRemove && (
          <button style={{ ...styles.btn, ...styles.btnRemove }} onClick={onRemove} title="Remove panel">
            ×
          </button>
        )}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '6px 10px',
    background: '#252526',
    borderBottom: '1px solid #3c3c3c',
    minHeight: '36px',
    flexShrink: 0
  },
  left: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    overflow: 'hidden'
  },
  label: {
    fontSize: '12px',
    color: '#cccccc',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    maxWidth: '200px'
  },
  badge: {
    fontSize: '10px',
    padding: '2px 6px',
    borderRadius: '3px',
    background: '#3c3c3c',
    color: '#9cdcfe',
    fontFamily: 'monospace',
    whiteSpace: 'nowrap',
    flexShrink: 0
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    flexShrink: 0
  },
  btn: {
    fontSize: '11px',
    padding: '2px 8px',
    background: '#3c3c3c',
    color: '#cccccc',
    border: '1px solid #555',
    borderRadius: '3px',
    cursor: 'pointer'
  },
  btnRemove: {
    fontSize: '16px',
    padding: '0 7px',
    lineHeight: '20px',
    color: '#f48771'
  }
}
