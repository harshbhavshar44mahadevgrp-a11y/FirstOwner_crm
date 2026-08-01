// ─────────────────────────────────────────────────────────────────────────────
// useMyDashboardData — role-wise dashboard ka live data.
//
// Pehle sabko ek hi (super-admin wala) dashboard dikhta tha. Ab har role ko
// apna alag view milta hai, aur uske numbers yahin se bante hain:
//
//   employee  → apni leads / calls / bookings / collection / attendance /
//               daily reporting performance / target-incentive
//   volunteer → apni assign trips, join-trip requests, attendance
//   admin     → poori team ka performance + attendance + approvals
//
// Data wahi CRM collections se aata hai (/api/crm/<col>) — koi mock number nahi.
// ─────────────────────────────────────────────────────────────────────────────

const COLLECTIONS = [
  'bookings', 'leads', 'customers', 'staff', 'volunteers', 'trips',
  'receipts', 'approvals', 'staff_reports', 'attendance', 'incentives',
  'staff_leaves', 'staff_advances', 'allotments', 'join_trips',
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

const BUSINESS_DATE = ['travelDate', 'travel_date', 'tripDate', 'date', 'bookingDate', 'createdAt']
const MONEY_DATE = ['paymentDate', 'payment_date', 'paidDate', 'paid_date', 'date', 'createdAt']

const sum = (rows, key) => rows.reduce((s, r) => s + num(r?.[key]), 0)
const inRange = (iso, from, to) => !!iso && iso >= from && iso <= to
const norm = (v) => String(v || '').trim().toLowerCase()

/* Ek row "mera" hai ya nahi — har us field me naam dhoondte hain jisme owner aata hai */
// NOTE: `name` yahan jaan-boojh kar nahi hai — leads/bookings me `name` customer
// ka hota hai, owner ka nahi. Staff/volunteer rows ke liye `name` alag se pass
// hota hai (isMine ka teesra argument).
const OWNER_KEYS = [
  'assignedTo', 'leadBy', 'bookedBy', 'salesBy', 'executive', 'owner',
  'createdBy', 'staff', 'employee', 'emp', 'paymentBy', 'volunteer',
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
  const myBookings = data.bookings.filter((b) => isMine(b, who))
  const myLeads = data.leads.filter((l) => isMine(l, who))
  const myReceipts = data.receipts.filter((r) => isMine(r, who))
  const myReports = data.staff_reports.filter((r) => isMine(r, who, ['emp', 'employee', 'staff', 'name']))
  const myAttendance = data.attendance.filter((a) => isMine(a, who, ['emp', 'employee', 'staff', 'name']))

  const monthBookings = myBookings.filter((b) => inRange(dateOf(b, BUSINESS_DATE), R.from, R.to))
  const prevBookings = myBookings.filter((b) => inRange(dateOf(b, BUSINESS_DATE), R.prevFrom, R.prevTo))
  const todayLeads = myLeads.filter((l) => dateOf(l, ['leadDate', 'date', 'createdAt']) === today)
  const monthLeads = myLeads.filter((l) => inRange(dateOf(l, ['leadDate', 'date', 'createdAt']), R.from, R.to))

  const business = sum(monthBookings, 'amount')
  const prevBusiness = sum(prevBookings, 'amount')
  const collectionToday =
    sum(myBookings.filter((b) => dateOf(b, MONEY_DATE) === today), 'paid') +
    sum(myReceipts.filter((r) => dateOf(r, MONEY_DATE) === today), 'amount')
  const collectionMonth =
    sum(myBookings.filter((b) => inRange(dateOf(b, MONEY_DATE), R.from, R.to)), 'paid') +
    sum(myReceipts.filter((r) => inRange(dateOf(r, MONEY_DATE), R.from, R.to)), 'amount')
  const pendingAmt = monthBookings.reduce(
    (s, b) => s + Math.max(0, b.pending !== undefined ? num(b.pending) : num(b.amount) - num(b.paid)), 0)

  /* — Daily reporting: SIRF aaj ki report. Din badalte hi reset — agar aaj
       report submit nahi hui to sab 0 (kal ka number nahi dikhta). Report aate
       hi (5-min auto-sync se) numbers apne aap update ho jaate hain. — */
  const monthReports = myReports.filter((r) => inRange(toISO(r.date), R.from, R.to))
  const todayReport = myReports.find((r) => toISO(r.date) === today) || null
  const report = todayReport                              // koi fallback nahi
  const reportDate = today

  const calls = num(report?.calls)
  const rLeads = num(report?.leads)
  const rBookings = num(report?.bookings)
  const newLeadCalls = num(report?.newLeadCalls)
  const followups = num(report?.followups)
  const interested = num(report?.interested)
  const notInterested = num(report?.notInterested)
  const wrong = num(report?.wrong)

  // Formule bilkul purane TravelOps CRM wale — uske telecallerSummary se milaye
  // gaye hain: call_lead_ratio = leads/calls, lead_booking_ratio = bookings/leads,
  // call_booking_ratio = bookings/calls (yahi "Final Call → Booking" hai).
  const callToLead = ratio(rLeads, calls)
  const leadToBooking = ratio(rBookings, rLeads)
  const finalClosing = ratio(rBookings, calls)

  const performance = {
    date: reportDate,
    isToday: !!todayReport,
    submitted: !!report,
    totals: { calls, leads: rLeads, bookings: rBookings, closing: finalClosing },
    ratios: [
      { id: 'call-lead', label: 'Call → Lead', value: callToLead, ...rating(callToLead, 3, 10) },
      { id: 'lead-booking', label: 'Lead → Booking', value: leadToBooking, ...rating(leadToBooking, 20, 40) },
      { id: 'final', label: 'Final Call → Booking', value: finalClosing, ...rating(finalClosing, 3, 8) },
    ],
    breakdown: [
      { label: 'New Lead Calling', value: rLeads, accent: 'indigo' },
      { label: 'Follow-up Calling', value: followups, accent: 'sky' },
      { label: 'Interested / Hot Calls', value: interested, accent: 'emerald' },
      { label: 'Not Interested Calls', value: notInterested, accent: 'amber' },
      { label: 'Wrong Number Calls', value: wrong, accent: 'rose' },
      { label: 'Booking Closed', value: rBookings, accent: 'violet' },
    ],
    target: 'Good Target: Call → Lead 5% · Lead → Booking 30% | Baseline: Call → Lead 3% · Lead → Booking 20%',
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
  const achieved = num(inc?.achieved || inc?.achieve) || business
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
  const collectionDue = myBookings.filter(
    (b) => (b.pending !== undefined ? num(b.pending) : num(b.amount) - num(b.paid)) > 0)
  const myPending = [
    { work: 'Follow-up Calls Due', count: followUpDue.length, amount: 0, page: 'leads' },
    { work: 'Payment Collection', count: collectionDue.length, page: 'my-booking', amount: collectionDue.reduce((s, b) => s + Math.max(0, b.pending !== undefined ? num(b.pending) : num(b.amount) - num(b.paid)), 0) },
    { work: 'Booking Approval Pending', count: myBookings.filter((b) => /pending/i.test(String(b.approval || ''))).length, amount: 0, page: 'booking-master' },
    { work: 'Hot Leads Open', count: myLeads.filter((l) => /hot/i.test(String(l.status))).length, amount: 0, page: 'leads' },
  ]

  // "Today" wale KPI STRICTLY aaj ke hisaab se (old CRM jaisa) — agar aaj koi
  // lead/report nahi to 0 dikhe, kal wali report ka number nahi. (Daily Reporting
  // Performance panel alag hai, wo aakhri submit report dikhata rehta hai.)
  const leadsToday = todayLeads.length                    // aaj Lead Master me bani leads
  const callsToday = num(todayReport?.calls)              // aaj ki report ke calls (na ho to 0)
  const leadsTotal = myLeads.length || monthReports.reduce((s, r) => s + num(r.leads), 0)

  const kpis = [
    { id: 'my-today-leads', label: 'My Today Leads', value: leadsToday, icon: 'lead', accent: 'fuchsia', sub: 'Lead Master' },
    { id: 'my-month-bookings', label: 'My Bookings This Month', value: monthBookings.length, icon: 'booking', accent: 'sky', trend: pct(monthBookings.length, prevBookings.length) },
    { id: 'my-business', label: 'My Business', value: business, prefix: '₹', icon: 'money', accent: 'indigo', trend: pct(business, prevBusiness) },
    { id: 'my-collection-today', label: 'My Collection Today', value: collectionToday, prefix: '₹', icon: 'collection', accent: 'emerald' },
    { id: 'my-calls', label: 'My Today Calls', value: callsToday, icon: 'call', accent: 'cyan', sub: todayReport ? 'Today' : 'Aaj report nahi' },
    { id: 'my-total-leads', label: 'My Total Leads', value: leadsTotal, icon: 'lead', accent: 'violet', sub: myLeads.length ? 'Lead Master' : 'This month reporting' },
    { id: 'my-total-bookings', label: 'My Total Bookings', value: myBookings.length, icon: 'booking', accent: 'blue' },
    { id: 'my-pending', label: 'My Collection Pending', value: pendingAmt, prefix: '₹', icon: 'pending', accent: 'rose' },
  ]

  /* — Trip-wise sirf mere bookings ka — */
  const byTrip = new Map()
  monthBookings.forEach((b) => {
    const trip = String(b.trip || b.package || '').trim() || 'Unassigned'
    const row = byTrip.get(trip) || { trip, booking: 0, received: 0, pending: 0, business: 0 }
    row.booking += 1
    row.business += num(b.amount)
    row.received += num(b.paid)
    row.pending += Math.max(0, b.pending !== undefined ? num(b.pending) : num(b.amount) - num(b.paid))
    byTrip.set(trip, row)
  })
  const tripwiseRows = [...byTrip.values()].sort((a, b) => b.business - a.business)

  /* — 7 din ka mera trend — */
  const trend = lastDays(7).map((d) => {
    const rep = myReports.find((r) => toISO(r.date) === d.iso)
    return {
      day: d.day,
      calls: num(rep?.calls),
      leads: myLeads.filter((l) => dateOf(l, ['leadDate', 'date', 'createdAt']) === d.iso).length,
      bookings: myBookings.filter((b) => dateOf(b, BUSINESS_DATE) === d.iso).length,
    }
  })

  return {
    kpis, performance, attendance, incentive, myPending, tripwiseRows, trend,
    monthReports,
    tripwiseTotals: {
      totalBooking: monthBookings.length,
      amountReceived: tripwiseRows.reduce((s, r) => s + r.received, 0),
      collectionPending: pendingAmt,
      totalBusiness: business,
    },
    counts: { monthLeads: monthLeads.length, collectionMonth },
    rangeLabel: R.label,
  }
}

/* ---------- VOLUNTEER ---------- */
function computeVolunteer(data, who, R, today) {
  const myAllot = data.allotments.filter((a) => isMine(a, who, ['volunteer', 'name', 'assignedTo']))
  const myJoins = data.join_trips.filter((j) => isMine(j, who, ['appliedBy', 'volunteer', 'name']))
  const myAtt = data.attendance.filter((a) => isMine(a, who, ['emp', 'employee', 'name']))
  const meRow = data.volunteers.find((v) => isMine(v, who, ['name', 'email'])) || null

  const upcoming = myAllot.filter((a) => toISO(a.tripDate) >= today)
    .sort((a, b) => toISO(a.tripDate).localeCompare(toISO(b.tripDate)))
  const completed = myAllot.filter((a) => toISO(a.tripDate) < today)

  const attToday = myAtt.find((a) => toISO(a.date) === today) || null
  const monthAtt = myAtt.filter((a) => inRange(toISO(a.date), R.from, R.to))

  const kpis = [
    { id: 'v-upcoming', label: 'My Upcoming Trips', value: upcoming.length, icon: 'trip', accent: 'indigo' },
    { id: 'v-completed', label: 'Trips Completed', value: completed.length || num(meRow?.trips), icon: 'trip', accent: 'emerald' },
    { id: 'v-requests', label: 'My Join Requests', value: myJoins.length, icon: 'approval', accent: 'violet' },
    { id: 'v-approved', label: 'Approved Requests', value: myJoins.filter((j) => /approved/i.test(String(j.status))).length, icon: 'approval', accent: 'sky' },
    { id: 'v-earned', label: 'Total Earned', value: num(meRow?.earned), prefix: '₹', icon: 'money', accent: 'amber' },
    { id: 'v-present', label: 'Present Days (Month)', value: monthAtt.filter((a) => /present|late|half/i.test(String(a.status))).length, icon: 'attendance', accent: 'teal' },
  ]

  return {
    kpis,
    profile: meRow,
    upcoming,
    completed,
    joins: myJoins.sort((a, b) => toISO(b.tripDate).localeCompare(toISO(a.tripDate))),
    attendance: {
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
      pendingLeaves: 0,
    },
    rangeLabel: R.label,
  }
}

/* ---------- TEAM (admin / super-admin ke liye) ---------- */
function computeTeam(data, R, today) {
  const monthReports = data.staff_reports.filter((r) => inRange(toISO(r.date), R.from, R.to))
  const byEmp = new Map()
  monthReports.forEach((r) => {
    const emp = String(r.emp || r.employee || '').trim() || '—'
    const row = byEmp.get(emp) || { emp, calls: 0, leads: 0, followups: 0, bookings: 0, business: 0, days: 0 }
    row.calls += num(r.calls)
    row.leads += num(r.leads)
    row.followups += num(r.followups)
    row.bookings += num(r.bookings)
    row.business += num(r.business)
    row.days += 1
    byEmp.set(emp, row)
  })

  // Business report me 0 ho sakta hai — us case me bookings se nikaal lete hain
  const monthBookings = data.bookings.filter((b) => inRange(dateOf(b, BUSINESS_DATE), R.from, R.to))
  byEmp.forEach((row, emp) => {
    if (row.business === 0) {
      row.business = sum(monthBookings.filter((b) => isMine(b, [norm(emp)])), 'amount')
    }
    row.callToLead = ratio(row.leads, row.calls)
    row.leadToBooking = ratio(row.bookings, row.leads)
  })

  const team = [...byEmp.values()].sort((a, b) => b.business - a.business || b.bookings - a.bookings)

  const attToday = data.attendance.filter((a) => toISO(a.date) === today)
  const activeStaff = data.staff.filter((s) => !s.status || /active/i.test(String(s.status)))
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
    bookings: team.reduce((s, r) => s + r.bookings, 0),
    business: team.reduce((s, r) => s + r.business, 0),
  }
  totals.callToLead = ratio(totals.leads, totals.calls)
  totals.leadToBooking = ratio(totals.bookings, totals.leads)

  return { team, totals, attendanceToday, reportedToday: data.staff_reports.filter((r) => toISO(r.date) === today).length }
}


export { computeEmployee, monthRange }
