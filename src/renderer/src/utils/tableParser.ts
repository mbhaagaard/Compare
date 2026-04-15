export type Delimiter = '\t' | ',' | ';'

/**
 * Parse delimited text into a rectangular grid of cells.
 *
 * - For tab-separated input, splits naively on '\n' then on '\t' (tabs inside
 *   spreadsheet cells become literal newlines, which Excel actually quotes —
 *   but plain TSV from a copy doesn't include quoting, so we stay literal).
 * - For comma/semicolon, supports RFC 4180 minimal quoting: fields wrapped in
 *   double quotes may contain the delimiter, newlines, and "" (escaped quote).
 *
 * Output is padded to the widest row so consumers can render a rectangular
 * grid without bounds-checking.
 */
export function parseTable(text: string, delimiter: Delimiter): string[][] {
  if (text === '') return []

  const rows: string[][] =
    delimiter === '\t' ? parseTabSeparated(text) : parseQuoted(text, delimiter)

  // Pad short rows to the widest width so the grid is rectangular.
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0)
  for (const row of rows) {
    while (row.length < width) row.push('')
  }
  return rows
}

function parseTabSeparated(text: string): string[][] {
  // Normalize CRLF/CR to LF, then split.
  const normalized = text.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  // Drop a single trailing empty line (the typical "ends with \n" case)
  // but preserve intentional blank trailing rows.
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines.map((line) => line.split('\t'))
}

function parseQuoted(text: string, delimiter: Delimiter): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let i = 0

  while (i < text.length) {
    const ch = text[i]

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          // Escaped quote inside quoted field.
          cell += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      cell += ch
      i++
      continue
    }

    if (ch === '"' && cell === '') {
      inQuotes = true
      i++
      continue
    }
    if (ch === delimiter) {
      row.push(cell)
      cell = ''
      i++
      continue
    }
    if (ch === '\r') {
      // Treat \r\n as one newline.
      i++
      continue
    }
    if (ch === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      i++
      continue
    }
    cell += ch
    i++
  }

  // Flush the final cell/row.
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }

  return rows
}

/**
 * Serialize a grid of cells back to delimited text.
 *
 * - TSV output is literal (no quoting). If a cell contains a tab or newline
 *   it will silently corrupt the round-trip — we accept this for v1 since
 *   spreadsheet copies that contain such cells are rare.
 * - CSV/SCSV output quotes any cell containing the delimiter, a quote, or
 *   a newline. Embedded quotes are escaped as "".
 */
export function serializeTable(rows: string[][], delimiter: Delimiter): string {
  if (rows.length === 0) return ''
  const formatCell = delimiter === '\t' ? formatCellLiteral : (c: string) => formatCellQuoted(c, delimiter)
  return rows.map((row) => row.map(formatCell).join(delimiter)).join('\n')
}

function formatCellLiteral(cell: string): string {
  return cell
}

function formatCellQuoted(cell: string, delimiter: Delimiter): string {
  if (cell.includes(delimiter) || cell.includes('"') || cell.includes('\n') || cell.includes('\r')) {
    return `"${cell.replace(/"/g, '""')}"`
  }
  return cell
}

/**
 * Guess the delimiter for a chunk of text.
 *
 * Strategy: for each candidate, count occurrences on each of the first ~5
 * non-empty lines. Pick the delimiter whose per-line count is highest AND most
 * consistent (low variance). Defaults to '\t' on a tie or if no signal.
 */
export function inferDelimiter(text: string): Delimiter {
  const candidates: Delimiter[] = ['\t', ',', ';']
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0).slice(0, 5)
  if (lines.length === 0) return '\t'

  let best: Delimiter = '\t'
  let bestScore = -1

  for (const d of candidates) {
    const counts = lines.map((l) => occurrences(l, d))
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length
    if (avg < 1) continue
    // Lower variance + higher average = better. Use avg / (1 + variance).
    const variance =
      counts.reduce((s, c) => s + (c - avg) * (c - avg), 0) / counts.length
    const score = avg / (1 + variance)
    if (score > bestScore) {
      bestScore = score
      best = d
    }
  }

  return best
}

function occurrences(s: string, ch: string): number {
  let n = 0
  for (let i = 0; i < s.length; i++) if (s[i] === ch) n++
  return n
}
