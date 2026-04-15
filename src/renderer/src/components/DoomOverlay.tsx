import React from 'react'

export function DoomOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div style={styles.backdrop}>
      <div style={styles.topBar}>
        <span style={styles.title}>👾 IDDQD — GOD MODE</span>
        <button style={styles.closeBtn} onMouseDown={(e) => { e.preventDefault(); onClose() }}>✕ Close</button>
      </div>
      <iframe
        src="https://js-dos.com/DOOM/"
        style={styles.frame}
        allow="autoplay"
        title="Doom"
      />
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 9999,
    background: '#000',
    display: 'flex',
    flexDirection: 'column',
  },
  topBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '6px 12px',
    background: '#1a1a1a',
    borderBottom: '1px solid #3c3c3c',
    flexShrink: 0,
  },
  title: {
    fontSize: '13px',
    color: '#e5c07b',
    fontFamily: 'monospace',
    fontWeight: 600,
  },
  closeBtn: {
    fontSize: '12px',
    padding: '3px 10px',
    background: '#3c3c3c',
    color: '#cccccc',
    border: '1px solid #555',
    borderRadius: '3px',
    cursor: 'pointer',
  },
  frame: {
    flex: 1,
    border: 'none',
    width: '100%',
  },
}
