import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { PlaneTakeoff, Clock, CheckCircle2, XCircle, CalendarArrowDown, CalendarArrowUp, Check, X, User } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn, MonthPicker, approvalTone } from './ui'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useOwnScope } from '../../lib/useOwnScope'
import { useRequests } from '../../context/Requests'
import { LEAVE_TYPES, noticeOk, minLeaveDate, leaveDays } from '../../lib/employeeRules'
import { rowMonth, currentMonth } from '../../lib/payroll'
import { formatINR } from '../../lib/format'
import { useAuth } from '../../context/Auth'

const GRID = 'grid-cols-[1.5fr_1.1fr_1fr_1fr_0.6fr_1.7fr_1fr_1.5fr]'

const leaveTypeTone = { 'Full Day': 'violet', 'Half Day': 'amber', 'Sick Leave': 'rose', 'Work From Home': 'sky' }

const LEAVE_FIELDS = [
  { key: 'emp', label: 'Employee', type: 'select', options: [], icon: User },
  { key: 'type', label: 'Leave Type', type: 'select', options: LEAVE_TYPES },
  { key: 'from', label: 'From', type: 'date', icon: CalendarArrowDown },
  { key: 'to', label: 'To (ignored for Half Day)', type: 'date', icon: CalendarArrowUp },
  { key: 'reason', label: 'Reason', type: 'textarea', full: true },
]

const EXPORT_COLS = [
  { key: 'emp', label: 'Employee' },
  { key: 'type', label: 'Leave Type' },
  { key: 'from', label: 'From' },
  { key: 'to', label: 'To' },
  { key: 'days', label: 'Days' },
  { key: 'reason', label: 'Reason' },
  { key: 'status', label: 'Status' },
]

const dateCell = (Icon, v) => (
  <span className="flex items-center gap-1.5 text-slate-600">
    <Icon size={12} className="text-slate-400" /><span className="tnum text-[12px] font-semibold">{v}</span>
  </span>
)

export default function LeaveView() {
  const { toast, setExporter } = useCrmUI()
  const { leaves: allRows, addLeave, setLeaveStatus } = useRequests()
  // Employee list live CRM se — pehle ye ek khali seed array par chal rahi thi,
  // isliye admin ko dropdown me "Koi option nahi" dikhta tha.
  const { rows: staffRows = [] } = useCrmCollection('staff', [])
  const { rows: userRows = [] } = useCrmCollection('users', [])
  const { currentUser, inMyTeam } = useAuth()
  const [busyId, setBusyId] = useState('')
  // Employee ko sirf apni leave applications dikhti hain
  const scope = useOwnScope()
  // Month-wise (picker in the toolbar, starts on the current month); pending
  // requests always show so none get missed.
  const [month, setMonth] = useState(currentMonth)
  const scoped = useMemo(() => scope(allRows), [scope, allRows])
  const data = useMemo(() => scoped.filter((r) => rowMonth({ date: r.from || r.date, createdAt: r.createdAt }) === month || r.status === 'Pending'), [scoped, month])
  // Employee apne hi naam par entry bana sakta hai — dropdown lock
  // Employee: naam lock + 48h se pehle ki date pick hi na ho paaye.
  // Admin / super-admin backdated entry kar sakte hain (audit corrections).
  const empNames = useMemo(() => {
    const seen = new Map()
    const push = (n) => {
      const name = String(n || '').trim()
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name)
    }
    // Current people in my team only (no Inactive / ex-employees).
    const ok = (r) => r && String(r.status || 'Active') !== 'Inactive' && !r.exEmployee && inMyTeam(r)
    staffRows.filter(ok).forEach((r) => push(r?.name))
    userRows.filter(ok).forEach((r) => push(r?.name || r?.username))
    // Khud ka naam bhi — admin apni leave bhi to daal sakta hai.
    push(currentUser?.name || currentUser?.username)
    return [...seen.values()].sort((a, b) => a.localeCompare(b))
  }, [staffRows, userRows, currentUser, inMyTeam])

  const formFields = useMemo(() => (scope.isOwnOnly
    ? LEAVE_FIELDS.map((f) => {
        if (f.key === 'emp') return { ...f, options: [scope.name] }
        if (f.key === 'from' || f.key === 'to') return { ...f, min: minLeaveDate() }
        return f
      })
    : LEAVE_FIELDS.map((f) => (f.key === 'emp' ? { ...f, options: empNames } : f))), [scope, empNames])
  const formInitial = useMemo(() => ({ ...{ type: 'Full Day' }, ...(scope.lockedEmp ? { emp: scope.lockedEmp } : {}) }), [scope])
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return data
    return data.filter((l) => `${l.emp} ${l.type} ${l.status}`.toLowerCase().includes(q))
  }, [data, search])

  const cards = useMemo(() => {
    const pending = data.filter((l) => l.status === 'Pending').length
    const approved = data.filter((l) => l.status === 'Approved').length
    const rejected = data.filter((l) => l.status === 'Rejected').length
    return [
      { id: 'total',    label: 'Applications', value: data.length, icon: PlaneTakeoff, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'pending',  label: 'Pending',      value: pending,     icon: Clock,        grad: 'from-amber-500 to-orange-500',  glow: 'rgba(245,158,11,0.32)' },
      { id: 'approved', label: 'Approved',     value: approved,    icon: CheckCircle2, grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.32)' },
      { id: 'rejected', label: 'Rejected',     value: rejected,    icon: XCircle,      grad: 'from-rose-500 to-pink-500',     glow: 'rgba(244,63,94,0.32)' },
    ]
  }, [data])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-leaves', rows, EXPORT_COLS))
  }, [rows, setExporter])

  // Approve / Reject: the SERVER counts the days (sandwich Sundays included),
  // writes the salary cut per month and refuses a second click.
  const setStatus = async (r, status) => {
    if (scope.isOwnOnly || busyId) return
    setBusyId(r.id)
    try {
      const saved = await setLeaveStatus(r.id, status)
      if (status !== 'Approved') toast(`${r.emp}'s ${r.type === 'Work From Home' ? 'work-from-home request' : 'leave'} ${status.toLowerCase()}`, 'warn')
      else if (r.type === 'Work From Home') toast(`${r.emp} may work from home on ${r.from}${r.to && r.to !== r.from ? ` → ${r.to}` : ''} — no salary cut`, 'success')
      else if (saved?.cutAmount > 0) toast(`${r.emp}'s leave approved — ${saved.days} day${saved.days === 1 ? '' : 's'}, ₹${formatINR(saved.cutAmount)} cut${saved.sandwich ? ' (sandwich)' : ''}`, 'success')
      else toast(`${r.emp}'s leave approved${saved?.salaryKnown === false ? ' (no salary set, so no cut)' : ''}`, 'success')
    } catch (e) { toast(e.message, 'error') }
    setBusyId('')
  }

  const handleAdd = async (v) => {
    if (scope.isOwnOnly && !noticeOk(v.from)) {
      return toast(`Leave must be applied a day in advance — the earliest date is ${minLeaveDate()}.`, 'error')
    }
    if (v.to && v.from && v.to < v.from) return toast('The end date cannot be before the start date', 'error')
    try {
      // Days are counted by the server (sandwich Sunday included); Half Day = one date.
      await addLeave({ ...v, to: v.type === 'Half Day' ? v.from : v.to })
      setAddOpen(false)
      toast('Leave application submitted', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const columns = [
    { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp} sub="Employee" /> },
    { key: 'type', label: 'Leave Type', render: (r) => <Pill tone={leaveTypeTone[r.type] || 'slate'}>{r.type}</Pill> },
    { key: 'from', label: 'From', render: (r) => dateCell(CalendarArrowDown, r.from) },
    { key: 'to', label: 'To', render: (r) => dateCell(CalendarArrowUp, r.to) },
    { key: 'days', label: 'Days', align: 'center', render: (r) => (
        <span className="tnum inline-flex min-w-7 justify-center rounded-full bg-brand-500/12 px-2 py-0.5 text-[12px] font-extrabold text-brand-700">{Number(r.days) || leaveDays(r).days}</span>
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
            <ActionBtn icon={Check} label={busyId === r.id ? 'Saving…' : 'Approve'} tone="emerald" onClick={() => setStatus(r, 'Approved')} />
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
        title="Leave Applications"
        search={search}
        setSearch={setSearch}
        placeholder="Search Leave Applications…"
        addLabel="+ Apply Leave"
        onAdd={() => setAddOpen(true)}
        note="⏰ Apply at least a day in advance (earliest = tomorrow). Approving a leave deducts the days from salary (Sundays free unless sandwiched); rejecting an approved leave removes that cut. 'Work From Home' is a request to work from home for those dates — approved = no cut, and the person can start their day from the CRM. Processed requests stay locked for audit."
      >
        <MonthPicker value={month} onChange={setMonth} label="Leave month" />
      </Toolbar>
      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1080} emptyText="No leave applications found" />

      <FormModal
        open={addOpen}
        title="Apply for Leave"
        subtitle={`Apply a day in advance (earliest allowed date: ${minLeaveDate()}).`}
        fields={formFields}
        initial={formInitial}
        saveLabel="Submit Application"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />
    </motion.div>
  )
}
