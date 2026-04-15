import React, { useCallback, useLayoutEffect, useRef } from 'react'
import { TableDiff } from '../utils/computeTableDiff'

interface TableGridProps {
  rows: string[][]
  readOnly: boolean
  /** Required when readOnly: drives the cell highlighting. */
  diff?: TableDiff
  /** Required when editable: called on cell blur with the new grid. */
  onChange?: (rows: string[][]) => void
}

const STARTER_ROWS = 3
const STARTER_COLS = 3

export function TableGrid({ rows, readOnly, diff, onChange }: TableGridProps) {
  if (readOnly) {
    return <ReadOnlyTable diff={diff} fallbackRows={rows} />
  }
  return <EditableTable rows={rows} onChange={onChange} />
}

// ---------- Read-only (diff) ----------

function ReadOnlyTable({ diff, fallbackRows }: { diff?: TableDiff; fallbackRows: string[][] }) {
  // If no diff was supplied (e.g. base panel before first compute), render
  // the raw rows with no highlighting.
  if (!diff) {
    const cols = fallbackRows.reduce((m, r) => Math.max(m, r.length), 0)
    return (
      <div className="table-grid-scroll">
        <table className="table-grid">
          <tbody>
            {fallbackRows.map((row, r) => (
              <tr key={r}>
                <td className="table-grid-row-num">{r + 1}</td>
                {Array.from({ length: cols }).map((_, c) => (
                  <td key={c} className="table-grid-cell">
                    {row[c] ?? ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className="table-grid-scroll">
      <table className="table-grid">
        <tbody>
          {diff.rows.map((row, r) => (
            <tr key={r} className={`row-${row.type}`}>
              <td className="table-grid-row-num">{r + 1}</td>
              {row.cells.map((cell, c) => (
                <td
                  key={c}
                  className={`table-grid-cell cell-${cell.type}`}
                  title={
                    cell.type === 'modified'
                      ? `was: ${cell.baseValue ?? ''}`
                      : cell.type === 'removed'
                        ? `was: ${cell.baseValue ?? ''}`
                        : undefined
                  }
                >
                  {cell.value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------- Editable ----------

function EditableTable({
  rows,
  onChange,
}: {
  rows: string[][]
  onChange?: (rows: string[][]) => void
}) {
  // Display rows: when prop is empty, show a starter grid; otherwise mirror
  // props.rows. The DOM (contentEditable) is the source of truth between
  // mounts, so we only re-render when props.rows changes externally.
  const isEmpty = rows.length === 0
  const displayRows = isEmpty
    ? Array.from({ length: STARTER_ROWS }, () => Array(STARTER_COLS).fill(''))
    : rows
  const colCount = displayRows.reduce((m, r) => Math.max(m, r.length), 0) || STARTER_COLS

  const cellRefs = useRef<Array<Array<HTMLTableCellElement | null>>>([])
  const tableRef = useRef<HTMLTableElement | null>(null)

  // We track our last emitted serialization so that prop updates we caused
  // ourselves don't trigger a DOM reset (which would lose cursor position).
  const lastEmittedRef = useRef<string>(serialize(displayRows))

  // Scrape bounded by the current displayRows × colCount, so stale refs
  // from a previous (larger) render are ignored.
  const scrapeRows = useCallback((): string[][] => {
    const result: string[][] = []
    for (let r = 0; r < displayRows.length; r++) {
      const row: string[] = []
      for (let c = 0; c < colCount; c++) {
        const td = cellRefs.current[r]?.[c]
        row.push(td?.textContent ?? '')
      }
      result.push(row)
    }
    return result
  }, [displayRows.length, colCount])

  const commit = useCallback(() => {
    const next = scrapeRows()
    const nextSerialized = serialize(next)
    if (nextSerialized === lastEmittedRef.current) return
    lastEmittedRef.current = nextSerialized
    // If user blanked the entire grid we emit [] so the underlying text is
    // also empty (and the next mount will start fresh with the starter grid).
    const allBlank = next.every((row) => row.every((c) => c === ''))
    onChange?.(allBlank ? [] : next)
  }, [scrapeRows, onChange])

  // Sync external prop updates into the DOM (e.g. merge button). Skip when
  // the incoming rows match what we last emitted — that's our own update
  // bouncing back through props.
  useLayoutEffect(() => {
    const incoming = serialize(displayRows)
    if (incoming === lastEmittedRef.current) return
    lastEmittedRef.current = incoming
    cellRefs.current.forEach((rowRefs, r) => {
      rowRefs.forEach((td, c) => {
        if (!td) return
        const value = displayRows[r]?.[c] ?? ''
        if (td.textContent !== value) td.textContent = value
      })
    })
  }, [displayRows])

  const onAddRow = useCallback(() => {
    const current = scrapeRows()
    const next = [...current, Array(colCount).fill('')]
    lastEmittedRef.current = serialize(next)
    onChange?.(next)
  }, [scrapeRows, colCount, onChange])

  const onAddColumn = useCallback(() => {
    const current = scrapeRows()
    const next = current.map((r) => [...r, ''])
    lastEmittedRef.current = serialize(next)
    onChange?.(next)
  }, [scrapeRows, onChange])

  const rowCount = displayRows.length
  const onCellKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTableCellElement>, r: number, c: number) => {
      const move = (dr: number, dc: number) => {
        const targetR = r + dr
        const targetC = c + dc
        const target = cellRefs.current[targetR]?.[targetC]
        if (target) {
          e.preventDefault()
          target.focus()
          placeCursorAtEnd(target)
        }
      }
      if (e.key === 'Tab') {
        e.preventDefault()
        if (e.shiftKey) {
          if (c > 0) move(0, -1)
          else if (r > 0) {
            const prevRow = cellRefs.current[r - 1]
            const last = prevRow?.[colCount - 1]
            if (last) {
              last.focus()
              placeCursorAtEnd(last)
            }
          }
        } else {
          if (c < colCount - 1) move(0, 1)
          else if (r < rowCount - 1) {
            const nextRow = cellRefs.current[r + 1]
            const first = nextRow?.[0]
            if (first) {
              first.focus()
              placeCursorAtEnd(first)
            }
          }
        }
        return
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        move(1, 0)
        return
      }
      if (e.key === 'ArrowDown' && (e.metaKey || e.ctrlKey || isCaretAtEnd(e.currentTarget))) {
        move(1, 0)
        return
      }
      if (e.key === 'ArrowUp' && (e.metaKey || e.ctrlKey || isCaretAtStart(e.currentTarget))) {
        move(-1, 0)
        return
      }
    },
    [colCount, rowCount]
  )

  return (
    <div className="table-grid-scroll">
      <table ref={tableRef} className="table-grid">
        <tbody>
          {displayRows.map((row, r) => (
            <tr key={r}>
              <td className="table-grid-row-num">{r + 1}</td>
              {Array.from({ length: colCount }).map((_, c) => (
                <td
                  key={c}
                  ref={(el) => {
                    if (!cellRefs.current[r]) cellRefs.current[r] = []
                    cellRefs.current[r][c] = el
                  }}
                  className="table-grid-cell editable"
                  contentEditable
                  suppressContentEditableWarning
                  spellCheck={false}
                  onBlur={commit}
                  onKeyDown={(e) => onCellKeyDown(e, r, c)}
                >
                  {row[c] ?? ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="table-grid-actions">
        <button className="table-grid-btn" onClick={onAddRow} title="Add a row">
          + Row
        </button>
        <button className="table-grid-btn" onClick={onAddColumn} title="Add a column">
          + Column
        </button>
      </div>
    </div>
  )
}

function serialize(rows: string[][]): string {
  return rows.map((r) => r.join('\u0001')).join('\u0002')
}

function placeCursorAtEnd(el: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
}

function isCaretAtEnd(el: HTMLElement): boolean {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return true
  const range = sel.getRangeAt(0)
  if (!range.collapsed) return false
  const text = el.textContent ?? ''
  return range.endOffset >= text.length
}

function isCaretAtStart(el: HTMLElement): boolean {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return true
  const range = sel.getRangeAt(0)
  if (!range.collapsed) return false
  return range.startOffset === 0
}
