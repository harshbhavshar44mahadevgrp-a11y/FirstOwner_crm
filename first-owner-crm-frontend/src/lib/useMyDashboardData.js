// ─────────────────────────────────────────────────────────────────────────────
// useMyDashboardData — role-wise dashboard ka live data.
//
// Pehle sabko ek hi (super-admin wala) dashboard dikhta tha. Ab har role ko
// apna alag view milta hai, aur uske numbers yahin se bante hain:
//
//   employee  → apni leads / calls / collection / attendance /
//               daily reporting performance / target-incentive
//   admin     → poori team ka performance + attendance + approvals
//
// Data wahi CRM collections se aata hai (/api/crm/<col>) — koi mock number nahi.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiList } from './crmApi'
import { salesLeads } from './salesLeads'

const COLLECTIONS = [
  'bde_leads', 'customers', 'staff',
  'receipts', 'approvals', 'staff_reports', 'attendance', 'incentives',
  'staff_leaves', 'staff_advances',
  'targets', 'daily_tasks', 'daily_updates',
]

/* ---------- helpers ---------- */
const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''))
  return Number.isFinite(n) ? n : 0
}

const localISO = (d) => {
  const t = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return t.toISOString().slice(0, 10)
}

const toISO = (v) => {
  if (!v) return ''
  const s = String(v)
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : localISO(d)
}

const dateOf = (row, keys) => {
  for (const k of keys) {
    const iso = toISO(row?.[k])
    if (iso) return iso
  }
  return ''
}

const MONEY_DATE = ['paymentDate', 'payment_date', 'paidDate', 'paid_date', 'date', 'createdAt']

const sum = (rows, key) => rows.reduce((s, r) => s + num(r?.[key]), 0)
const inRange = (iso, from, to) => !!iso && iso >= from && iso <= to
const norm = (v) => String(v || '').trim().toLowerCase()

/* Ek row "mera" hai ya nahi — har us field me naam dhoondte hain jisme owner aata hai */
// NOTE: `name` yahan jaan-boojh kar nahi hai — leads me `name` customer
// ka hota hai, owner ka nahi. Staff rows ke liye `name` alag se pass hota hai
// (isMine ka teesra argument).
const OWNER_KEYS = [
  'assignedTo', 'leadBy', 'bookedBy', 'salesBy', 'executive', 'owner',
  'createdBy', 'staff', 'employee', 'emp', 'paymentBy',
  'appliedBy', 'added_by_name', 'updatedBy',
]
const isMine = (row, who, keys = OWNER_KEYS) =>
  keys.some((k) => { const v = norm(row?.[k]); return v && who.includes(v) })

/* Mahine ki range + pichhla mahina (trend ke liye) */
function monthRange(today = new Date()) {
  const first = new Date(today.getFullYear(), today.getMonth(), 1)
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0)
  const pFirst = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const pLast = new Date(today.getFullYear(), today.getMonth(), 0)
  return {
    from: localISO(first), to: localISO(last),
    prevFrom: localISO(pFirst), prevTo: localISO(pLast),
    key: localISO(first).slice(0, 7),
    label: `${localISO(first)} to ${localISO(last)}`,
  }
}

const pct = (now, before) => {
  if (!before) return now > 0 ? 100 : 0
  return Math.round(((now - before) / Math.abs(before)) * 100)
}
const ratio = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0)

/* Conversion ratio ka rating badge — old CRM jaisa Poor / Good / Excellent */
function rating(value, good, excellent) {
  if (value >= excellent) return { ratingLabel: 'Excellent', tone: 'emerald' }
  if (value >= good) return { ratingLabel: 'Good', tone: 'sky' }
  if (value > 0) return { ratingLabel: 'Average', tone: 'amber' }
  return { ratingLabel: 'Poor', tone: 'rose' }
}

const lastDays = (n, today = new Date()) => {
  const out = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    out.push({ iso: localISO(d), day: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) })
  }
  return out
}

/* ---------- EMPLOYEE ---------- */
function computeEmployee(data, who, R, today) {
  const myLeads = data.leads.filter((l) => isMine(l, who))
  const myReceipts = data.receipts.filter((r) => isMine(r, who))
  const myReports = data.staff_reports.filter((r) => isMine(r, who, ['emp', 'employee', 'staff', 'name']))
  const myAttendance = data.attendance.filter((a) => isMine(a, who, ['emp', 'employee', 'staff', 'name']))

  const todayLeads = myLeads.filter((l) => dateOf(l, ['leadDate', 'date', 'createdAt']) === today)
  const monthLeads = myLeads.filter((l) => inRange(dateOf(l, ['leadDate', 'date', 'createdAt']), R.from, R.to))

  const collectionToday = sum(myReceipts.filter((r) => dateOf(r, MONEY_DATE) === today), 'amount')
  const collectionMonth = sum(myReceipts.filter((r) => inRange(dateOf(r, MONEY_DATE), R.from, R.to)), 'amount')

  /* — Daily reporting: SIRF aaj ki report. Din badalte hi reset — agar aaj
       report submit nahi hui to sab 0 (kal ka number nahi dikhta). Report aate
       hi (5-min auto-sync se) numbers apne aap update ho jaate hain. — */
  const monthReports = myReports.filter((r) => inRange(toISO(r.date), R.from, R.to))
  const todayReport = myReports.find((r) => toISO(r.date) === today) || null
  const report = todayReport                              // koi fallback nahi
  const reportDate = today

  const calls = num(report?.calls)
  const rLeads = num(report?.leads)
  const rOrders = num(report?.orders)
  const newLeadCalls = num(report?.newLeadCalls)
  const followups = num(report?.followups)
  const interested = num(report?.interested)
  const notInterested = num(report?.notInterested)
  const wrong = num(report?.wrong)

  // Formule bilkul purane First Owner CRM wale — uske telecallerSummary se milaye
  // gaye hain: call_lead_ratio = leads/calls, lead_order_ratio = orders/leads,
  // call_order_ratio = orders/calls (yahi "Final Call → Order" hai).
  const callToLead = ratio(rLeads, calls)
  const leadToOrder = ratio(rOrders, rLeads)
  const finalClosing = ratio(rOrders, calls)

  const performance = {
    date: reportDate,
    isToday: !!todayReport,
    submitted: !!report,
    totals: { calls, leads: rLeads, orders: rOrders, closing: finalClosing },
    ratios: [
      { id: 'call-lead', label: 'Call → Lead', value: callToLead, ...rating(callToLead, 3, 10) },
      { id: 'lead-order', label: 'Lead → Order', value: leadToOrder, ...rating(leadToOrder, 20, 40) },
      { id: 'final', label: 'Final Call → Order', value: finalClosing, ...rating(finalClosing, 3, 8) },
    ],
    breakdown: [
      { label: 'New Lead Calling', value: rLeads, accent: 'indigo' },
      { label: 'Follow-up Calling', value: followups, accent: 'sky' },
      { label: 'Interested / Hot Calls', value: interested, accent: 'emerald' },
      { label: 'Not Interested Calls', value: notInterested, accent: 'amber' },
      { label: 'Wrong Number Calls', value: wrong, accent: 'rose' },
      { label: 'Order Closed', value: rOrders, accent: 'violet' },
    ],
    target: 'Good Target: Call → Lead 5% · Lead → Order 30% | Baseline: Call → Lead 3% · Lead → Order 20%',
  }

  /* — Attendance — */
  const attToday = myAttendance.find((a) => toISO(a.date) === today) || null
  const monthAtt = myAttendance.filter((a) => inRange(toISO(a.date), R.from, R.to))
  const attendance = {
    today: attToday,
    punchedIn: !!attToday?.inTime,
    punchedOut: !!attToday?.outTime,
    status: attToday?.status || 'Not Punched',
    inTime: attToday?.inTime || '—',
    outTime: attToday?.outTime || '—',
    presentDays: monthAtt.filter((a) => /present|late|half/i.test(String(a.status))).length,
    lateDays: monthAtt.filter((a) => /late/i.test(String(a.status))).length,
    totalHours: Math.round(sum(monthAtt, 'hours') * 10) / 10,
    overtimeHours: Math.round(sum(monthAtt, 'overtimeHours') * 10) / 10,
    pendingLeaves: data.staff_leaves.filter(
      (l) => isMine(l, who, ['emp', 'employee', 'name']) && /pending/i.test(String(l.status))).length,
  }

  /* — Target / incentive (is mahine ka) — */
  const inc = data.incentives.find(
    (i) => isMine(i, who, ['emp', 'employee', 'name']) && String(i.month || '').slice(0, 7) === R.key)
    || data.incentives.find((i) => isMine(i, who, ['emp', 'employee', 'name'])) || null
  const staffRow = data.staff.find((s) => isMine(s, who, ['name', 'username', 'email'])) || null
  const target = num(inc?.target) || num(staffRow?.target)
  // Achieved = incentive row se, warna is mahine ki daily reports ka business
  const achieved = num(inc?.achieved || inc?.achieve)
    || monthReports.reduce((s, r) => s + num(r.business), 0)
  const incentive = {
    target,
    achieved,
    pct: target > 0 ? Math.min(100, Math.round((achieved / target) * 100)) : 0,
    earned: num(inc?.incentive || inc?.earned),
    salary: num(inc?.salary) || num(staffRow?.salary),
    status: inc?.status || (target && achieved >= target ? 'Eligible' : 'Not Eligible'),
  }

  /* — Pending kaam jo mere naam par hai — */
  const followUpDue = myLeads.filter((l) => {
    const f = toISO(l.followUp)
    const open = !/won|lost|closed|converted/i.test(String(l.status || l.stage || ''))
    return open && (!f || f <= today)
  })
  const myPending = [
    { work: 'Follow-up Calls Due', count: followUpDue.length, amount: 0, page: 'bde-desk' },
    { work: 'Hot Leads Open', count: myLeads.filter((l) => /hot/i.test(String(l.status))).length, amount: 0, page: 'bde-desk' },
  ]

  // "Today" wale KPI STRICTLY aaj ke hisaab se (old CRM jaisa) — agar aaj koi
  // lead/report nahi to 0 dikhe, kal wali report ka number nahi. (Daily Reporting
  // Performance panel alag hai, wo aakhri submit report dikhata rehta hai.)
  const leadsToday = todayLeads.length                    // leads added in the Sales Portal today
  const callsToday = num(todayReport?.calls)              // aaj ki report ke calls (na ho to 0)
  const leadsTotal = myLeads.length || monthReports.reduce((s, r) => s + num(r.leads), 0)

  const kpis = [
    { id: 'my-today-leads', label: 'My Today Leads', value: leadsToday, icon: 'lead', accent: 'fuchsia', sub: 'Sales Portal' },
    { id: 'my-collection-today', label: 'My Collection Today', value: collectionToday, prefix: '₹', icon: 'collection', accent: 'emerald' },
    { id: 'my-calls', label: 'My Today Calls', value: callsToday, icon: 'call', accent: 'cyan', sub: todayReport ? 'Today' : 'No report today' },
    { id: 'my-total-leads', label: 'My Total Leads', value: leadsTotal, icon: 'lead', accent: 'violet', sub: myLeads.length ? 'Sales Portal' : 'This month reporting' },
  ]

  /* — 7 din ka mera trend — */
  const trend = lastDays(7).map((d) => {
    const rep = myReports.find((r) => toISO(r.date) === d.iso)
    return {
      day: d.day,
      calls: num(rep?.calls),
      leads: myLeads.filter((l) => dateOf(l, ['leadDate', 'date', 'createdAt']) === d.iso).length,
    }
  })

  return {
    kpis, performance, attendance, incentive, myPending, trend,
    monthReports,
    counts: { monthLeads: monthLeads.length, collectionMonth },
    rangeLabel: R.label,
  }
}

/* ---------- SALES (BDE) — numbers come from the Sales Portal, not typed reports ---------- */
const SALES_DONE = ['Converted', 'Not Interested']
const LANES = [
  { label: 'New contact', statuses: ['Connection Sent', 'Message Sent'], accent: 'indigo' },
  { label: 'Talking', statuses: ['Active Conversation', 'Interested', 'Follow-up'], accent: 'sky' },
  { label: 'Meeting fixed', statuses: ['Meeting Fixed'], accent: 'cyan' },
  { label: 'Converted', statuses: ['Converted'], accent: 'emerald' },
  { label: 'Rejected / no response', statuses: ['No Response', 'Not Interested'], accent: 'rose' },
]
const TASK_DONE = ['Submitted', 'Approved']

/* Today's assigned tasks (plus older ones still open) and today's daily updates. */
function myDay(data, user, who, today, slots) {
  const tasks = data.daily_tasks.filter((x) => (String(x.assignedToId) === String(user?.id) || isMine(x, who, ['assignedTo']))
    && (toISO(x.date) === today || (toISO(x.date) < today && !TASK_DONE.includes(x.status))))
  const tasksDone = tasks.filter((x) => TASK_DONE.includes(x.status)).length
  const updates = data.daily_updates.filter((u) => toISO(u.date) === today && (String(u.empId) === String(user?.id) || isMine(u, who, ['emp'])))
  const updatesLeft = Math.max(0, slots - updates.length)
  return { tasks, tasksDone, updatesLeft }
}

function computeSales(data, user, who, R, today) {
  const leads = data.bde_leads.filter((r) => !r.metaPool && (String(r.bdeId) === String(user?.id) || isMine(r, who, ['bdeName'])))
  const open = leads.filter((r) => !SALES_DONE.includes(r.status))
  const addedOn = (r) => toISO(r.createdAt)
  const touchedToday = leads.filter((r) => toISO(r.lastUpdateAt) === today || addedOn(r) === today).length
  const newToday = leads.filter((r) => addedOn(r) === today).length
  const overdue = open.filter((r) => r.nextFollowUp && r.nextFollowUp < today)
  const dueToday = open.filter((r) => r.nextFollowUp === today)
  const meetingsToday = open.filter((r) => String(r.meetingAt || '').slice(0, 10) === today)
  const monthAdded = leads.filter((r) => inRange(addedOn(r), R.from, R.to))
  const won = leads.filter((r) => r.status === 'Converted' && inRange(toISO(r.convertedAt), R.from, R.to))
  const wonValue = sum(won, 'dealValue')
  const reachedMeeting = monthAdded.filter((r) => ['Meeting Fixed', 'Converted'].includes(r.status)).length

  // Monthly ₹ target set by the super admin (Sales Portal → Targets)
  const tg = data.targets.find((x) => x.kind === 'sales-month' && String(x.userId) === String(user?.id) && x.month === R.key)
  const target = num(tg?.amount)
  const inc = data.incentives.find((i) => isMine(i, who, ['emp', 'employee', 'name']) && String(i.month || '').slice(0, 7) === R.key)
  const { tasks, tasksDone, updatesLeft } = myDay(data, user, who, today, 1) // evening update comes from the wrap-up

  const toMeeting = ratio(reachedMeeting, monthAdded.length)
  const winRate = ratio(won.length, monthAdded.length)
  const meetToWin = ratio(won.length, won.length + open.filter((r) => r.status === 'Meeting Fixed').length)

  return {
    kpis: [
      { id: 's-new', label: 'Leads Added Today', value: newToday, icon: 'lead', accent: 'fuchsia', sub: `${monthAdded.length} this month` },
      { id: 's-follow', label: 'Follow-ups Due', value: overdue.length + dueToday.length, icon: 'call', accent: 'amber', sub: overdue.length ? `${overdue.length} overdue` : 'All on time' },
      { id: 's-meet', label: 'Meetings Today', value: meetingsToday.length, icon: 'time', accent: 'cyan', sub: 'Sales Portal' },
      { id: 's-won', label: 'Converted This Month', value: won.length, icon: 'target', accent: 'emerald', sub: wonValue ? `₹${wonValue.toLocaleString('en-IN')}` : 'No conversions yet' },
    ],
    performance: {
      title: 'Sales Portal performance', cta: 'Open Sales Portal', page: 'bde-desk',
      subtitleText: `${leads.length} leads on your board · ${open.length} open`,
      submitted: true,
      stats: [
        { label: 'Leads worked today', value: touchedToday },
        { label: 'New today', value: newToday },
        { label: 'Meetings Today', value: meetingsToday.length },
        { label: 'Won this month', value: won.length },
      ],
      ratios: [
        { id: 'to-meeting', label: 'Lead → Meeting', value: toMeeting, ...rating(toMeeting, 10, 25) },
        { id: 'meet-win', label: 'Meeting → Converted', value: meetToWin, ...rating(meetToWin, 20, 40) },
        { id: 'win', label: 'Lead → Converted', value: winRate, ...rating(winRate, 3, 8) },
      ],
      breakdown: LANES.map((l) => ({ label: l.label, value: leads.filter((r) => l.statuses.includes(r.status || 'Interested')).length, accent: l.accent, unit: 'leads' })),
      target: target ? `Monthly target ₹${target.toLocaleString('en-IN')} · achieved ₹${wonValue.toLocaleString('en-IN')} from converted leads (this month's rates use leads added this month)`
        : "No monthly target set yet. The super admin sets it in Sales Portal → Targets.",
    },
    incentive: {
      target, achieved: wonValue,
      pct: target > 0 ? Math.min(100, Math.round((wonValue / target) * 100)) : 0,
      earned: num(inc?.incentive || inc?.earned),
      status: inc?.status || (target && wonValue >= target ? 'Eligible' : 'Not Eligible'),
    },
    myPending: [
      { work: 'Overdue follow-ups', count: overdue.length, amount: 0, page: 'bde-desk' },
      { work: 'Follow-ups due today', count: dueToday.length, amount: 0, page: 'bde-desk' },
      { work: 'Meetings today', count: meetingsToday.length, amount: 0, page: 'bde-desk' },
      { work: 'Tasks still to submit', count: tasks.length - tasksDone, amount: 0, page: 'daily-tasks' },
      { work: 'Afternoon update still due', count: updatesLeft, amount: 0, page: 'staff' },
    ],
  }
}

/* ---------- STAFF (developers and others) — tasks, updates, attendance ---------- */
function computeStaff(data, user, who, R, today) {
  const att = data.attendance.filter((a) => isMine(a, who, ['emp', 'employee', 'staff', 'name']))
  const attToday = att.find((a) => toISO(a.date) === today)
  const monthAtt = att.filter((a) => inRange(toISO(a.date), R.from, R.to))
  const present = monthAtt.filter((a) => a.inTime || /present|late|half/i.test(String(a.status))).length
  const hours = Math.round(sum(monthAtt, 'hours') * 10) / 10
  const { tasks, tasksDone, updatesLeft } = myDay(data, user, who, today, 2)
  const pendingLeaves = data.staff_leaves.filter((l) => isMine(l, who, ['emp', 'employee', 'name']) && /pending/i.test(String(l.status))).length
  const monthTasks = data.daily_tasks.filter((x) => (String(x.assignedToId) === String(user?.id) || isMine(x, who, ['assignedTo'])) && inRange(toISO(x.date), R.from, R.to))
  const approved = monthTasks.filter((x) => x.review === 'Approved' || x.status === 'Approved').length
  return {
    kpis: [
      { id: 'd-tasks', label: "Today's Tasks Done", text: `${tasksDone} / ${tasks.length}`, icon: 'service', accent: 'indigo', sub: tasks.length ? (tasksDone === tasks.length ? 'All submitted' : `${tasks.length - tasksDone} left`) : 'None assigned' },
      { id: 'd-att', label: 'Checked In Today', text: attToday?.inTime || '—', icon: 'attendance', accent: 'emerald', sub: attToday?.outTime ? `Out ${attToday.outTime}` : attToday ? 'On shift' : 'Not checked in' },
      { id: 'd-days', label: 'Present This Month', value: present, icon: 'time', accent: 'cyan', sub: `${hours} h worked` },
      { id: 'd-approved', label: 'Tasks Approved (Month)', value: approved, icon: 'target', accent: 'violet', sub: `${monthTasks.length} assigned this month` },
    ],
    performance: null,
    incentive: null,
    myPending: [
      { work: 'Tasks still to submit', count: tasks.length - tasksDone, amount: 0, page: 'daily-tasks' },
      { work: 'Daily updates still due today', count: updatesLeft, amount: 0, page: 'staff' },
      { work: 'Leave requests pending', count: pendingLeaves, amount: 0, page: 'staff' },
    ],
  }
}

/* ---------- TEAM (admin / super-admin ke liye) ---------- */
function computeTeam(data, R, today) {
  const monthReports = data.staff_reports.filter((r) => inRange(toISO(r.date), R.from, R.to))
  const byEmp = new Map()
  monthReports.forEach((r) => {
    const emp = String(r.emp || r.employee || '').trim() || '—'
    const row = byEmp.get(emp) || { emp, calls: 0, leads: 0, followups: 0, orders: 0, business: 0, days: 0 }
    row.calls += num(r.calls)
    row.leads += num(r.leads)
    row.followups += num(r.followups)
    row.orders += num(r.orders)
    row.business += num(r.business)
    row.days += 1
    byEmp.set(emp, row)
  })

  byEmp.forEach((row) => {
    // Business / orders ke numbers Daily Reporting se aate hain (employee khud
    // bharta hai) — pehle order collection ka fallback tha, wo hata diya gaya.
    row.callToLead = ratio(row.leads, row.calls)
    row.leadToOrder = ratio(row.orders, row.leads)
  })

  const team = [...byEmp.values()].sort((a, b) => b.business - a.business || b.orders - a.orders)

  const attToday = data.attendance.filter((a) => toISO(a.date) === today)
  const activeStaff = data.staff.filter((s) => !s.exEmployee && (!s.status || /^active$/i.test(String(s.status).trim())))
  const attendanceToday = {
    punchedIn: attToday.filter((a) => a.inTime).length,
    punchedOut: attToday.filter((a) => a.outTime).length,
    late: attToday.filter((a) => /late/i.test(String(a.status))).length,
    absent: Math.max(0, activeStaff.length - attToday.filter((a) => a.inTime).length),
    totalStaff: activeStaff.length,
    pendingLeaves: data.staff_leaves.filter((l) => /pending/i.test(String(l.status))).length,
    rows: attToday,
  }

  const totals = {
    calls: team.reduce((s, r) => s + r.calls, 0),
    leads: team.reduce((s, r) => s + r.leads, 0),
    orders: team.reduce((s, r) => s + r.orders, 0),
    business: team.reduce((s, r) => s + r.business, 0),
  }
  totals.callToLead = ratio(totals.leads, totals.calls)
  totals.leadToOrder = ratio(totals.orders, totals.leads)

  return { team, totals, attendanceToday, reportedToday: data.staff_reports.filter((r) => toISO(r.date) === today).length }
}

/* ---------- hook ---------- */
// opts.sales: the employee is a salesperson (numbers from the Sales Portal).
export function useMyDashboardData(currentUser, opts = {}) {
  const [raw, setRaw] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const results = await Promise.allSettled(COLLECTIONS.map((c) => apiList(c)))
    const data = {}
    let failed = 0
    COLLECTIONS.forEach((c, i) => {
      const r = results[i]
      data[c] = r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []
      if (r.status !== 'fulfilled') failed += 1
    })
    data.leads = salesLeads(data.bde_leads) // Sales Portal leads, old field names
    if (failed === COLLECTIONS.length) setError('Could not load dashboard data.')
    setRaw(data)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const computed = useMemo(() => {
    if (!raw) return null
    const who = [currentUser?.name, currentUser?.username, currentUser?.email]
      .filter(Boolean).map(norm)
    const R = monthRange()
    const today = localISO(new Date())
    return {
      employee: { ...computeEmployee(raw, who, R, today),
        // Real work numbers replace the old typed-report ones.
        ...(opts.sales ? computeSales(raw, currentUser, who, R, today) : computeStaff(raw, currentUser, who, R, today)) },
      team: computeTeam(raw, R, today),
      rangeLabel: R.label,
      today,
    }
  }, [raw, currentUser, opts.sales])

  return { ...(computed || {}), loading, error, reload: load }
}
