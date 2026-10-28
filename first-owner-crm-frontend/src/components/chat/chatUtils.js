/* Internal Chat ke chhote shared helpers — contacts list aur thread dono use karte hain */

const GRADS = [
  'from-indigo-500 to-violet-500', 'from-cyan-500 to-sky-500', 'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500', 'from-fuchsia-500 to-purple-500', 'from-rose-500 to-pink-500',
]

export const sameId = (a, b) => String(a ?? '') === String(b ?? '')

export const initials = (name) =>
  String(name || 'U').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'U'

/* Naam se hamesha wahi avatar colour aaye, isliye char-code se pick karte hain */
export const gradFor = (name = '?') => {
  const s = String(name || '?')
  let n = 0
  for (let i = 0; i < s.length; i++) n += s.charCodeAt(i)
  return GRADS[n % GRADS.length]
}

export const roleLabel = (u = {}) => String(u.role || 'CRM User').replace(/-/g, ' ')

const toDate = (v) => {
  const d = new Date(v || 0)
  return Number.isNaN(d.getTime()) ? new Date(0) : d
}

export const stamp = (v) => toDate(v).getTime()

/* 14:05 — bubble aur contact row dono me yahi time dikhta hai */
export const timeLabel = (v) => {
  const d = toDate(v)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/* Contact list ka short time: aaj ho to ghadi, warna date */
export const shortWhen = (v) => {
  if (!v) return ''
  const d = toDate(v)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return timeLabel(v)
  const yest = new Date(today)
  yest.setDate(today.getDate() - 1)
  if (d.toDateString() === yest.toDateString()) return 'Kal'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

/* Thread ke beech aane wale date separator ka label */
export const dayLabel = (v) => {
  const d = toDate(v)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Today'
  const yest = new Date(today)
  yest.setDate(today.getDate() - 1)
  if (d.toDateString() === yest.toDateString()) return 'Kal'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const dayKey = (v) => toDate(v).toDateString()
