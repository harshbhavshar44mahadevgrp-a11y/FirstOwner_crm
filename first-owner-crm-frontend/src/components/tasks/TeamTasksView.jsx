// ─────────────────────────────────────────────────────────────────────────────
// TeamTasksView.jsx — "Kaam Assign Karo & Track Karo"  [NEW]
//
// Sirf Admin / Super-Admin ke liye.
//
//   • "+ Naya Kaam Assign" — ek hi kaam ek saath kai employee/admin ko.
//   • Date badal kar us din ka poora board dikhta hai — kisne kya submit kiya,
//     kaun late tha, kiska abhi baaki hai.
//   • Har employee ki ek chip: "Rahul 2/4" (kitna submit hua).
//   • Submit hue kaam par Approve / Rework (note ke saath) — note employee ko
//     uske card pe dikhta hai aur notification bhi jaati hai.
//   • "Roz ka kaam" (repeat: daily) ek click me aaj ke liye dobara ban jaate hain.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import {
  ListTodo, CheckCircle2, Clock, AlertTriangle, CalendarDays, Eye, Check,
  Pencil, Trash2, Repeat, UserX, BadgeCheck, Users, Plus, Award, Code2, Briefcase, FolderGit2, Boxes, Search,
} from 'lucide-react'
import StaffTable from '../staff/StaffTable'
import DetailModal from '../staff/DetailModal'
import FormModal from '../ui/FormModal'
import AssignTaskModal from './AssignTaskModal'
import { techDetailItems } from './MyTasksView'
import { Toolbar, Avatar, Pill, ActionBtn } from '../staff/ui'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useCrmUI } from '../../context/CrmUI'
import { useAuth } from '../../context/Auth'
import { exportCSV } from '../../lib/exportCSV'
import { mediaSrc } from '../../lib/mediaApi'
import {
  decorateTask, taskStats, priorityTone, statusTone, reviewTone, isSubmitted,
  assignableUsers, pendingDailyRepeats, repeatPayload, taskTypeTone,
  todayISO, timeLabel, TASK_DUE_DEFAULT,
} from '../../lib/dailyTaskRules'

const GRID = 'grid-cols-[1.1fr_1.5fr_0.7fr_0.6fr_0.8fr_0.8fr_0.7fr_0.9fr]'

const uniq = (list) => [...new Set(list.map((x) => String(x || '').trim()).filter(Boolean))].sort()

/* id = ADMIN_TEAMS ka key (roles.js) */
const TEAM_TABS = [
  { id: 'CTO', label: 'Tech Team', sub: 'CTO • Developer, MetaAds', icon: Code2, grad: 'from-indigo-500 to-violet-600' },
  { id: 'BDM', label: 'Sales Team', sub: 'BDM • BDE, Sales, Telecaller', icon: Briefcase, grad: 'from-emerald-500 to-teal-600' },
]

/* Admin ka review form */
const REVIEW_FIELDS = [
  { key: 'review', label: 'Decision', type: 'select', options: ['Approved', 'Rework', 'Pending'] },
  { key: 'reviewNote', label: 'Note (employee ko dikhega)', type: 'textarea', full: true,
    placeholder: 'Kya theek hai / kya dobara karna hai…' },
]

const EXPORT_COLS = [
  { key: 'assignedTo', label: 'Employee' },
  { key: 'date', label: 'Date' },
  { key: 'title', label: 'Kaam' },
  { key: 'taskType', label: 'Kaam ka Type' },
  { key: 'points', label: 'Point' },
  { key: 'priority', label: 'Priority' },
  { key: 'dueTime', label: 'Due Time' },
  { key: 'status', label: 'Status' },
  { key: 'progress', label: 'Progress %' },
  { key: 'submittedTime', label: 'Submitted At' },
  { key: 'lateText', label: 'On Time / Late' },
  { key: 'hoursSpent', label: 'Hours' },
  { key: 'workDone', label: 'Kya Kiya' },
  { key: 'blockers', label: 'Blockers' },
  { key: 'project', label: 'Project' },
  { key: 'module', label: 'Module' },
  { key: 'githubPushed', label: 'GitHub Push' },
  { key: 'commitLink', label: 'Commit / PR' },
  { key: 'tomorrowPlan', label: 'Kal ka Plan' },
  { key: 'review', label: 'Review' },
  { key: 'reviewNote', label: 'Review Note' },
  { key: 'assignedBy', label: 'Assign By' },
]

export default function TeamTasksView() {
  const { toast, confirm, setExporter } = useCrmUI()
  const { rows: allRows, add, update, remove, loading } = useCrmCollection('daily_tasks')
  const { users, currentUser, roleId, updateUser, inMyTeam, teamOf, subRole } = useAuth()

  // Super Admin ke liye team switch — CTO / BDM ko apni team pehle se fixed hai
  const canSwitchTeam = !(roleId === 'admin' && TEAM_TABS.some((t) => t.id === subRole))
  const [team, setTeam] = useState('')
  const inTeam = useCallback((p) => inMyTeam(p) && (!team || teamOf(p) === team), [inMyTeam, teamOf, team])

  const [date, setDate] = useState(todayISO())
  const [search, setSearch] = useState('')
  const [assign, setAssign] = useState(null)  // { mode, initial? }
  const [reviewRow, setReviewRow] = useState(null)
  const [detail, setDetail] = useState(null)
  const [busy, setBusy] = useState(false)

  const targets = useMemo(
    () => assignableUsers(users, roleId, currentUser).filter(inMyTeam),
    [users, roleId, currentUser, inMyTeam],
  )
  // Assign popup me sirf us team ke log jiska "+" dabaya
  const modalUsers = useMemo(() => targets.filter(inTeam), [targets, inTeam])

  // CTO / BDM ko sirf apni team ke task (board dono team ke column khud banata hai)
  const data = useMemo(() => (allRows || [])
    .filter((r) => inMyTeam({ id: r.assignedToId, name: r.assignedTo }))
    .map(decorateTask), [allRows, inMyTeam])
  const dayRows = useMemo(() => data.filter((r) => r.date === date), [data, date])


  const rows = useMemo(() => {
    let list = dayRows
    const q = search.trim().toLowerCase()
    if (q) list = list.filter((r) =>
      `${r.assignedTo} ${r.title} ${r.details || ''} ${r.status} ${r.priority} ${r.workDone || ''}`.toLowerCase().includes(q))
    return [...list].sort((a, b) => String(a.assignedTo || '').localeCompare(String(b.assignedTo || '')))
  }, [dayRows, search])

  const stats = useMemo(() => taskStats(dayRows), [dayRows])

  useEffect(() => {
    setExporter(() => exportCSV(`team-daily-work-${date}`, rows, EXPORT_COLS))
  }, [rows, date, setExporter])


  /* Board ke column — Super Admin: Tech | Sales (+ bina team wale), CTO/BDM: sirf apni team */
  const [view, setView] = useState('board')
  const columnsBoard = useMemo(() => {
    const who = (r) => teamOf({ id: r.assignedToId, name: r.assignedTo })
    // Squad strip: har bande ka aaj ka hisaab (search se chhupta nahi)
    const squad = (people) => people.map((u) => {
      const mine = dayRows.filter((r) => String(r.assignedToId) === String(u.id) || r.assignedTo === u.name)
      const done = mine.filter(isSubmitted).length
      return { ...u, total: mine.length, done, state: !mine.length ? 'idle' : done === mine.length ? 'done' : 'busy' }
    })
    const tabs = canSwitchTeam ? TEAM_TABS : TEAM_TABS.filter((t) => t.id === subRole)
    const cols = tabs.map((t) => ({
      ...t,
      tasks: canSwitchTeam ? rows.filter((r) => who(r) === t.id) : rows,
      members: squad(canSwitchTeam ? targets.filter((u) => teamOf(u) === t.id) : targets),
    }))
    if (canSwitchTeam) {
      const tasks = rows.filter((r) => !who(r))
      const members = squad(targets.filter((u) => !teamOf(u)))
      if (tasks.length || members.length) {
        cols.push({ id: '', label: 'Baaki Log', sub: 'Kisi team me nahi', icon: Users, grad: 'from-slate-500 to-slate-600', tasks, members })
      }
    }
    return cols
  }, [rows, dayRows, targets, teamOf, canSwitchTeam, subRole])

  /* Roz wale kaam jo is din ke liye abhi banaye nahi gaye */
  const repeats = useMemo(() => pendingDailyRepeats(data, date), [data, date])

  /* Row ke employee ki photo — id se, na mile to naam se (purani rows ke liye). */
  const photoOf = useMemo(() => {
    const byId = new Map()
    const byName = new Map()
    ;(users || []).forEach((u) => {
      if (!u?.photo) return
      byId.set(String(u.id), u.photo)
      byName.set(String(u.name || '').trim().toLowerCase(), u.photo)
    })
    return (row) => mediaSrc(
      byId.get(String(row?.assignedToId || '')) ||
      byName.get(String(row?.assignedTo || '').trim().toLowerCase()) || '',
    )
  }, [users])

  /* Pichle 5 alag-alag kaam ke title — modal me ek-click chips ban jaate hain,
   * taaki roz ka wahi kaam dobara type na karna pade. */
  const recentTitles = useMemo(() => {
    const seen = new Set()
    const out = []
    ;[...data]
      .sort((a, b) => String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')))
      .forEach((r) => {
        const t = String(r.title || '').trim()
        const k = t.toLowerCase()
        if (t && !seen.has(k)) { seen.add(k); out.push(t) }
      })
    return out.slice(0, 5)
  }, [data])

  /* ---- assign / edit ---- */
  const saveAssign = async (v) => {
    const sharedTitle = String(v.title || '').trim()

    // Edit — sirf ek row badalti hai
    if (assign?.mode === 'edit') {
      if (!sharedTitle) return toast('Kaam ka title likho', 'error')
      try {
        await update(assign.initial.id, {
          title: sharedTitle,
          details: String(v.details || '').trim(),
          taskType: v.taskType || '',
          points: Number(v.points) || 0,
          date: v.date || todayISO(),
          dueTime: v.dueTime || TASK_DUE_DEFAULT,
          priority: v.priority || 'Medium',
          estHours: Number(v.estHours) || 0,
          repeat: v.repeat || 'once',
          project: String(v.project || '').trim(),
          module: String(v.module || '').trim(),
          repoUrl: String(v.repoUrl || '').trim(),
        })
        setAssign(null)
        toast('Kaam update ho gaya', 'success')
      } catch (e) { toast(e.message, 'error') }
      return
    }

    // "Har ek ko alag kaam" mode me har assignee apna title leke aata hai;
    // "Sabko ek hi kaam" mode me sab par wahi shared title lagta hai.
    const people = (v.assignees || [])
      .map((u) => ({ ...u, taskTitle: String(u.title ?? sharedTitle).trim() }))
      .filter((u) => u.taskTitle)
    if (!people.length) return toast('Kaam likho aur kam se kam ek banda chuno', 'error')

    setBusy(true)
    try {
      for (const u of people) {
        await add({
          title: u.taskTitle,
          // Har field pehle assignee ki apni setting dekhta hai ("har ek ko alag
          // kaam" wala page), na mile to shared setting.
          details: String(u.details ?? v.details ?? '').trim(),
          taskType: u.taskType || v.taskType || '',
          points: Number(u.points ?? v.points) || 0,
          assignedTo: u.name,
          assignedToId: String(u.id),
          assignedToRole: u.role,
          assignedBy: currentUser?.name || '',
          assignedByRole: roleId || '',
          date: v.date || todayISO(),
          dueTime: u.dueTime || v.dueTime || TASK_DUE_DEFAULT,
          priority: u.priority || v.priority || 'Medium',
          estHours: Number(u.estHours ?? v.estHours) || 0,
          repeat: v.repeat || 'once',
          project: String(v.project || '').trim(),
          module: String(v.module || '').trim(),
          repoUrl: String(v.repoUrl || '').trim(),
          status: 'Pending',
          progress: 0,
          workDone: '',
          hoursSpent: 0,
          blockers: '',
          review: 'Pending',
          reviewNote: '',
        })
      }
      setAssign(null)
      setDate(v.date || todayISO())
      toast(
        people.length === 1
          ? `${people[0].name} ko kaam assign ho gaya`
          : `${people.length} logon ko kaam assign ho gaya`,
        'success',
      )
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  /* Assign modal ke hero se employee ki photo lagti hai — user row par save
   * hoti hai, isliye poore CRM me turant dikhne lagti hai. */
  const savePhoto = async (userId, url) => {
    try {
      await updateUser(userId, { photo: url })
      toast('Photo lag gayi', 'success')
    } catch (e) {
      toast(e.message || 'Photo save nahi ho payi', 'error')
    }
  }

  const saveReview = async (v) => {
    try {
      const decision = v.review || 'Pending'
      await update(reviewRow.id, {
        review: decision,
        // Rework maanga to kaam wapas employee ke paas khula ho jaata hai
        // Pending pe status mat chhedo — warna admins ko dobara "submit hua" alert jaata hai
        ...(decision === 'Approved' || decision === 'Rework' ? { status: decision } : {}),
        reviewNote: String(v.reviewNote || '').trim(),
        reviewedBy: currentUser?.name || '',
        reviewedAt: new Date().toISOString(),
      })
      setReviewRow(null)
      toast('Review save ho gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const removeTask = async (r) => {
    const ok = await confirm({
      title: 'Kaam delete karein?',
      message: `"${r.title}" — ${r.assignedTo} ke board se hat jayega.`,
      confirmLabel: 'Delete',
    })
    if (!ok) return
    try {
      await remove(r.id)
      toast('Kaam delete ho gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const runRepeats = async () => {
    if (!repeats.length) return
    setBusy(true)
    try {
      for (const r of repeats) await add(repeatPayload(r, date, { name: currentUser?.name, role: roleId }))
      toast(`${repeats.length} roz wale kaam ${date} ke liye ban gaye`, 'success')
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  const openView = (r) => setDetail({
    title: r.title,
    subtitle: `${r.assignedTo} ko diya${r.project ? ` • ${r.project}${r.module ? ` / ${r.module}` : ''}` : ''} • ${r.date} • ${timeLabel(r.dueTime)} tak`,
    name: r.assignedTo,
    items: [
      { label: 'Kisko Diya', value: r.assignedTo },
      { label: 'Details', value: r.details || '—', full: true },
      { label: 'Kaam ka Type', value: r.taskType || '—' },
      { label: 'Point', value: r.points ? `${r.points} pt ${r.status === 'Approved' ? '(mil gaye)' : '(Approve hone par milenge)'}` : '—' },
      { label: 'Priority', value: r.priority },
      { label: 'Status', value: r.status },
      { label: 'Progress', value: `${r.progress}%` },
      { label: 'Submitted At', value: r.submittedTime ? `${r.submittedTime} (${r.lateText})` : 'Abhi nahi' },
      { label: 'Hours Lagaye', value: r.hoursSpent ? `${r.hoursSpent} h` : '—' },
      { label: 'Kya Kaam Kiya', value: r.workDone || 'Abhi submit nahi hua', full: true },
      { label: 'Blockers', value: r.blockers || '—', full: true },
      ...techDetailItems(r),
      { label: 'Review', value: r.review },
      { label: 'Review Note', value: r.reviewNote || '—', full: true },
      { label: 'Assign By', value: r.assignedBy || '—' },
      { label: 'Reviewed By', value: r.reviewedBy || '—' },
    ],
  })

  const columns = [
    { key: 'assignedTo', label: 'Employee', render: (r) => (
        <Avatar name={r.assignedTo} sub={r.assignedToRole || 'employee'} photo={photoOf(r)} />
      ) },
    { key: 'title', label: 'Kaam', render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-slate-800" title={r.title}>{r.title}</p>
          <span className="mt-0.5 flex items-center gap-1.5">
            {r.taskType && <Pill tone={taskTypeTone(r.taskType)}>{r.taskType}</Pill>}
            <span className="truncate text-[10.5px] font-semibold text-slate-400" title={r.workDone}>
              {r.workDone ? `✓ ${r.workDone}` : r.details || '—'}
            </span>
          </span>
        </div>
      ) },
    { key: 'priority', label: 'Priority', align: 'center', render: (r) => <Pill tone={priorityTone(r.priority)}>{r.priority}</Pill> },
    { key: 'points', label: 'Point', align: 'center', render: (r) => (
        r.points ? (
          <span className={`tnum inline-flex items-center gap-0.5 rounded-lg px-2 py-0.5 text-[12px] font-extrabold ${
            r.status === 'Approved'
              ? 'bg-emerald-500/12 text-emerald-600'
              : 'bg-amber-500/12 text-amber-600'
          }`} title={r.status === 'Approved' ? 'Approve ho gaya — point mil gaye' : 'Approve hone par milenge'}>
            {r.points}
          </span>
        ) : <span className="text-[12px] font-semibold text-slate-400">—</span>
      ) },
    { key: 'status', label: 'Status', align: 'center', render: (r) => (
        <div className="flex flex-col items-center gap-1">
          <Pill tone={statusTone(r.status)}>{r.status}</Pill>
          {!isSubmitted(r) && r.progress > 0 && (
            <span className="tnum text-[10px] font-bold text-slate-400">{r.progress}%</span>
          )}
        </div>
      ) },
    { key: 'submittedTime', label: 'Submitted', align: 'center', render: (r) => (
        isSubmitted(r)
          ? <div className="flex flex-col items-center gap-0.5">
              <span className="tnum text-[12.5px] font-semibold text-slate-600">{r.submittedTime || '—'}</span>
              <Pill tone={r.late ? 'amber' : 'emerald'}>{r.lateText}</Pill>
            </div>
          : <span className="text-[12px] font-semibold text-slate-400">Baaki hai</span>
      ) },
    { key: 'review', label: 'Review', align: 'center', render: (r) => <Pill tone={reviewTone(r.review)}>{r.review}</Pill> },
    { key: 'action', label: 'Action', align: 'right', render: (r) => (
        <div className="flex justify-end gap-1">
          <ActionBtn icon={Eye} label="View" tone="brand" onClick={() => openView(r)} />
          {isSubmitted(r) && <ActionBtn icon={Check} label="Review" tone="emerald" onClick={() => setReviewRow(r)} />}
          <ActionBtn icon={Pencil} label="" tone="sky" onClick={() => setAssign({ mode: 'edit', initial: r })} />
          <ActionBtn icon={Trash2} label="" tone="roseSoft" onClick={() => removeTask(r)} />
        </div>
      ) },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      {/* ── 1. Command bar — date, aaj ka hisaab, search, ek hi "Kaam Do" ───── */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="glass-strong depth-1 flex flex-col gap-3 rounded-3xl p-4 xl:flex-row xl:items-center">
        <div className="flex items-center gap-2">
          <CalendarDays size={17} className="shrink-0 text-brand-500" />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="field rounded-xl px-3 py-2 text-[13px] font-bold text-slate-700 focus:outline-none" />
          <button onClick={() => setDate(todayISO())}
            className="glass rounded-xl px-3 py-2 text-[12px] font-bold text-brand-600">Aaj</button>
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-x-5 gap-y-2 xl:justify-center">
          {[
            ['Assign', stats.total, 'text-slate-800'],
            ['Submit', stats.submitted, 'text-emerald-600'],
            ['Baaki', stats.pending, 'text-amber-600'],
            ['Review', stats.reviewPending, 'text-rose-600'],
            ['Point', `${stats.pointsEarned}/${stats.points}`, 'text-amber-600'],
          ].map(([k, v, c]) => (
            <div key={k} className="flex items-baseline gap-1.5">
              <span className={`tnum text-[20px] font-extrabold leading-none ${c}`}>{v}</span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{k}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="field flex items-center gap-2 rounded-xl px-3 py-2">
            <Search size={14} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Dhoondo…"
              className="w-[130px] bg-transparent text-[13px] font-semibold focus:outline-none" />
          </div>
          {repeats.length > 0 && (
            <button disabled={busy} onClick={runRepeats}
              className="glass flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-brand-600 disabled:opacity-50">
              <Repeat size={14} /> Roz wale {repeats.length}
            </button>
          )}
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} disabled={busy}
            onClick={() => setAssign({ mode: 'add' })}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-4 py-2 text-[13px] font-bold text-white shadow-lg disabled:opacity-60">
            <Plus size={15} /> Kaam Do
          </motion.button>
        </div>
      </motion.div>

      {/* ── 2. Board / Table switch ────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-extrabold text-slate-700">
          {date === todayISO() ? 'Aaj ka kaam' : `${date} ka kaam`}
          <span className="ml-2 text-[12px] font-semibold text-slate-400">— card dabao, poori detail dekho</span>
        </p>
        <div className="glass flex rounded-xl p-1">
          {[['board', 'Board'], ['table', 'Table']].map(([id, label]) => (
            <button key={id} onClick={() => setView(id)}
              className={`rounded-lg px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${view === id
                ? 'bg-white text-brand-600 shadow' : 'text-slate-500 hover:text-slate-800'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── 3a. Board — har team ka apna column ────────────────────────────── */}
      {view === 'board' && (
        <div className={`grid gap-4 ${columnsBoard.length > 1 ? 'lg:grid-cols-2' : ''} ${columnsBoard.length > 2 ? '2xl:grid-cols-3' : ''}`}>
          {columnsBoard.map((col, ci) => {
            const Icon = col.icon
            const done = col.tasks.filter(isSubmitted).length
            const pct = col.tasks.length ? Math.round((done / col.tasks.length) * 100) : 0
            return (
              <motion.section key={col.id || 'other'}
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: ci * 0.07, duration: 0.4 }}
                className="glass-strong depth-1 flex flex-col overflow-hidden rounded-3xl">
                {/* Column header */}
                <div className={`relative overflow-hidden bg-gradient-to-br ${col.grad} p-4 text-white`}>
                  <Icon size={96} strokeWidth={1.2} className="pointer-events-none absolute -right-4 -bottom-6 text-white/15" />
                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {/* Progress ring — kitna kaam submit hua */}
                      <div className="relative grid h-14 w-14 shrink-0 place-items-center">
                        <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                          <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="3.5" />
                          <motion.circle cx="18" cy="18" r="15.5" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round"
                            strokeDasharray="97.4" initial={{ strokeDashoffset: 97.4 }}
                            animate={{ strokeDashoffset: 97.4 * (1 - pct / 100) }} transition={{ duration: 0.8, ease: 'easeOut' }} />
                        </svg>
                        <span className="tnum text-[12.5px] font-extrabold">{pct}%</span>
                      </div>
                      <div>
                        <p className="flex items-center gap-1.5 text-[17px] font-extrabold leading-tight"><Icon size={17} />{col.label}</p>
                        <p className="text-[11.5px] font-semibold text-white/80">{col.sub}</p>
                        <p className="tnum mt-0.5 text-[11.5px] font-bold text-white/90">{done}/{col.tasks.length} kaam submit</p>
                      </div>
                    </div>
                    {col.id && (
                      <motion.button whileTap={{ scale: 0.94 }} disabled={busy}
                        onClick={() => { setTeam(col.id); setAssign({ mode: 'add' }) }}
                        className="flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[12.5px] font-bold text-slate-800 shadow-md disabled:opacity-60">
                        <Plus size={15} /> Kaam Do
                      </motion.button>
                    )}
                  </div>
                  {/* Squad strip — har banda ek avatar; ring = aaj ka haal, click = usi ko kaam do */}
                  {col.members.length > 0 && (
                    <div className="relative mt-4 rounded-2xl bg-black/15 px-3 py-2.5">
                      <div className="flex flex-wrap gap-2.5">
                        {col.members.map((u) => {
                          const ring = u.state === 'done' ? 'ring-[2.5px] ring-emerald-300'
                            : u.state === 'busy' ? 'ring-[2.5px] ring-amber-300'
                            : 'outline-dashed outline-2 outline-offset-2 outline-rose-300'
                          const tip = u.state === 'idle' ? `${u.name} — aaj koi kaam nahi, click karke do`
                            : `${u.name} — ${u.done}/${u.total} submit`
                          const photo = mediaSrc(u.photo || '')
                          return (
                            <motion.button key={u.id} type="button" title={tip} whileHover={{ y: -3, scale: 1.08 }} whileTap={{ scale: 0.92 }}
                              disabled={busy}
                              onClick={() => { setTeam(col.id); setAssign({ mode: 'add', initial: { assignedToId: u.id } }) }}
                              className="group relative flex flex-col items-center gap-1">
                              <span className={`relative grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-white/25 text-[13px] font-extrabold ring-offset-2 ring-offset-transparent ${ring} ${u.state === 'idle' ? 'opacity-70' : ''}`}>
                                {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : String(u.name || '?').charAt(0).toUpperCase()}
                              </span>
                              {u.state === 'busy' && (
                                <span className="tnum absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[9.5px] font-extrabold text-slate-900">
                                  {u.total - u.done}
                                </span>
                              )}
                              {u.state === 'done' && (
                                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-400 text-slate-900"><Check size={10} strokeWidth={3} /></span>
                              )}
                              <span className="max-w-[56px] truncate text-[10px] font-bold text-white/85">{String(u.name || '').split(' ')[0]}</span>
                            </motion.button>
                          )
                        })}
                      </div>
                      <p className="mt-2 flex flex-wrap gap-x-3 text-[10px] font-semibold text-white/70">
                        <span>🟢 kaam pura</span><span>🟠 chal raha</span><span>🔴 kaam nahi mila</span><span className="text-white/90">• avatar dabao → kaam do</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Task cards */}
                <div className="flex-1 space-y-3 p-4">
                  {col.tasks.length === 0 && (
                    <div className="rounded-2xl border-2 border-dashed border-slate-200 py-8 text-center">
                      <p className="text-[13px] font-bold text-slate-400">Is din koi kaam nahi diya</p>
                      {col.id && (
                        <button onClick={() => { setTeam(col.id); setAssign({ mode: 'add' }) }}
                          className="mt-2 text-[12.5px] font-bold text-brand-600 hover:underline">+ Pehla kaam do</button>
                      )}
                    </div>
                  )}
                  {col.tasks.map((r) => {
                    const sub = isSubmitted(r)
                    return (
                      <motion.div key={r.id} role="button" tabIndex={0} layout
                        onClick={() => openView(r)} onKeyDown={(e) => e.key === 'Enter' && openView(r)}
                        whileHover={{ y: -3 }}
                        className="group relative cursor-pointer overflow-hidden rounded-2xl bg-white/80 p-3.5 pl-4 ring-1 ring-slate-200/70 transition-shadow hover:shadow-lg">
                        <span className={`absolute inset-y-0 left-0 w-1.5 ${sub ? 'bg-emerald-500' : r.priority === 'High' ? 'bg-rose-500' : 'bg-brand-500'}`} />
                        <div className="flex items-start justify-between gap-2">
                          <Avatar name={r.assignedTo} sub={r.taskType || r.assignedToRole || 'employee'} photo={photoOf(r)} />
                          <Pill tone={statusTone(r.status)}>{r.status}</Pill>
                        </div>
                        <p className="mt-2.5 line-clamp-2 text-[14.5px] font-extrabold text-slate-800">{r.title}</p>
                        {(r.project || r.module) && (
                          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
                            {r.project && <span className="flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2 py-0.5 text-indigo-600"><FolderGit2 size={12} />{r.project}</span>}
                            {r.module && <span className="flex items-center gap-1 rounded-lg bg-slate-500/10 px-2 py-0.5 text-slate-600"><Boxes size={12} />{r.module}</span>}
                          </p>
                        )}
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                          <span className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-500">
                            <span className="flex items-center gap-1"><Clock size={12} />{timeLabel(r.dueTime)}</span>
                            <Pill tone={priorityTone(r.priority)}>{r.priority}</Pill>
                            {r.points ? <span className="font-extrabold text-amber-600">{r.points} pt</span> : null}
                          </span>
                          <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                            {sub && <ActionBtn icon={Check} label="Review" tone="emerald" onClick={() => setReviewRow(r)} />}
                            <ActionBtn icon={Pencil} label="" tone="sky" onClick={() => setAssign({ mode: 'edit', initial: r })} />
                            <ActionBtn icon={Trash2} label="" tone="roseSoft" onClick={() => removeTask(r)} />
                          </span>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>

              </motion.section>
            )
          })}
        </div>
      )}

      {/* ── 3b. Table — purana list view (export ke saath) ──────────────────── */}
      {view === 'table' && (
        <>
          <Toolbar
            title={`Team ka Kaam — ${date}`}
            search={search}
            setSearch={setSearch}
            placeholder="Employee, kaam ya status dhoondo…"
            addLabel="⬇ Export CSV"
            onAdd={() => exportCSV(`team-daily-work-${date}`, rows, EXPORT_COLS)}
          />
          <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1400}
            emptyText={loading ? 'Load ho raha hai…' : 'Is din ka koi kaam assign nahi hua'} />
        </>
      )}

      <AssignTaskModal
        open={!!assign}
        mode={assign?.mode || 'add'}
        initial={assign?.initial}
        users={assign?.mode === 'edit' ? targets : modalUsers}
        defaultDate={date}
        recentTitles={recentTitles}
        team={team || (canSwitchTeam ? '' : subRole)}
        projects={uniq(data.map((r) => r.project))}
        modules={uniq(data.map((r) => r.module))}
        onSave={saveAssign}
        onPhotoChange={savePhoto}
        onPhotoError={(m) => toast(m, 'error')}
        onClose={() => { setAssign(null); if (canSwitchTeam) setTeam('') }}
      />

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
