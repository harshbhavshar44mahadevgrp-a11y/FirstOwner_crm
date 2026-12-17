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
//      attendance apne aap "Half Day" ho jaati hai aur aadhe din ki salary cut.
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
    hint: 'Work done since morning',
  },
  {
    id: 'evening',
    label: 'Evening Update',
    due: '18:40',                 // 6:40 PM tak dena hai
    hint: 'Final summary of the full day',
  },
]

export const slotById = (id) => UPDATE_SLOTS.find((s) => s.id === id) || null
export const slotLabel = (id) => slotById(id)?.label || id

/* ── 2) Attendance late cut-off & salary deduction thresholds ───────────── */
export const ATTENDANCE_CUTOFF = '10:10'         // 10:10 AM ke baad → direct Half Day

export function evaluateCheckInRule(inTimeHM = nowHM(), baseSalary = 0) {
  const t = hmToMin(inTimeHM)
  const cutoff = hmToMin(ATTENDANCE_CUTOFF)

  if (t === null || t <= cutoff) {
    return {
      status: 'Present',
      lateIn: false,
      salaryCut: 0,
      reason: '',
      message: `Check-In successful at ${timeLabel(inTimeHM)}`
    }
  }

  // 10:10 AM ke baad → Half Day. Cut = aadhe din ki salary: (baseSalary / 30) / 2
  const halfDayCut = Math.round(((Number(baseSalary) || 0) / 30) / 2)
  return {
    status: 'Half Day',
    lateIn: true,
    autoHalfDay: true,
    salaryCut: halfDayCut,
    reason: 'For Late Attendance',
    message: `Late Check-In after ${timeLabel(ATTENDANCE_CUTOFF)} (${timeLabel(inTimeHM)}) — Half Day mark & ₹${halfDayCut} (Half Day Salary) cut.`
  }
}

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
/* Per-employee timing from the staff card (shiftStart / shiftEnd, set by the
 * super admin). Late = after start + 10 min. No timing → 10:00 – 18:00. */
export const LATE_GRACE_MIN = 10
export function shiftOfCard(card) {
  const s = hmToMin(card?.shiftStart), e = hmToMin(card?.shiftEnd)
  if (s === null || e === null || e <= s) return { start: '10:00', end: '18:00', cutoff: ATTENDANCE_CUTOFF, custom: false }
  const c = s + LATE_GRACE_MIN
  const hm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
  return { start: hm(s), end: hm(e), cutoff: hm(c), custom: true }
}

export const isLateCheckIn = (hm, cutoff = ATTENDANCE_CUTOFF) => {
  const t = hmToMin(hm); const c = hmToMin(cutoff)
  return t !== null && c !== null && t > c
}

export function applyAttendanceRule(values, markedAt = nowHM()) {
  const evalResult = evaluateCheckInRule(markedAt)
  const inTime = values.inTime || markedAt
  const skip = values.status === 'Absent' || values.status === 'Leave'
  return {
    ...values,
    inTime,
    lateIn: evalResult.lateIn && !skip,
    autoHalfDay: evalResult.autoHalfDay && !skip,
    status: skip ? values.status : evalResult.status,
    salaryCut: evalResult.salaryCut,
    cutReason: evalResult.reason
  }
}

/* ── daily update rule ───────────────────────────────────────────────────── */

/**
 * Update late tha ya nahi — SERVER ke `createdAt` se nikalta hai, client ke
 * bheje time se nahi. Isliye employee apna system clock badal kar "on time"
 * nahi dikha sakta.
 */
export function isUpdateLate(row) {
  // The server stamps `late` when the update is saved — that is the truth.
  if (typeof row?.late === 'boolean') return row.late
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

/* ── leave rule ───────────────────────────────────────────────────────────
 * Staff → Leave aur My Profile → Leave, DONO form isi se chalte hain — warna
 * ek form me rule hota aur doosre se employee bypass kar leta. */
export const LEAVE_TYPES = ['Full Day', 'Half Day', 'Sick Leave', 'Work From Home']
export const WORK_MODES = ['Office', 'Work from home', 'Hybrid']

// Leave must be applied a day in advance: the earliest date is tomorrow (office
// calendar). The server applies the same rule, so the form cannot be bypassed.
export const NOTICE_HOURS = 24
export const minLeaveDate = () => {
  const d = new Date(Date.now() + 86400000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d)
}
export const noticeOk = (fromDate) => /^\d{4}-\d{2}-\d{2}$/.test(String(fromDate || '')) && String(fromDate) >= minLeaveDate()


/* ── sandwich leave ─────────────────────────────────────────────────────────
 * Sunday chhutti hai, par Saturday aur Monday dono ki leave ho to beech ka
 * Sunday bhi leave gina jata hai (sandwich). Example: 31 Oct (Sat) → 2 Nov
 * (Mon) = 3 din. `others` = usi employee ki baaki APPROVED leaves — alag
 * application me Sat aur Mon liye hon tab bhi Sunday pakda jata hai.
 * Half Day = 0.5. */
const isoAdd = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const datesBetween = (from, to) => {
  const out = []
  if (!from) return out
  const end = to && to >= from ? to : from
  for (let d = from; d <= end && out.length < 366; d = isoAdd(d, 1)) out.push(d)
  return out
}
export function leaveDays({ from, to, type }, others = []) {
  // Half Day is a single date, whatever "to" says.
  if (type === 'Half Day') return { days: from ? 0.5 : 0, sandwich: 0 }
  const mine = new Set(datesBetween(from, to))
  const onLeave = new Set(mine)
  others.forEach((l) => datesBetween(l.from, l.to).forEach((d) => onLeave.add(d)))
  const dow = (iso) => new Date(`${iso}T00:00:00`).getDay()   // 0 = Sunday
  let days = 0, sandwich = 0
  mine.forEach((d) => { if (dow(d) !== 0) days++ })
  // Is leave ke andar ya bilkul baaju wale Sunday — dono taraf leave ho to gino
  const sundays = new Set()
  mine.forEach((d) => {
    if (dow(d) === 0) sundays.add(d)
    if (dow(d) === 6) sundays.add(isoAdd(d, 1))      // Saturday ke baad ka Sunday
    if (dow(d) === 1) sundays.add(isoAdd(d, -1))     // Monday se pehle ka Sunday
  })
  sundays.forEach((s) => {
    if (onLeave.has(isoAdd(s, -1)) && onLeave.has(isoAdd(s, 1))) { days++; sandwich++ }
  })
  return { days, sandwich }
}
