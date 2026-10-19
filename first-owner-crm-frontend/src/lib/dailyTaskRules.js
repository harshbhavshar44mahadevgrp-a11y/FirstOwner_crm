// ─────────────────────────────────────────────────────────────────────────────
// dailyTaskRules.js — DAILY WORK TASKS ke saare rules ek jagah  [NEW]
//
// Kaam ka flow:
//   1) Super-admin / Admin roz ka kaam assign karta hai (kisko, kya, kab tak).
//   2) Employee (aur Admin) ko wo kaam apne "Daily Work" page pe roz dikhta hai.
//   3) Shaam ko kaam khatam kar ke submit karta hai — kya kiya, kitne ghante,
//      koi rukawat. Due time ke baad diya to "Late" mark hota hai.
//   4) Submit hote hi Admin + Super-Admin dono ko poori detail mil jaati hai
//      (bell notification + Team / Report tab), aur wo Approve ya Rework kar
//      sakte hain.
//
// Time helpers employeeRules.js se aate hain taaki attendance / daily-update
// wale rules ke saath ek hi definition rahe.
// ─────────────────────────────────────────────────────────────────────────────
import { todayISO, nowHM, hmToMin, hmFromISO, timeLabel } from './employeeRules'

export { todayISO, nowHM, timeLabel, hmFromISO, hmToMin }

/* ── config ───────────────────────────────────────────────────────────────── */

// Shaam ko itne baje tak kaam submit karna hai (Daily Update ke evening slot
// jaisa hi). Har task pe alag due time bhi set ho sakta hai.
export const TASK_DUE_DEFAULT = '18:40'

export const TASK_PRIORITIES = ['High', 'Medium', 'Low']
export const TASK_REVIEWS = ['Pending', 'Approved', 'Rework']

/* ── kaam ka type ─────────────────────────────────────────────────────────────
 * Assign karte waqt admin chunta hai ki kis type ka kaam hai. Report me isi se
 * pata chalta hai ki kis bande ne kis tarah ka kitna kaam kiya. */
export const TASK_TYPES = [
  'Calling', 'Follow-up', 'Site Visit', 'Meeting', 'Design',
  'Social Media', 'Report', 'Documentation', 'Coding', 'Other',
]

/* Team ke hisaab se type — Tech (CTO) ko developer wale, Sales (BDM) ko sales wale */
export const TECH_TASK_TYPES = [
  'New Feature', 'Bug Fix', 'UI / Frontend', 'API / Backend', 'Database',
  'Testing', 'Code Review', 'Deployment', 'Coding', 'Documentation', 'Meeting', 'Other',
]
export const SALES_TASK_TYPES = [
  'Calling', 'Follow-up', 'Site Visit', 'Meeting', 'Proposal', 'Lead Generation',
  'Social Media', 'Design', 'Report', 'Other',
]

/* Is type ka kaam developer wala hai? (submit me GitHub wale field isi se) */
export const isTechType = (t) => TECH_TASK_TYPES.includes(t) && !['Meeting', 'Other', 'Documentation'].includes(t)

export const taskTypeTone = (t) => ({
  'New Feature': 'emerald',
  'Bug Fix': 'rose',
  'UI / Frontend': 'violet',
  'API / Backend': 'indigo',
  'Database': 'amber',
  'Testing': 'sky',
  'Code Review': 'brand',
  'Deployment': 'emerald',
  'Proposal': 'violet',
  'Lead Generation': 'sky',
  'Calling': 'sky',
  'Follow-up': 'amber',
  'Site Visit': 'violet',
  'Meeting': 'indigo',
  'Design': 'rose',
  'Social Media': 'emerald',
  'Report': 'brand',
  'Documentation': 'slate',
  'Coding': 'indigo',
  'Other': 'slate',
}[t] || 'slate')

/* ── point system ─────────────────────────────────────────────────────────────
 * Har kaam ka apna weight. Chhota kaam 5, bada kaam 50. Admin quick-pick se
 * chun sakta hai ya khud ka number likh sakta hai. Approve hone par ye point
 * employee ke naam par gine jaate hain. */
export const TASK_POINT_PRESETS = [5, 10, 15, 20, 30, 50]
export const TASK_POINTS_DEFAULT = 10
export const TASK_REPEAT = [
  { value: 'once', label: 'Sirf is din ka' },
  { value: 'daily', label: 'Roz ka kaam (repeat)' },
]

// Task ki life: Pending → In Progress → Submitted → Approved / Rework
export const TASK_STATUS = ['Pending', 'In Progress', 'Submitted', 'Approved', 'Rework']

/* ── colour tones (staff/ui.jsx ke Pill tones) ────────────────────────────── */
export const priorityTone = (p) =>
  ({ High: 'rose', Medium: 'amber', Low: 'sky' }[p] || 'slate')

export const statusTone = (s) =>
  ({ Pending: 'slate', 'In Progress': 'sky', Submitted: 'violet',
     Approved: 'emerald', Rework: 'rose' }[s] || 'slate')

export const reviewTone = (v) =>
  (v === 'Approved' ? 'emerald' : v === 'Rework' ? 'rose' : 'amber')

/* ── derived helpers ──────────────────────────────────────────────────────── */

const SUBMITTED_STATES = new Set(['Submitted', 'Approved', 'Rework'])

export const isSubmitted = (row) =>
  !!row?.submittedAt || SUBMITTED_STATES.has(row?.status)

export const isClosed = (row) => row?.status === 'Approved'

/**
 * Kaam late submit hua ya nahi.
 *
 * Ye faisla SERVER karta hai — submit hote hi backend `submittedAt`,
 * `submittedTime` aur `late` khud stamp karta hai aur client ke bheje hue teeno
 * field phenk deta hai (src/lib/dailyTaskRules.ts). Isliye employee apne
 * computer ka clock badal kar late kaam ko "On Time" nahi dikha sakta, aur na
 * hi baad me edit kar ke late hata sakta hai.
 *
 * Yahan sirf wahi flag padha jaata hai; jo purani row me flag na ho uske liye
 * submittedAt se derive kar lete hain.
 */
export function isTaskLate(row) {
  if (!isSubmitted(row)) return false
  if (typeof row?.late === 'boolean') return row.late
  if (row?.date && row?.submittedAt && String(row.submittedAt).slice(0, 10) > row.date) return true
  const stamp = hmFromISO(row?.submittedAt) || row?.submittedTime
  const t = hmToMin(stamp)
  const due = hmToMin(row?.dueTime || TASK_DUE_DEFAULT)
  if (t === null || due === null) return false
  return t > due
}

/**
 * Kaam abhi kis haal me hai — card / row pe rang aur label ke liye.
 *   'approved' | 'rework' | 'submitted' | 'late-submitted'
 *   'overdue'  (time nikal gaya, abhi tak submit nahi)
 *   'working'  (In Progress) | 'open' (abhi shuru nahi hua)
 */
export function taskState(row, now = nowHM()) {
  if (row?.status === 'Approved') return 'approved'
  if (row?.status === 'Rework') return 'rework'
  if (isSubmitted(row)) return isTaskLate(row) ? 'late-submitted' : 'submitted'

  const today = todayISO()
  const date = String(row?.date || today)
  if (date < today) return 'overdue'
  if (date === today) {
    const t = hmToMin(now)
    const due = hmToMin(row?.dueTime || TASK_DUE_DEFAULT)
    if (t !== null && due !== null && t > due) return 'overdue'
  }
  return row?.status === 'In Progress' ? 'working' : 'open'
}

export const STATE_META = {
  approved:         { label: 'Approved',                   pill: 'APPROVED',  tone: 'emerald' },
  rework:           { label: 'Rework maanga gaya',         pill: 'REWORK',    tone: 'rose' },
  submitted:        { label: 'Submitted • On Time',        pill: 'ON TIME',   tone: 'emerald' },
  'late-submitted': { label: 'Submitted • Late',           pill: 'LATE',      tone: 'amber' },
  overdue:          { label: 'Time nikal gaya — abhi submit karo (Late lagega)', pill: 'OVERDUE', tone: 'rose' },
  working:          { label: 'Chalu hai',                  pill: 'WORKING',   tone: 'sky' },
  open:             { label: 'Abhi shuru nahi hua',        pill: 'PENDING',   tone: 'slate' },
}

/** Row par saare derived fields chipka deta hai (table / export / cards ke liye). */
export function decorateTask(row) {
  const late = isTaskLate(row)
  const state = taskState(row)
  return {
    ...row,
    late,
    lateText: isSubmitted(row) ? (late ? 'Late' : 'On Time') : '—',
    state,
    stateLabel: STATE_META[state]?.label || '',
    status: row.status || 'Pending',
    review: row.review || 'Pending',
    priority: row.priority || 'Medium',
    dueTime: row.dueTime || TASK_DUE_DEFAULT,
    taskType: row.taskType || '',
    points: Number(row.points) || 0,
    // Point tabhi "mile" jab admin ne kaam Approve kiya ho.
    pointsEarned: row.status === 'Approved' ? Number(row.points) || 0 : 0,
    progress: Number(row.progress) || (isSubmitted(row) ? 100 : 0),
    submittedTime: row.submittedTime || hmFromISO(row.submittedAt) || '',
  }
}

/** Ek list ka summary — stat cards aur per-employee chips dono isse bante hain. */
export function taskStats(rows) {
  const list = rows || []
  return {
    total: list.length,
    submitted: list.filter(isSubmitted).length,
    pending: list.filter((r) => !isSubmitted(r)).length,
    overdue: list.filter((r) => taskState(r) === 'overdue').length,
    late: list.filter((r) => r.late ?? isTaskLate(r)).length,
    approved: list.filter((r) => r.status === 'Approved').length,
    rework: list.filter((r) => r.status === 'Rework').length,
    reviewPending: list.filter((r) => isSubmitted(r) && (r.review || 'Pending') === 'Pending').length,
    hours: list.reduce((sum, r) => sum + (Number(r.hoursSpent) || 0), 0),
    // Kitne point ka kaam diya gaya, aur usme se kitne Approve hokar mile.
    points: list.reduce((sum, r) => sum + (Number(r.points) || 0), 0),
    pointsEarned: list.reduce((sum, r) => sum + (r.status === 'Approved' ? Number(r.points) || 0 : 0), 0),
  }
}

/* ── kaun kisko kaam de sakta hai ─────────────────────────────────────────── */

// Sirf super-admin aur admin kaam assign kar sakte hain.
export const canAssignTasks = (roleId) => roleId === 'super-admin' || roleId === 'admin'

/**
 * Assign dropdown me kaun aayega.
 *   super-admin → saare active admin + employee
 *   admin       → active employee + baaki admin (khud ko chhod kar)
 */
export function assignableUsers(users, roleId, currentUser) {
  const meId = String(currentUser?.id || '')
  return (users || [])
    .filter((u) => u.status === 'Active')
    .filter((u) => u.role === 'employee' || u.role === 'admin')
    .filter((u) => String(u.id) !== meId)
    .sort((a, b) => (a.role === b.role
      ? String(a.name || '').localeCompare(String(b.name || ''))
      : a.role === 'employee' ? -1 : 1))
}

/* ── "roz ka kaam" clone helper ───────────────────────────────────────────── */

const key = (r) => `${String(r.title || '').trim().toLowerCase()}|${String(r.assignedTo || '').trim().toLowerCase()}`

/**
 * `repeat: 'daily'` wale kaam agle din apne aap nahi bante (server pe koi cron
 * nahi) — admin ek click se banata hai. Ye function batata hai ki `date` ke liye
 * kaunse daily kaam abhi baaki hain.
 *
 * Sabse recent purani date ke daily task template maane jaate hain, aur jo us
 * din pehle se ban chuke hain wo chhod diye jaate hain (duplicate na bane).
 */
export function pendingDailyRepeats(allRows, date) {
  const rows = allRows || []
  const already = new Set(rows.filter((r) => r.date === date).map(key))

  // Sirf us din se PEHLE ke daily template dekho, har (title+employee) ka latest.
  const latest = new Map()
  rows
    .filter((r) => r.repeat === 'daily' && String(r.date || '') < date)
    .forEach((r) => {
      const k = key(r)
      const prev = latest.get(k)
      if (!prev || String(r.date) > String(prev.date)) latest.set(k, r)
    })

  return [...latest.values()].filter((r) => !already.has(key(r)))
}

/** Purane task se naye din ka fresh task payload (submission/review saaf). */
export function repeatPayload(row, date, by) {
  return {
    title: row.title,
    details: row.details || '',
    assignedTo: row.assignedTo,
    assignedToId: row.assignedToId || '',
    assignedToRole: row.assignedToRole || '',
    assignedBy: by?.name || row.assignedBy || '',
    assignedByRole: by?.role || row.assignedByRole || '',
    date,
    dueTime: row.dueTime || TASK_DUE_DEFAULT,
    priority: row.priority || 'Medium',
    taskType: row.taskType || '',
    points: Number(row.points) || 0,
    estHours: Number(row.estHours) || 0,
    repeat: 'daily',
    status: 'Pending',
    progress: 0,
    workDone: '',
    hoursSpent: 0,
    blockers: '',
    review: 'Pending',
    reviewNote: '',
  }
}
