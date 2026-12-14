// ─────────────────────────────────────────────────────────────────────────────
// useDashboardData — Main Dashboard ka live data.
//
// Pehle dashboard ke KPI/table arrays mockData.js me khaali pade the, isliye
// cards blank dikhte the. Ab yahan se seedhe CRM collections (/api/crm/<col>)
// padhkar wahi details compute hoti hain jo dashboard par dikhni chahiye:
// KPI cards, Command Center, Account Summary, Pending Work, Service-wise summary
// aur approval queues.
//
// Design/UI kuch nahi badla — sirf inhi components ko asli numbers milte hain.
// Scope chips (My Data / All Team · Today / This Month) ab asli filter hain:
// rows date-range aur owner ke hisaab se chhante jaate hain, koi guna-bhaag nahi.
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiList } from './crmApi'
import { salesLeads } from './salesLeads'

/* Collections jinse dashboard ke numbers bante hain */
const COLLECTIONS = [
  'bde_leads', 'customers', 'staff',
  'payments', 'receipts', 'expenses', 'banking', 'approvals',
  'staff_leaves', 'staff_advances', 'vendors',
]

/* ---------- chhote helpers ---------- */
const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''))
  return Number.isFinite(n) ? n : 0
}

const localISO = (d) => {
  const t = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return t.toISOString().slice(0, 10)
}

// Kisi bhi date-ish value ko YYYY-MM-DD me badalta hai (khaali ho to '')
const toISO = (v) => {
  if (!v) return ''
  const s = String(v)
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : localISO(d)
}

// Pehla field jisme date mile — "service_date with order_date/created_at fallback"
const dateOf = (row, keys) => {
  for (const k of keys) {
    const iso = toISO(row?.[k])
    if (iso) return iso
  }
  return ''
}

const MONEY_DATE = ['paymentDate', 'payment_date', 'paidDate', 'paid_date', 'date', 'createdAt']

const inRange = (iso, from, to) => !!iso && iso >= from && iso <= to
const sum = (rows, key) => rows.reduce((s, r) => s + num(r?.[key]), 0)

// "Kiska data" — My Data ke liye owner-jaise saare fields me naam dhoondte hain
const OWNER_KEYS = [
  'assignedTo', 'leadBy', 'bookedBy', 'salesBy', 'executive', 'owner',
  'createdBy', 'staff', 'employee', 'approvedBy', 'preparedBy', 'paymentBy',
]
function ownedBy(row, who) {
  if (!who.length) return true
  return OWNER_KEYS.some((k) => {
    const v = String(row?.[k] || '').trim().toLowerCase()
    return v && who.includes(v)
  })
}

const pct = (now, before) => {
  if (!before) return now > 0 ? 100 : 0
  return Math.round(((now - before) / Math.abs(before)) * 100)
}

/* Period ki range + uska pichhla barabar period (trend % ke liye) */
function ranges(period, today = new Date()) {
  if (period === 'Overall') {
    // poora hisaab — koi date limit nahi, isliye trend bhi nahi
    return { from: '0000', to: '9999', prevFrom: '9999', prevTo: '0000', label: 'All Time', overall: true }
  }
  if (period === 'Today') {
    const y = new Date(today); y.setDate(y.getDate() - 1)
    const t = localISO(today)
    return { from: t, to: t, prevFrom: localISO(y), prevTo: localISO(y), label: t }
  }
  const first = new Date(today.getFullYear(), today.getMonth(), 1)
  const last = new Date(today.getFullYear(), today.getMonth() + 1, 0)
  const pFirst = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const pLast = new Date(today.getFullYear(), today.getMonth(), 0)
  return {
    from: localISO(first), to: localISO(last),
    prevFrom: localISO(pFirst), prevTo: localISO(pLast),
    label: `${localISO(first)} to ${localISO(last)}`,
  }
}

/* Pichhle N dinon ki list (aaj tak) */
function lastDays(n, today = new Date()) {
  const out = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    out.push({ iso: localISO(d), day: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) })
  }
  return out
}

/* ---------- asli hisaab ---------- */
function computeAll(data, audience, period, currentUser) {
  const who = audience === 'My Data'
    ? [currentUser?.name, currentUser?.username, currentUser?.email]
        .filter(Boolean).map((s) => String(s).trim().toLowerCase())
    : []

  const mine = (rows) => (Array.isArray(rows) ? (who.length ? rows.filter((r) => ownedBy(r, who)) : rows) : [])

  const leads = mine(data?.leads)
  const receipts = mine(data?.receipts)
  const payments = mine(data?.payments)
  const expenses = mine(data?.expenses)
  const banking = Array.isArray(data?.banking) ? data.banking : []
  const staff = Array.isArray(data?.staff) ? data.staff : []
  const approvals = mine(data?.approvals)
  const customers = mine(data?.customers)

  const R = ranges(period)
  const today = localISO(new Date())

  /* — Collection: approved receive-vouchers (money-in ledger) — legacy jaisa —
     Legacy dashboard "collection" = approved receipts (Rejected/Verify Payment
     chhod kar), payment date ke hisaab se. */
  const receiptCounts = (r) => {
    const s = String(r.status || '').trim()
    return !/rejected|verify payment|pending/i.test(s)
  }
  const receiptsIn = (from, to) =>
    receipts.filter((r) => receiptCounts(r) && inRange(dateOf(r, MONEY_DATE), from, to))
  const collection = sum(receiptsIn(R.from, R.to), 'amount')
  const prevCollection = sum(receiptsIn(R.prevFrom, R.prevTo), 'amount')

  /* — Expense: approved expense + approved payment voucher — */
  const approved = (r) => !r.status || /approved|paid|done/i.test(String(r.status))
  const expenseIn = (from, to) =>
    sum(expenses.filter((e) => approved(e) && inRange(dateOf(e, MONEY_DATE), from, to)), 'amount') +
    sum(payments.filter((p) => approved(p) && inRange(dateOf(p, MONEY_DATE), from, to)), 'amount')
  const expense = expenseIn(R.from, R.to)
  const prevExpense = expenseIn(R.prevFrom, R.prevTo)

  const netCash = collection - expense
  const prevNetCash = prevCollection - prevExpense

  /* — Account balance: live cash ledger = kul mila (approved receipts)
       − kul diya (approved payments + expenses) + bank opening balance.
       Legacy ka "Account Balance" bhi yahi cash-in minus cash-out hai. */
  const openingBal = banking.reduce((s, b) => s + num(b.openingBalance ?? b.opening_balance), 0)
  const ledger =
    sum(receipts.filter(receiptCounts), 'amount') -
    sum(payments.filter(approved), 'amount') -
    sum(expenses.filter(approved), 'amount') +
    openingBal

  /* — Pending queues — */
  const paymentApprovals = payments.filter((p) => /pending/i.test(String(p.status || '')))
  const expenseApprovals = expenses.filter((e) => /pending/i.test(String(e.status || '')))
  const leaveApprovals = data.staff_leaves.filter((l) => /pending/i.test(String(l.status || '')))
  const advanceApprovals = data.staff_advances.filter((a) => /pending/i.test(String(a.status || '')))
  const otherApprovals = approvals.filter((a) => /pending/i.test(String(a.status || '')))

  const pendingApproval =
    paymentApprovals.length + expenseApprovals.length +
    leaveApprovals.length + advanceApprovals.length + otherApprovals.length

  const followUpDue = leads.filter((l) => {
    const f = toISO(l.followUp)
    const open = !/won|lost|closed|converted/i.test(String(l.status || l.stage || ''))
    return open && (!f || f <= today)
  })
  const docPending = customers.filter((c) => /pending|incomplete/i.test(String(c.docStatus || c.kyc || '')))
  const refundPending = customers.filter((r) => num(r.refund) > 0)
  const vendorPending = data.vendors.filter((v) => num(v.pending || v.balance) > 0)

  /* — Customer ka baaki payment (Client Invoices / Receive Master) —
     Ek hi order ke kai receipt ho sakte hain (pehle advance, phir baaki), aur
     har row apna apna balance rakhti hai. Sabko jod dete to ek hi order ki
     pending do-teen baar gin jaati. Isliye har order ka SABSE NAYA receipt hi
     asli baaki batata hai — date se sort karke last wala rakh lete hain. */
  const receiptsByOrder = new Map()
  ;[...receipts]
    .sort((a, b) => String(dateOf(a, MONEY_DATE)).localeCompare(String(dateOf(b, MONEY_DATE))))
    .forEach((r) => {
      const key = String(r.regNo || r.customer || '').trim().toLowerCase()
      if (!key) return
      if (!receiptsByOrder.has(key)) receiptsByOrder.set(key, [])
      receiptsByOrder.get(key).push(r)            // date ke hisaab se lagi list
    })

  /* Har order ki ek line: kitna deal, kitna aaya, kitna baaki, aakhri kist kab. */
  const customerDues = [...receiptsByOrder.values()]
    .map((rows) => {
      const last = rows[rows.length - 1]
      const received = sum(rows, 'amount')
      const pending = num(last.balance)
      return {
        id: String(last.regNo || last.customer || last.receiptNo || ''),
        receiptId: last.id,
        receiptNo: last.receiptNo || '',
        customer: last.customer || '—',
        regNo: last.regNo || '',
        service: last.service || '',
        total: received + pending,   // asli deal = jitna aaya + jitna baaki
        received,
        pending,
        installments: rows.length,
        lastDate: dateOf(last, MONEY_DATE),
        mode: last.mode || '',
        receivedBy: last.receivedBy || '',
        remarks: last.remarks || '',
        nextDate: toISO(last.nextDate || last.dueDate),   // client ne kab ka waada kiya
        history: rows.map((h) => ({
          id: h.id, receiptNo: h.receiptNo || '', date: dateOf(h, MONEY_DATE),
          amount: num(h.amount), balance: num(h.balance), mode: h.mode || '', remarks: h.remarks || '',
        })),
      }
    })
    .filter((r) => r.pending > 0)
    .sort((a, b) => b.pending - a.pending)        // sabse bada baaki upar

  /* Agle teen waade — client ne jis date ka bola hai, wahi pehle dikhta hai. */
  const upcomingDues = customerDues
    .filter((r) => r.nextDate)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 3)

  const customerPending = customerDues
  const customerPendingAmt = sum(customerDues, 'pending')

  const pendingWork = [
    { work: 'Follow-up Calls Due',   count: followUpDue.length,      amount: 0 },
    { work: 'Approval Requests',     count: pendingApproval,         amount: sum(paymentApprovals, 'amount') + sum(expenseApprovals, 'amount') },
    { work: 'Document Verification', count: docPending.length,       amount: 0 },
    { work: 'Refund Processing',     count: refundPending.length,    amount: sum(refundPending, 'refund') },
    { work: 'Customer Payment Due', count: customerPending.length, amount: customerPendingAmt },
    { work: 'Vendor Settlements',    count: vendorPending.length,    amount: vendorPending.reduce((s, v) => s + num(v.pending || v.balance), 0) },
  ]
  const pendingWorkTotal = pendingWork.reduce((s, r) => s + r.count, 0)

  const pendingApprovalRows = [
    { type: 'Payment Voucher',    pending: paymentApprovals.length,   page: 'payment-master' },
    { type: 'Expense Approval',   pending: expenseApprovals.length,   page: 'expense-categories' },
    { type: 'Staff Leave',        pending: leaveApprovals.length,     page: 'staff' },
    { type: 'Salary / Advance',   pending: advanceApprovals.length,   page: 'staff' },
    { type: 'Other Requests',     pending: otherApprovals.length,     page: 'approval' },
  ].filter((r) => r.pending > 0)

  /* — Head counts — */
  const isActive = (r) => !r.exEmployee && (!r.status || /^(active|approved)$/i.test(String(r.status).trim()))
  const todayLeads = leads.filter((l) => dateOf(l, ['leadDate', 'date', 'createdAt']) === today)
  const clientCount = customers.length

  /* — Primary KPI cards (upar wali grid) — */
  const tr = (a, b) => (R.overall ? undefined : pct(a, b))
  const P = R.overall ? 'Total' : period === 'Today' ? 'Today' : 'Month'
  const primaryKpis = [
    { id: 'collection', label: `${P} Collection`,    value: collection,   prefix: '₹', accent: 'cyan',    trend: tr(collection, prevCollection) },
    { id: 'custpending', label: 'Customer Due',    value: customerPendingAmt, prefix: '₹', accent: 'rose' },
    { id: 'expense',    label: `${P} Expense`,       value: expense,      prefix: '₹', accent: 'amber',   trend: tr(expense, prevExpense) },
    { id: 'netcash',    label: 'Net Cash',           value: netCash,      prefix: '₹', accent: 'emerald', trend: tr(netCash, prevNetCash) },
    { id: 'approval',   label: 'Pending Requests',   value: pendingApproval, accent: 'violet' },
    { id: 'balance',    label: 'Total Balance',      value: ledger, decimals: 2, prefix: '₹', accent: 'teal' },
    { id: 'leads',      label: 'Team Today Leads',   value: todayLeads.length, accent: 'fuchsia' },
    { id: 'clients',    label: 'Total Clients',      value: clientCount, accent: 'orange' },
    { id: 'employees',  label: 'Employees',          value: staff.filter(isActive).length, accent: 'blue' },
  ]

  /* — Command Center ke mini KPI — */
  const commandKpis = [
    { id: 'c-collection', label: `${P} Collection`,    value: collection, prefix: '₹', accent: 'cyan',    sub: 'Received payment entries' },
    { id: 'c-expense',    label: `${P} Expense`,   value: expense,    prefix: '₹', accent: 'amber',   sub: 'Expenses + payment out' },
    { id: 'c-netcash',    label: 'Net Cash',           value: netCash,    prefix: '₹', accent: 'emerald', sub: 'Collection - expense' },
    { id: 'c-work',       label: 'Pending Work',       value: pendingWorkTotal, accent: 'fuchsia', sub: 'All pending work queues' },
    { id: 'c-approval',   label: 'Pending Approval',   value: pendingApproval,  accent: 'orange',  sub: 'Approval-only queues' },
    { id: 'c-balance',    label: 'Total Balance',      value: ledger, decimals: 2, prefix: '₹', accent: 'teal', sub: 'Bank + cash closing' },
    { id: 'c-custpending', label: 'Customer Due',  value: customerPendingAmt, prefix: '₹', accent: 'rose', sub: customerPending.length + ' orders with payment due' },
  ]

  /* — Account Summary table — */
  const accountSummary = [
    { metric: 'Amount Received',    amount: collection },
    { metric: 'Total Expense',      amount: expense },
    { metric: 'Net Cash', amount: netCash, highlight: true },
    { metric: 'Total Balance',      amount: ledger },
    { metric: 'Customer Due',     amount: customerPendingAmt },
  ]

  /* — Chart + sparkline: pichhle 7/9 din — */
  const dayColl = (iso) => sum(receipts.filter((r) => dateOf(r, MONEY_DATE) === iso), 'amount')
  const dayExp = (iso) => expenseIn(iso, iso)

  // Chart: paisa aana (collection) vs jaana (expense) — order value hata diya gaya
  const revenueSeries = lastDays(7).map((d) => ({ day: d.day, collection: dayColl(d.iso), expense: dayExp(d.iso) }))
  const nine = lastDays(9)
  const sparkTrends = {
    collection: nine.map((d) => dayColl(d.iso)),
    expense: nine.map((d) => dayExp(d.iso)),
    netcash: nine.map((d) => dayColl(d.iso) - dayExp(d.iso)),
  }

  return {
    primaryKpis, commandKpis, accountSummary, pendingWork, pendingApprovalRows, customerDues, upcomingDues,
    revenueSeries, sparkTrends, rangeLabel: R.label,
  }
}

/* ---------- hook ---------- */
export function useDashboardData(audience, period, currentUser) {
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

  const computed = useMemo(
    () => (raw ? computeAll(raw, audience, period, currentUser) : null),
    [raw, audience, period, currentUser],
  )

  return { ...(computed || {}), loading, error, reload: load }
}
