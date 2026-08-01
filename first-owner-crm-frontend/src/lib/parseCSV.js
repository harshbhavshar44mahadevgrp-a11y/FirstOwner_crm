/* Minimal CSV parser — handles quoted fields, escaped quotes ("") and CRLF.
   Returns a 2D array of trimmed string cells (blank rows dropped). */
export function parseCSV(text) {
  const rows = []
  let cur = []
  let field = ''
  let inQ = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ }
        else inQ = false
      } else field += ch
    } else if (ch === '"') {
      inQ = true
    } else if (ch === ',') {
      cur.push(field); field = ''
    } else if (ch === '\n') {
      cur.push(field); rows.push(cur); cur = []; field = ''
    } else if (ch !== '\r') {
      field += ch
    }
  }
  if (field.length || cur.length) { cur.push(field); rows.push(cur) }

  return rows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => c !== ''))
}
