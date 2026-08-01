// ─────────────────────────────────────────────────────────────────────────────
// employeeRules.js — EMPLOYEE DAILY DISCIPLINE RULES  [NEW]
//
// Do naye rule ek hi jagah, taaki kabhi time badalna ho to sirf yahi file
// change karni pade:
//
//   1) DAILY WORK UPDATE — employee ko din me 2 baar apna kaam ka update dena
//      hai: dopahar 12:40 PM tak aur shaam 6:40 PM tak. Late diya to "Late"
//      mark hota hai. Admin ise review karta hai (Approve / Rework).
//
//   2) ATTENDANCE LATE RULE — 10:10 AM ke baad attendance di to us din ki
//      attendance apne aap "Half Day" ho jaati hai.
//
// Kahan use hota hai:
//   • src/components/staff/DailyUpdateView.jsx   (naya "Daily Update" tab)
//   • src/components/staff/AttendanceView.jsx    (half-day rule)
// ─────────────────────────────────────────────────────────────────────────────

/* ── 1) Daily work update slots ───────────────────────────────────────────── */
export const UPDATE_SLOTS = [
  {
    id: 'afternoon',
    label: 'Afternoon Update',
    due: '12:40',                 // 12:40 PM tak dena hai
    hint: 'Subah se ab tak jo kaam hua',
  },
  {
    id: 'evening',
    label: 'Evening Update',
    due: '18:40',                 // 6:40 PM tak dena hai
    hint: 'Poore din ka final kaam summary',
  },
]

export const slotById = (id) => UPDATE_SLOTS.find((s) => s.id === id) || null
export const slotLabel = (id) => slotById(id)?.label || id

/* ── 2) Attendance late cut-off ───────────────────────────────────────────── */
// Is time ke BAAD attendance di to Half Day. Badalna ho to sirf yahi line.
export const ATTENDANCE_CUTOFF = '10:10'

/* ── time helpers ─────────────────────────────────────────────────────────── */

// Aaj ki date YYYY-MM-DD me (local timezone, UTC shift ke bina)
export const todayISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Abhi ka time "HH:MM" (24-hour)
export const nowHM = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// "HH:MM" → minutes since midnight. Galat value pe null.
export const hmToMin = (hm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm || '').trim())
  if (!m) return null
  const h = Number(m[1]); const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

// "18:40" → "6:40 PM"  (screen pe dikhane ke liye)
export const timeLabel = (hm) => {
  const t = hmToMin(hm)
  if (t === null) return '—'
  const h24 = Math.floor(t / 60); const min = t % 60
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${String(min).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`
}

// Server ke ISO timestamp se local "HH:MM"
export const hmFromISO = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/* ── attendance rule ──────────────────────────────────────────────────────── */

// 10:10 ke baad hai? (cutoff se strictly aage)
export const isLateCheckIn = (hm, cutoff = ATTENDANCE_CUTOFF) => {
  const t = hmToMin(hm); const c = hmToMin(cutoff)
  return t !== null && c !== null && t > c
}

/**
 * Attendance save karne se pehle rule apply karo.
 *   values  — form ke values (emp, date, inTime, outTime, status…)
 *   markedAt— employee ne kab mark kiya, "HH:MM" (default: abhi)
 *
 * Employee ke case me inTime hum khud stamp karte hain (form me field nahi
 * dikhti) — isliye wo 9 baje ka time likh kar rule se bach nahi sakta.
 */
export function applyAttendanceRule(values, markedAt = nowHM()) {
  const inTime = values.inTime || markedAt
  const late = isLateCheckIn(inTime)
  // Absent / Leave ko chhedna nahi hai — wo alag baat hai. Sirf aane wale
  // (Present / Half Day) par rule lagta hai.
  const skip = values.status === 'Absent' || values.status === 'Leave'
  return {
    ...values,
    inTime,
    lateIn: late && !skip,
    autoHalfDay: late && !skip,        // audit: status system ne badla tha
    status: late && !skip ? 'Half Day' : (values.status || 'Present'),
  }
}

/* ── daily update rule ───────────────────────────────────────────────────── */

/**
 * Update late tha ya nahi — SERVER ke `createdAt` se nikalta hai, client ke
 * bheje time se nahi. Isliye employee apna system clock badal kar "on time"
 * nahi dikha sakta.
 */
export function isUpdateLate(row) {
  const slot = slotById(row?.slot)
  if (!slot) return false
  const stamp = hmFromISO(row?.createdAt) || row?.submittedTime
  const t = hmToMin(stamp); const due = hmToMin(slot.due)
  if (t === null || due === null) return !!row?.late    // fallback: saved snapshot
  return t > due
}

// Slot ka abhi kya haal hai — employee ke card pe dikhane ke liye.
//   'submitted' | 'late-submitted' | 'open' (abhi time hai) | 'overdue' (time nikal gaya)
export function slotState(slot, row, now = nowHM()) {
  if (row) return isUpdateLate(row) ? 'late-submitted' : 'submitted'
  const t = hmToMin(now); const due = hmToMin(slot.due)
  return t !== null && due !== null && t > due ? 'overdue' : 'open'
}
