export function validateTableInteractions(attr) {
  if (attr.type !== 'wTable' || attr['!version'] !== 3) return []
  const errors = [], groups = new Set((attr.interactions ?? []).map(i => i.subKey).filter(v => typeof v === 'string' && v.trim()))
  const matrix = attr.table
  if (!Array.isArray(matrix)) return ['Table cell matrix is unavailable']
  const rows = attr.heightList?.length
  const cols = attr.widthList?.length
  if (matrix.length !== rows || matrix.some(row => !Array.isArray(row) || row.length !== cols)) return ['Table cell matrix does not match row/column dimensions']
  const covered = new Set(), occupied = new Set()
  for (const [coordinate, span] of Object.entries(attr.tableData?.mergeCells ?? {})) {
    const match = /^(\d+)-(\d+)$/.exec(coordinate)
    if (!match || !Array.isArray(span) || span.length !== 2 || !span.every(n => Number.isSafeInteger(n) && n > 0)) { errors.push(`Invalid table merge: ${coordinate}`); continue }
    const x = Number(match[1]), y = Number(match[2]), [w, h] = span
    if (x + w > cols || y + h > rows) { errors.push(`Table merge exceeds bounds: ${coordinate}`); continue }
    for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) {
      const at = `${c}-${r}`
      if (occupied.has(at)) errors.push(`Overlapping table merge: ${at}`)
      occupied.add(at)
      if (r !== y || c !== x) covered.add(at)
    }
  }
  for (const [r, row] of matrix.entries()) for (const [c, value] of row.entries()) {
    const cell = typeof value === 'string' && Object.hasOwn(attr.cells ?? {}, value) ? attr.cells[value] : undefined
    if (!cell) { errors.push(`Missing table cell at row ${r}, column ${c}: ${value}`); continue }
    const link = cell.link, at = `cell[${r}][${c}]`
    if (typeof link !== 'string') { errors.push(`${at}: link must be a string`); continue }
    if (!link) continue
    if (covered.has(`${c}-${r}`)) errors.push(`${at}: covered merged cell must not carry an action link`)
    const seen = new Set()
    for (const token of link.split(',')) {
      if (!token.trim() || token !== token.trim()) errors.push(`${at}: empty or padded link group`)
      else if (seen.has(token)) errors.push(`${at}: duplicate link group ${token}`)
      else if (!groups.has(token)) errors.push(`${at}: link group ${token} has no matching table interaction subKey`)
      seen.add(token)
    }
  }
  return errors
}
