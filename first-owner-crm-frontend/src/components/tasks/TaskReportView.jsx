// ─────────────────────────────────────────────────────────────────────────────
// TaskReportView.jsx — "Shaam ki Submissions" report  [NEW]
//
// Sirf Admin / Super-Admin ke liye. Ye wahi jagah hai jahan roz shaam ko poori
// team ka submit kiya hua kaam ek saath dikhta hai:
//
//   • Date range (default: pichhle 7 din) + employee filter.
//   • Kisne kya kiya, kitne ghante lagaye, on-time tha ya late, kya rukawat aayi.
//   • Ek click me Approve / Rework, aur poori detail Export CSV.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  ClipboardCheck, BadgeCheck, Clock, Timer, CalendarDays, Eye, Check, MessageSquare,
} from 'lucide-react'
import StatCards from '../staff/StatCards'
import StaffTable from '../staff/StaffTable'
import DetailModal from '../staff/DetailModal'
import FormModal from '../ui/FormModal'
import Select from '../ui/Select'
import { Toolbar, Avatar, Pill, ActionBtn } from '../staff/ui'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useCrmUI } from '../../context/CrmUI'
import { useAuth } from '../../context/Auth'
import { exportCSV } from '../../lib/exportCSV'
import { techDetailItems } from './MyTasksView'
import {
  decorateTask, taskStats, priorityTone, reviewTone, isSubmitted,
  assignableUsers, todayISO, timeLabel,
} from '../../lib/dailyTaskRules'

const GRID = 'grid-cols-[1.1fr_0.7fr_1.5fr_0.75fr_0.6fr_0.8fr_0.9fr]'

const REVIEW_FIELDS = [
  { key: 'review', label: 'Decision', type: 'select', options: ['Approved', 'Rework', 'Pending'] },
  { key: 'reviewNote', label: 'Note (employee ko dikhega)', type: 'textarea', full: true,
    placeholder: 'Kya theek hai / kya dobara karna hai…' },
]

const EXPORT_COLS = [
  { key: 'assignedTo', label: 'Employee' },
  { key: 'date', label: 'Date' },
  { key: 'title', label: 'Kaam' },
  { key: 'priority', label: 'Priority' },
  { key: 'dueTime', label: 'Due Time' },
  { key: 'submittedTime', label: 'Submitted At' },
  { key: 'lateText', label: 'On Time / Late' },
  { key: 'hoursSpent', label: 'Hours' },
  { key: 'workDone', label: 'Kya Kaam Kiya' },
  { key: 'blockers', label: 'Blockers' },
  { key: 'project', label: 'Project' },
  { key: 'module', label: 'Module' },
  { key: 'githubPushed', label: 'GitHub Push' },
  { key: 'commitLink', label: 'Commit / PR' },
  { key: 'tomorrowPlan', label: 'Kal ka Plan' },
  { key: 'review', label: 'Review' },
  { key: 'reviewNote', label: 'Review Note' },
  { key: 'reviewedBy', label: 'Reviewed By' },
  { key: 'assignedBy', label: 'Assign By' },
]

/* n din pehle ki ISO date */
const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export default function TaskReportView() {
  const { toast, setExporter } = useCrmUI()
  const { rows: allRows, update, loading } = useCrmCollection('daily_tasks')
  const { users, currentUser, roleId, inMyTeam } = useAuth()

  const [from, setFrom] = useState(daysAgo(6))
  const [to, setTo] = useState(todayISO())
  const [emp, setEmp] = useState('')
  const [onlyPending, setOnlyPending] = useState(false)
  const [search, setSearch] = useState('')
  const [reviewRow, setReviewRow] = useState(null)
  const [detail, setDetail] = useState(null)

  const targets = useMemo(() => assignableUsers(users, roleId, currentUser).filter(inMyTeam),
    [users, roleId, currentUser, inMyTeam])

  /* Sirf submit ho chuke kaam — yahi "shaam ki detail" hai */
  const submissions = useMemo(() => (allRows || [])
    .filter((r) => inMyTeam({ id: r.assignedToId, name: r.assignedTo }))
    .map(decorateTask)
    .filter(isSubmitted)
    .filter((r) => String(r.date || '') >= from && String(r.date || '') <= to)
    .sort((a, b) => (String(b.date).localeCompare(String(a.date))
      || String(b.submittedTime || '').localeCompare(String(a.submittedTime || '')))),
  [allRows, from, to, inMyTeam])

  const rows = useMemo(() => {
    let list = submissions
    if (emp) list = list.filter((r) => r.assignedTo === emp)
    if (onlyPending) list = list.filter((r) => r.review === 'Pending')
    const q = search.trim().toLowerCase()
    if (q) list = list.filter((r) =>
      `${r.assignedTo} ${r.title} ${r.workDone || ''} ${r.blockers || ''} ${r.review}`.toLowerCase().includes(q))
    return list
  }, [submissions, emp, onlyPending, search])

  const stats = useMemo(() => taskStats(rows), [rows])
  const cards = [
    { id: 'total',  label: 'Submissions', value: stats.total,
      icon: ClipboardCheck, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
    { id: 'ontime', label: 'On Time', value: stats.total - stats.late,
      icon: BadgeCheck, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.32)' },
    { id: 'late',   label: 'Late', value: stats.late,
      icon: Clock, grad: 'from-amber-500 to-orange-500', glow: 'rgba(179,154,99,0.32)' },
    { id: 'hours',  label: 'Total Ghante', value: stats.hours, decimals: stats.hours % 1 ? 1 : 0,
      icon: Timer, grad: 'from-sky-500 to-blue-500', glow: 'rgba(56,189,248,0.32)' },
  ]

  useEffect(() => {
    setExporter(() => exportCSV(`daily-work-submissions-${from}_to_${to}`, rows, EXPORT_COLS))
  }, [rows, from, to, setExporter])

  const saveReview = async (v) => {
    try {
      const decision = v.review || 'Pending'
      await update(reviewRow.id, {
        review: decision,
        status: decision === 'Approved' ? 'Approved' : decision === 'Rework' ? 'Rework' : 'Submitted',
        reviewNote: String(v.reviewNote || '').trim(),
        reviewedBy: currentUser?.name || '',
        reviewedAt: new Date().toISOString(),
      })
      setReviewRow(null)
      toast('Review save ho gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const openView = (r) => setDetail({
    title: r.title,
    subtitle: `${r.assignedTo} • ${r.date} • ${r.submittedTime || '—'} pe submit (${r.lateText})`,
    name: r.assignedTo,
    items: [
      { label: 'Kya Kaam Kiya', value: r.workDone || '—', full: true },
      { label: 'Ghante Lagaye', value: r.hoursSpent ? `${r.hoursSpent} h` : '—' },
      { label: 'Andaza Tha', value: r.estHours ? `${r.estHours} h` : '—' },
      { label: 'Blockers', value: r.blockers || '—', full: true },
      ...techDetailItems(r),
      { label: 'Kaam ki Details', value: r.details || '—', full: true },
      { label: 'Due Time', value: timeLabel(r.dueTime) },
      { label: 'Priority', value: r.priority },
      { label: 'Review', value: r.review },
      { label: 'Review Note', value: r.reviewNote || '—', full: true },
      { label: 'Assign By', value: r.assignedBy || '—' },
      { label: 'Reviewed By', value: r.reviewedBy || '—' },
    ],
  })

  const columns = [
    { key: 'assignedTo', label: 'Employee', render: (r) => <Avatar name={r.assignedTo} sub={r.assignedToRole || 'employee'} /> },
    { key: 'date', label: 'Date', render: (r) => (
        <span className="flex items-center gap-1.5 text-slate-500">
          <CalendarDays size={12} className="text-slate-400" />
          <span className="tnum text-[12px] font-semibold">{r.date}</span>
        </span>
      ) },
    { key: 'workDone', label: 'Kaam & Kya Kiya', render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-slate-800" title={r.title}>{r.title}</p>
          <span className="flex items-center gap-1 truncate text-[11px] font-medium text-slate-500" title={r.workDone}>
            <MessageSquare size={10} className="shrink-0 text-brand-500" />
            {r.workDone || '—'}
          </span>
        </div>
      ) },
    { key: 'submittedTime', label: 'Submitted', align: 'center', render: (r) => (
        <div className="flex flex-col items-center gap-0.5">
          <span className="tnum text-[12.5px] font-semibold text-slate-600">{r.submittedTime || '—'}</span>
          <Pill tone={r.late ? 'amber' : 'emerald'}>{r.lateText}</Pill>
        </div>
      ) },
    { key: 'hoursSpent', label: 'Hours', align: 'center', render: (r) => (
        <span className="tnum text-[12.5px] font-bold text-slate-700">{r.hoursSpent ? `${r.hoursSpent} h` : '—'}</span>
      ) },
    { key: 'priority', label: 'Priority', align: 'center', render: (r) => <Pill tone={priorityTone(r.priority)}>{r.priority}</Pill> },
    { key: 'review', label: 'Review', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <Pill tone={reviewTone(r.review)}>{r.review}</Pill>
          <ActionBtn icon={Eye} label="" tone="brand" onClick={() => openView(r)} />
          <ActionBtn icon={Check} label="" tone="emerald" onClick={() => setReviewRow(r)} />
        </div>
      ) },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />

      {/* Filters */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="glass-strong glass-sheen depth-1 flex flex-col gap-3 rounded-3xl p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <CalendarDays size={17} className="text-brand-500" />
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
            className="field rounded-xl px-3 py-2 text-[13px] font-bold text-slate-700 focus:outline-none" />
          <span className="text-[12px] font-bold text-slate-400">se</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
            className="field rounded-xl px-3 py-2 text-[13px] font-bold text-slate-700 focus:outline-none" />
          <button onClick={() => { setFrom(todayISO()); setTo(todayISO()) }}
            className="glass rounded-xl px-3 py-2 text-[12px] font-bold text-brand-600">Sirf Aaj</button>
          <button onClick={() => { setFrom(daysAgo(6)); setTo(todayISO()) }}
            className="glass rounded-xl px-3 py-2 text-[12px] font-bold text-brand-600">7 Din</button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="min-w-[190px]">
            <Select
              value={emp} onChange={(e) => setEmp(e.target.value)} ariaLabel="Employee filter"
              options={[{ value: '', label: 'Saare log' }, ...targets.map((u) => ({ value: u.name, label: u.name }))]}
              className="field rounded-xl px-3 py-2 text-[13px] font-bold text-slate-700"
            />
          </div>
          <button onClick={() => setOnlyPending((v) => !v)}
            className={`rounded-xl px-3.5 py-2 text-[12.5px] font-bold ring-1 transition ${
              onlyPending
                ? 'bg-amber-500/15 text-amber-700 ring-amber-500/35'
                : 'glass text-slate-500 ring-transparent hover:text-brand-600'}`}>
            Sirf Review Pending {stats.reviewPending ? `(${stats.reviewPending})` : ''}
          </button>
        </div>
      </motion.div>

      <Toolbar
        title="Shaam ki Submissions"
        search={search}
        setSearch={setSearch}
        placeholder="Employee, kaam ya detail dhoondo…"
        addLabel="⬇ Export CSV"
        onAdd={() => exportCSV(`daily-work-submissions-${from}_to_${to}`, rows, EXPORT_COLS)}
        note="Jo bhi kaam submit hota hai wo yahan turant aa jaata hai — Admin aur Super-Admin dono ko. Bell 🔔 pe bhi notification jaati hai. Yahan se seedha Approve ya Rework kar sakte ho; note employee ko uske page pe dikh jayega."
      />

      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1300}
        emptyText={loading ? 'Load ho raha hai…' : 'Is range me koi submission nahi mili'} />

      <FormModal
        open={!!reviewRow}
        title="Kaam Review Karo"
        subtitle={reviewRow ? `${reviewRow.assignedTo} • ${reviewRow.title} • ${reviewRow.date}` : ''}
        fields={REVIEW_FIELDS}
        initial={reviewRow ? { review: reviewRow.review, reviewNote: reviewRow.reviewNote || '' } : {}}
        saveLabel="Save Review"
        onSave={saveReview}
        onClose={() => setReviewRow(null)}
      />

      <DetailModal open={!!detail} {...(detail || {})} onClose={() => setDetail(null)} />
    </motion.div>
  )
}
