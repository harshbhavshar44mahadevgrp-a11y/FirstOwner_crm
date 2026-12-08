import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { Wallet, Clock, CheckCircle2, Coins, CalendarDays, Check, X, User } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn, MonthPicker, approvalTone } from './ui'
import { formatINR } from '../../lib/format'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useOwnScope } from '../../lib/useOwnScope'
import { useRequests } from '../../context/Requests'
import { useAuth } from '../../context/Auth'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { peopleFrom, rowMonth, currentMonth } from '../../lib/payroll'
import { todayISO } from '../../lib/employeeRules'

const GRID = 'grid-cols-[1.6fr_1fr_1fr_1.9fr_1fr_1.5fr]'

const ADV_FIELDS = [
  { key: 'emp', label: 'Employee', type: 'select', options: [], icon: User },
  { key: 'amount', label: 'Amount (₹)', type: 'number', icon: Coins },
  { key: 'date', label: 'Request Date', type: 'date', icon: CalendarDays },
  { key: 'reason', label: 'Reason', type: 'textarea', full: true },
]

const EXPORT_COLS = [
  { key: 'emp', label: 'Employee' },
  { key: 'amount', label: 'Amount' },
  { key: 'date', label: 'Request Date' },
  { key: 'reason', label: 'Reason' },
  { key: 'status', label: 'Status' },
]

export default function AdvanceView() {
  const { toast, setExporter } = useCrmUI()
  const { advances: allRows, addAdvance, setAdvanceStatus } = useRequests()
  // Employee ko sirf apni advance salary requests dikhti hain
  const scope = useOwnScope()
  // Month-wise (picker in the toolbar, starts on the current month); pending
  // requests always show so none get missed.
  const [month, setMonth] = useState(currentMonth)
  const scoped = useMemo(() => scope(allRows), [scope, allRows])
  const data = useMemo(() => scoped.filter((r) => rowMonth(r) === month || r.status === 'Pending'), [scoped, month])

  // Employee list SERVER se. Pehle ye data/staff.js ke hardcoded array se
  // aati thi, jo khaali ho chuka hai — isliye admin ke liye dropdown bilkul
  // khaali rehta tha aur advance ki entry ban hi nahi paati thi.
  const { rows: staffRows } = useCrmCollection('staff')
  const { rows: userRows } = useCrmCollection('users')
  const { inMyTeam } = useAuth()
  const empNames = useMemo(
    () => peopleFrom(staffRows, userRows).filter((p) => inMyTeam(p)).map((p) => p.name),
    [staffRows, userRows, inMyTeam],
  )

  // Employee apne hi naam par entry bana sakta hai — dropdown lock
  const formFields = useMemo(() => ADV_FIELDS.map((f) => (
    f.key === 'emp'
      ? { ...f, options: scope.isOwnOnly ? [scope.name] : empNames }
      : f
  )), [scope, empNames])
  // Date khaali chhodne par entry kis mahine me gini jaaye — ye saaf na ho,
  // isliye default aaj ki date.
  const formInitial = useMemo(() => ({
    date: todayISO(),
    ...(scope.lockedEmp ? { emp: scope.lockedEmp } : {}),
  }), [scope])
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return data
    return data.filter((a) => `${a.emp} ${a.reason} ${a.status}`.toLowerCase().includes(q))
  }, [data, search])

  const cards = useMemo(() => {
    const pending = data.filter((a) => a.status === 'Pending')
    const approved = data.filter((a) => a.status === 'Approved')
    const pendingAmt = pending.reduce((s, a) => s + a.amount, 0)
    const approvedAmt = approved.reduce((s, a) => s + a.amount, 0)
    return [
      { id: 'total',    label: 'Requests',        value: data.length,    icon: Wallet,       grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'pending',  label: 'Pending',         value: pending.length, icon: Clock,        grad: 'from-amber-500 to-orange-500',  glow: 'rgba(245,158,11,0.32)' },
      { id: 'pendAmt',  label: 'Pending Amount',  value: pendingAmt, prefix: '₹', icon: Coins, grad: 'from-rose-500 to-pink-500',    glow: 'rgba(244,63,94,0.32)' },
      { id: 'apprAmt',  label: 'Approved Amount', value: approvedAmt, prefix: '₹', icon: CheckCircle2, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.32)' },
    ]
  }, [data])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-advances', rows, EXPORT_COLS))
  }, [rows, setExporter])

  const setStatus = (r, status) => {
    if (scope.isOwnOnly) return
    setAdvanceStatus(r.id, status)
    toast(`${r.emp}'s advance ${status.toLowerCase()}`, status === 'Approved' ? 'success' : 'warn')
  }

  const handleAdd = (v) => {
    if (!(Number(v.amount) > 0)) return toast('Enter an amount greater than 0', 'error')
    addAdvance({ ...v, date: v.date || todayISO() })
    setAddOpen(false)
    toast('Advance request submitted', 'success')
  }

  const columns = [
    { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp} sub="Employee" /> },
    { key: 'amount', label: 'Amount', align: 'right', render: (r) => (
        <span className="tnum text-[12.5px] font-extrabold text-slate-800">₹{formatINR(r.amount)}</span>
      ) },
    { key: 'date', label: 'Request Date', render: (r) => (
        <span className="flex items-center gap-1.5 text-slate-500"><CalendarDays size={12} className="text-slate-400" /><span className="tnum text-[12px] font-semibold">{r.date}</span></span>
      ) },
    { key: 'reason', label: 'Reason', render: (r) => <span className="truncate text-[12px] font-medium text-slate-600" title={r.reason}>{r.reason}</span> },
    { key: 'status', label: 'Status', render: (r) => <Pill tone={approvalTone(r.status)}>{r.status}</Pill> },
    {
      key: 'action', label: 'Action', align: 'right',
      render: (r) =>
        // Employee apni hi request approve kar leta tha — Approve / Reject sirf
        // admin / super-admin ke liye. Employee ko bas status dikhta hai.
        r.status === 'Pending' && scope.isOwnOnly ? (
          <div className="flex justify-end"><span className="text-[11.5px] font-semibold text-amber-600">Waiting for approval</span></div>
        ) : r.status === 'Pending' ? (
          <div className="flex items-center justify-end gap-1.5">
            <ActionBtn icon={Check} label="Approve" tone="emerald" onClick={() => setStatus(r, 'Approved')} />
            <ActionBtn icon={X} label="Reject" tone="rose" onClick={() => setStatus(r, 'Rejected')} />
          </div>
        ) : (
          <div className="flex justify-end"><span className="text-[11.5px] font-semibold text-slate-400">Processed</span></div>
        ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <Toolbar
        title="Advance Salary"
        search={search}
        setSearch={setSearch}
        placeholder="Search Advance Requests…"
        addLabel="+ Request Advance"
        onAdd={() => setAddOpen(true)}
        note="Advance salary requests from staff with amount, reason and status. Approvals are adjusted automatically against the upcoming payroll cycle."
      >
        <MonthPicker value={month} onChange={setMonth} label="Advance month" />
      </Toolbar>
      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1080} emptyText="No advance requests found" />

      <FormModal
        open={addOpen}
        title="Request Advance Salary"
        subtitle="Raise a new advance salary request"
        fields={formFields}
        initial={formInitial}
        saveLabel="Submit Request"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />
    </motion.div>
  )
}
