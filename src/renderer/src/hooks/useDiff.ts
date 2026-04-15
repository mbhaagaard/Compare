import { useMemo } from 'react'
import { computeAllDiffs, LineChange } from '../utils/computeDiff'
import { computeAllTableDiffs, TableDiff } from '../utils/computeTableDiff'
import { Delimiter } from '../types'

export interface Panel {
  id: string
  text: string
  fileName?: string
  encoding: string
  language: string
  /** Present when the panel is being viewed as a table. */
  delimiter?: Delimiter
}

export function useDiff(panels: Panel[], basePanelId: string): Map<string, LineChange[]> {
  return useMemo(() => {
    if (panels.length < 2) return new Map()
    return computeAllDiffs(
      panels.map((p) => ({ id: p.id, text: p.text })),
      basePanelId
    )
  }, [panels, basePanelId])
}

export function useTableDiff(panels: Panel[], basePanelId: string): Map<string, TableDiff> {
  return useMemo(() => {
    if (panels.length < 2) return new Map()
    return computeAllTableDiffs(
      panels.map((p) => ({ id: p.id, text: p.text, delimiter: p.delimiter ?? '\t' })),
      basePanelId
    )
  }, [panels, basePanelId])
}
