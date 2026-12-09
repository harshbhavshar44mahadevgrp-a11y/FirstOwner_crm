/* Download an array of rows as a real .csv file.
   columns: [{ key, label, value?(row) }]  — value() overrides row[key] */
export function exportCSV(filename, rows, columns, { allowEmpty = false } = {}) {
  if (!rows || (rows.length === 0 && !(allowEmpty && columns))) return false

  const cols =
    columns ||
    Object.keys(rows[0]).map((k) => ({ key: k, label: k }))

  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }

  const header = cols.map((c) => esc(c.label)).join(',')
  const body = rows
    .map((r) =>
      cols
        .map((c) => esc(typeof c.value === 'function' ? c.value(r) : r[c.key]))
        .join(',')
    )
    .join('\n')

  const csv = '﻿' + header + '\n' + body
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  return true
}

/* Open a prefilled WhatsApp chat / share sheet */
export function openWhatsApp(mobile, message = '') {
  const digits = (mobile || '').replace(/\D/g, '')
  const phone = digits ? (digits.length === 10 ? `91${digits}` : digits) : ''
  const base = phone ? `https://wa.me/${phone}` : 'https://wa.me/'
  const url = message ? `${base}?text=${encodeURIComponent(message)}` : base
  window.open(url, '_blank', 'noopener')
}
