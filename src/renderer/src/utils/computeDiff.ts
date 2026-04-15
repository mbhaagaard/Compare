import { diffLines } from 'diff'

export type LineChangeType = 'added' | 'removed' | 'unchanged'

export interface Hunk {
  index: number
  baseStart: number
  baseLineCount: number
  otherStart: number
  otherLineCount: number
  baseContent: string
  otherContent: string
}

export function computeHunks(baseText: string, otherText: string): Hunk[] {
  const changes = diffLines(baseText, otherText)
  const hunks: Hunk[] = []
  let baseLine = 1
  let otherLine = 1
  let i = 0

  while (i < changes.length) {
    const change = changes[i]

    if (!change.added && !change.removed) {
      const lineCount = (change.value.match(/\n/g) || []).length || 1
      baseLine += lineCount
      otherLine += lineCount
      i++
      continue
    }

    const baseStart = baseLine
    const otherStart = otherLine
    let baseContent = ''
    let otherContent = ''
    let baseLineCount = 0
    let otherLineCount = 0

    while (i < changes.length && (changes[i].removed || changes[i].added)) {
      const c = changes[i]
      const lineCount = (c.value.match(/\n/g) || []).length || 1
      if (c.removed) {
        baseContent += c.value
        baseLineCount += lineCount
        baseLine += lineCount
      } else {
        otherContent += c.value
        otherLineCount += lineCount
        otherLine += lineCount
      }
      i++
    }

    hunks.push({ index: hunks.length, baseStart, baseLineCount, otherStart, otherLineCount, baseContent, otherContent })
  }

  return hunks
}

export function applyHunkToBase(baseText: string, hunk: Hunk): string {
  const lines = baseText.split('\n')
  const newLines = hunk.otherContent ? hunk.otherContent.split('\n') : []
  if (newLines.length > 0 && newLines[newLines.length - 1] === '') newLines.pop()
  lines.splice(hunk.baseStart - 1, hunk.baseLineCount, ...newLines)
  return lines.join('\n')
}

export function applyHunkToOther(otherText: string, hunk: Hunk): string {
  const lines = otherText.split('\n')
  const newLines = hunk.baseContent ? hunk.baseContent.split('\n') : []
  if (newLines.length > 0 && newLines[newLines.length - 1] === '') newLines.pop()
  lines.splice(hunk.otherStart - 1, hunk.otherLineCount, ...newLines)
  return lines.join('\n')
}

export interface LineChange {
  lineNumber: number
  type: LineChangeType
}

export interface PanelDiff {
  panelId: string
  changes: LineChange[]
}

export function computePanelDiff(baseText: string, otherText: string, otherPanelId: string): PanelDiff {
  const changes = diffLines(baseText, otherText)
  const lineChanges: LineChange[] = []
  let lineNumber = 1

  for (const change of changes) {
    const lineCount = (change.value.match(/\n/g) || []).length || 1

    if (change.added) {
      for (let i = 0; i < lineCount; i++) {
        lineChanges.push({ lineNumber: lineNumber + i, type: 'added' })
      }
      lineNumber += lineCount
    } else if (change.removed) {
      for (let i = 0; i < lineCount; i++) {
        lineChanges.push({ lineNumber: lineNumber + i, type: 'removed' })
      }
      // removed lines don't advance "other" panel line counter
    } else {
      lineNumber += lineCount
    }
  }

  return { panelId: otherPanelId, changes: lineChanges }
}

export function computeAllDiffs(
  panels: Array<{ id: string; text: string }>,
  basePanelId: string
): Map<string, LineChange[]> {
  const basePanel = panels.find((p) => p.id === basePanelId)
  if (!basePanel) return new Map()

  const result = new Map<string, LineChange[]>()

  for (const panel of panels) {
    if (panel.id === basePanelId) {
      result.set(panel.id, [])
      continue
    }
    const diff = computePanelDiff(basePanel.text, panel.text, panel.id)
    result.set(panel.id, diff.changes)
  }

  return result
}

export function computeUnifiedDiff(panels: Array<{ id: string; text: string; label: string }>, basePanelId: string): string {
  const base = panels.find((p) => p.id === basePanelId)
  if (!base) return ''

  const others = panels.filter((p) => p.id !== basePanelId)
  if (others.length === 0) return base.text

  // For unified diff, show first non-base vs base
  const other = others[0]
  const changes = diffLines(base.text, other.text)

  const lines: string[] = [`--- ${base.label}`, `+++ ${other.label}`, '']

  for (const change of changes) {
    const rawLines = change.value.split('\n')
    // Remove trailing empty string from split
    if (rawLines[rawLines.length - 1] === '') rawLines.pop()

    for (const line of rawLines) {
      if (change.added) {
        lines.push(`+ ${line}`)
      } else if (change.removed) {
        lines.push(`- ${line}`)
      } else {
        lines.push(`  ${line}`)
      }
    }
  }

  return lines.join('\n')
}
