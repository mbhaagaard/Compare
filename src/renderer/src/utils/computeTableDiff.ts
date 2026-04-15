import { diffArrays } from 'diff'
import { parseTable, Delimiter } from './tableParser'

export type CellChangeType = 'unchanged' | 'added' | 'removed' | 'modified'
export type RowChangeType = 'unchanged' | 'added' | 'removed' | 'modified'

export interface CellDiff {
  value: string
  type: CellChangeType
  baseValue?: string
}

export interface RowDiff {
  type: RowChangeType
  cells: CellDiff[]
  /** Index in the OTHER (panel being viewed) rows array, if present. */
  otherRowIndex?: number
  /** Index in the BASE rows array, if this row maps back to a base row. */
  baseRowIndex?: number
}

export interface TableDiff {
  rows: RowDiff[]
  columnCount: number
}

const ROW_SENTINEL = '\u0001'

function joinRow(row: string[]): string {
  return row.join(ROW_SENTINEL)
}

/**
 * Build a TableDiff describing the OTHER panel relative to the base.
 *
 * The output rows correspond to what should be displayed for the "other"
 * panel: rows present in `other` are shown in their original order. Rows that
 * were removed from base do not appear (the base panel renders those itself).
 * Rows are paired across deleted/added chunks for cell-level comparison when
 * possible.
 */
export function computeTableDiff(baseRows: string[][], otherRows: string[][]): TableDiff {
  const baseJoined = baseRows.map(joinRow)
  const otherJoined = otherRows.map(joinRow)
  const changes = diffArrays(baseJoined, otherJoined)

  const rowDiffs: RowDiff[] = []
  let baseIdx = 0
  let otherIdx = 0
  let columnCount = 0

  for (let i = 0; i < changes.length; i++) {
    const change = changes[i]

    if (!change.added && !change.removed) {
      // Unchanged span. Emit one RowDiff per row, marked unchanged.
      for (let k = 0; k < change.value.length; k++) {
        const row = otherRows[otherIdx]
        rowDiffs.push({
          type: 'unchanged',
          cells: row.map((value) => ({ value, type: 'unchanged' })),
          baseRowIndex: baseIdx,
          otherRowIndex: otherIdx,
        })
        columnCount = Math.max(columnCount, row.length)
        baseIdx++
        otherIdx++
      }
      continue
    }

    if (change.removed) {
      // Pure removal, OR removal that pairs with the next added chunk
      // (treated as 'modified' rows with cell-level comparison).
      const next = changes[i + 1]
      if (next && next.added) {
        const pairCount = Math.min(change.value.length, next.value.length)
        for (let k = 0; k < pairCount; k++) {
          const baseRow = baseRows[baseIdx + k]
          const otherRow = otherRows[otherIdx + k]
          rowDiffs.push(buildModifiedRow(baseRow, otherRow, baseIdx + k, otherIdx + k))
          columnCount = Math.max(columnCount, baseRow.length, otherRow.length)
        }
        // Excess removed rows are dropped (they don't appear in "other").
        // Excess added rows become standalone added rows.
        baseIdx += change.value.length
        otherIdx += pairCount

        if (next.value.length > pairCount) {
          for (let k = pairCount; k < next.value.length; k++) {
            const otherRow = otherRows[otherIdx]
            rowDiffs.push({
              type: 'added',
              cells: otherRow.map((value) => ({ value, type: 'added' })),
              otherRowIndex: otherIdx,
            })
            columnCount = Math.max(columnCount, otherRow.length)
            otherIdx++
          }
        }
        i++ // consume the paired added chunk
        continue
      }
      // Pure removal — skip in the "other" rendering, advance base pointer.
      baseIdx += change.value.length
      continue
    }

    if (change.added) {
      for (let k = 0; k < change.value.length; k++) {
        const otherRow = otherRows[otherIdx]
        rowDiffs.push({
          type: 'added',
          cells: otherRow.map((value) => ({ value, type: 'added' })),
          otherRowIndex: otherIdx,
        })
        columnCount = Math.max(columnCount, otherRow.length)
        otherIdx++
      }
      continue
    }
  }

  // Pad each row's cells out to columnCount so the renderer is rectangular.
  for (const r of rowDiffs) {
    while (r.cells.length < columnCount) {
      r.cells.push({ value: '', type: 'unchanged' })
    }
  }

  return { rows: rowDiffs, columnCount }
}

function buildModifiedRow(
  baseRow: string[],
  otherRow: string[],
  baseIdx: number,
  otherIdx: number
): RowDiff {
  const maxLen = Math.max(baseRow.length, otherRow.length)
  const cells: CellDiff[] = []
  let anyDifferent = false
  for (let i = 0; i < maxLen; i++) {
    const baseVal = baseRow[i]
    const otherVal = otherRow[i]
    if (baseVal === undefined) {
      cells.push({ value: otherVal, type: 'added' })
      anyDifferent = true
    } else if (otherVal === undefined) {
      cells.push({ value: '', type: 'removed', baseValue: baseVal })
      anyDifferent = true
    } else if (baseVal !== otherVal) {
      cells.push({ value: otherVal, type: 'modified', baseValue: baseVal })
      anyDifferent = true
    } else {
      cells.push({ value: otherVal, type: 'unchanged' })
    }
  }
  return {
    type: anyDifferent ? 'modified' : 'unchanged',
    cells,
    baseRowIndex: baseIdx,
    otherRowIndex: otherIdx,
  }
}

/**
 * Produce a TableDiff for the base panel itself — every row unchanged. Lets
 * the renderer use a single code path for both base and non-base panels.
 */
export function buildBaseTableDiff(baseRows: string[][]): TableDiff {
  const columnCount = baseRows.reduce((m, r) => Math.max(m, r.length), 0)
  return {
    rows: baseRows.map((row, i) => {
      const cells = row.map((value) => ({ value, type: 'unchanged' as const }))
      while (cells.length < columnCount) cells.push({ value: '', type: 'unchanged' })
      return { type: 'unchanged' as const, cells, baseRowIndex: i, otherRowIndex: i }
    }),
    columnCount,
  }
}

export interface TablePanelInput {
  id: string
  text: string
  delimiter: Delimiter
}

/**
 * Compute a TableDiff per panel id. The base panel maps to a no-change diff
 * (so the renderer can use one path); non-base panels map to the diff vs base.
 *
 * Each panel parses its own text with its own delimiter. In practice all
 * panels in a session share the same delimiter, but this keeps the function
 * permissive in case the user mixes formats.
 */
export function computeAllTableDiffs(
  panels: TablePanelInput[],
  basePanelId: string
): Map<string, TableDiff> {
  const result = new Map<string, TableDiff>()
  const base = panels.find((p) => p.id === basePanelId)
  if (!base) return result
  const baseRows = parseTable(base.text, base.delimiter)

  for (const panel of panels) {
    if (panel.id === basePanelId) {
      result.set(panel.id, buildBaseTableDiff(baseRows))
      continue
    }
    const otherRows = parseTable(panel.text, panel.delimiter)
    result.set(panel.id, computeTableDiff(baseRows, otherRows))
  }
  return result
}
