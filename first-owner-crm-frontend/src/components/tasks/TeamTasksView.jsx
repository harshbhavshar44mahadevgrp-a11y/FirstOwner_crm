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
  Pencil, Trash2, Repeat, UserX, BadgeCheck, Users, Plus, Award, Code2, Briefcase, FolderGit2, Boxes,
} from 'lucide-react'
import StatCards from '../staff/StatCards'
import StaffTable from '../staff/StaffTable'
import DetailModal from '../staff/DetailModal'
import FormModal from '../ui/FormModal'
import Select from '../ui/Select'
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
  const [emp, setEmp] = useState('')          // employee filter
  const [search, setSearch] = useState('')
  const [assign, setAssign] = useState(null)  // { mode, initial? }
  const [reviewRow, setReviewRow] = useState(null)
  const [detail, setDetail] = useState(null)
  const [busy, setBusy] = useState(false)

  const targets = useMemo(
    () => assignableUsers(users, roleId, currentUser).filter(inTeam),
    [users, roleId, currentUser, inTeam],
  )

  // CTO / BDM ko sirf apni team ke task; Super Admin chuni hui team ke
  const data = useMemo(() => (allRows || [])
    .filter((r) => inTeam({ id: r.assignedToId, name: r.assignedTo }))
    .map(decorateTask), [allRows, inTeam])
  const dayRows = useMemo(() => data.filter((r) => r.date === date), [data, date])

  // Team card ke number — chuni hui team se alag, dono team ke hamesha
  const teamSummary = useMemo(() => {
    const all = assignableUsers(users, roleId, currentUser)
    const day = (allRows || []).map(decorateTask).filter((r) => r.date === date)
    return Object.fromEntries(TEAM_TABS.map((t) => {
      const tasks = day.filter((r) => teamOf({ id: r.assignedToId, name: r.assignedTo }) === t.id)
      return [t.id, {
        people: all.filter((u) => teamOf(u) === t.id).length,
        total: tasks.length,
        done: tasks.filter(isSubmitted).length,
      }]
    }))
  }, [users, roleId, currentUser, allRows, date, teamOf])

  const rows = useMemo(() => {
    let list = dayRows
    if (emp) list = list.filter((r) => r.assignedTo === emp)
    const q = search.trim().toLowerCase()
    if (q) list = list.filter((r) =>
      `${r.assignedTo} ${r.title} ${r.details || ''} ${r.status} ${r.priority} ${r.workDone || ''}`.toLowerCase().includes(q))
    return [...list].sort((a, b) => String(a.assignedTo || '').localeCompare(String(b.assignedTo || '')))
  }, [dayRows, emp, search])

  const stats = useMemo(() => taskStats(dayRows), [dayRows])
  const cards = [
    { id: 'total',   label: 'Assign Kiya (is din)', value: stats.total,
      icon: ListTodo, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
    { id: 'done',    label: 'Submit Ho Gaya', value: stats.submitted,
      icon: CheckCircle2, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.32)' },
    { id: 'pending', label: 'Abhi Baaki', value: stats.pending,
      icon: Clock, grad: 'from-amber-500 to-orange-500', glow: 'rgba(179,154,99,0.32)' },
    { id: 'review',  label: 'Review Pending', value: stats.reviewPending,
      icon: AlertTriangle, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.32)' },
    { id: 'points',  label: 'Point (mile / diye)', value: `${stats.pointsEarned}/${stats.points}`,
      icon: Award, grad: 'from-amber-500 to-orange-500', glow: 'rgba(179,154,99,0.32)' },
  ]

  useEffect(() => {
    setExporter(() => exportCSV(`team-daily-work-${date}`, rows, EXPORT_COLS))
  }, [rows, date, setExporter])

  /* Har employee ka is din ka score — chips */
  const perEmployee = useMemo(() => {
    const map = new Map()
    dayRows.forEach((r) => {
      const k = r.assignedTo || '—'
      const rec = map.get(k) || { name: k, total: 0, done: 0, late: 0, points: 0, earned: 0 }
      rec.total += 1
      if (isSubmitted(r)) rec.done += 1
      if (r.late) rec.late += 1
      rec.points += Number(r.points) || 0
      if (r.status === 'Approved') rec.earned += Number(r.points) || 0
      map.set(k, rec)
    })
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [dayRows])

  /* Jinko is din koi kaam mila hi nahi */
  const noWork = useMemo(
    () => targets.filter((u) => !dayRows.some((r) => String(r.assignedToId) === String(u.id) || r.assignedTo === u.name)),
    [targets, dayRows],
  )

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
      {/* ── Pehle team chuno: Tech (CTO) ya Sales (BDE / BDM) ─────────────────── */}
      {canSwitchTeam && (
        <div className="space-y-3">
          <div className="grid gap-4 md:grid-cols-2">
            {TEAM_TABS.map((t, i) => {
              const s = teamSummary[t.id]
              const on = team === t.id
              const Icon = t.icon
              return (
                <motion.div key={t.id}
                  initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08, duration: 0.4 }}
                  whileHover={{ y: -4 }}
                  onClick={() => { setTeam(on ? '' : t.id); setEmp('') }}
                  className={`relative cursor-pointer overflow-hidden rounded-3xl p-5 transition-shadow ${on
                    ? `bg-gradient-to-br ${t.grad} text-white shadow-2xl ring-4 ring-white/70`
                    : 'glass-strong depth-1 text-slate-700 hover:shadow-xl'}`}>
                  <Icon size={120} strokeWidth={1.2}
                    className={`pointer-events-none absolute -right-6 -bottom-8 ${on ? 'text-white/15' : 'text-slate-300/40'}`} />
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`grid h-12 w-12 place-items-center rounded-2xl ${on ? 'bg-white/20' : `bg-gradient-to-br ${t.grad} text-white shadow-lg`}`}>
                        <Icon size={22} />
                      </div>
                      <div>
                        <p className="text-[18px] font-extrabold leading-tight">{t.label}</p>
                        <p className={`text-[12px] font-semibold ${on ? 'text-white/80' : 'text-slate-400'}`}>{t.sub}</p>
                      </div>
                    </div>
                    {on && <span className="rounded-full bg-white/25 px-3 py-1 text-[11px] font-bold">✓ Selected</span>}
                  </div>

                  <div className="relative mt-5 grid grid-cols-4 gap-2 text-center">
                    {[['Log', s.people], ['Assign', s.total], ['Submit', s.done], ['Baaki', s.total - s.done]].map(([k, v]) => (
                      <div key={k} className={`rounded-2xl py-2 ${on ? 'bg-white/15' : 'bg-white/60'}`}>
                        <p className="text-[20px] font-extrabold leading-none">{v}</p>
                        <p className={`mt-1 text-[10.5px] font-bold uppercase tracking-wider ${on ? 'text-white/75' : 'text-slate-400'}`}>{k}</p>
                      </div>
                    ))}
                  </div>

                  <div className="relative mt-4 flex items-center justify-between gap-3">
                    <div className={`h-2 flex-1 overflow-hidden rounded-full ${on ? 'bg-white/25' : 'bg-slate-200'}`}>
                      <div className={`h-full rounded-full ${on ? 'bg-white' : `bg-gradient-to-r ${t.grad}`}`}
                        style={{ width: `${s.total ? Math.round((s.done / s.total) * 100) : 0}%` }} />
                    </div>
                    <button disabled={busy}
                      onClick={(e) => { e.stopPropagation(); setTeam(t.id); setEmp(''); setAssign({ mode: 'add' }) }}
                      className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12.5px] font-bold shadow-md disabled:opacity-60 ${on
                        ? 'bg-white text-slate-800' : `bg-gradient-to-r ${t.grad} text-white`}`}>
                      <Plus size={15} /> Kaam Assign
                    </button>
                  </div>
                </motion.div>
              )
            })}
          </div>
          {team && (
            <button onClick={() => { setTeam(''); setEmp('') }}
              className="glass rounded-xl px-3 py-1.5 text-[12px] font-bold text-slate-500 hover:text-slate-800">
              ← Poori company dekho
            </button>
          )}
        </div>
      )}

      <StatCards cards={cards} />

      {/* ── Date + filters ──────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="glass-strong glass-sheen depth-1 space-y-4 rounded-3xl p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <CalendarDays size={17} className="text-brand-500" />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="field rounded-xl px-3 py-2 text-[13px] font-bold text-slate-700 focus:outline-none" />
            <button onClick={() => setDate(todayISO())}
              className="glass rounded-xl px-3 py-2 text-[12px] font-bold text-brand-600">Aaj</button>
            <div className="min-w-[190px]">
              <Select
                value={emp} onChange={(e) => setEmp(e.target.value)} ariaLabel="Employee filter"
                options={[{ value: '', label: 'Saare log' }, ...targets.map((u) => ({ value: u.name, label: u.name }))]}
                className="field rounded-xl px-3 py-2 text-[13px] font-bold text-slate-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {repeats.length > 0 && (
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} disabled={busy} onClick={runRepeats}
                className="glass flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-brand-600 disabled:opacity-50">
                <Repeat size={15} /> Roz wale {repeats.length} kaam banao
              </motion.button>
            )}
            <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.96 }} disabled={busy}
              onClick={() => setAssign({ mode: 'add' })}
              className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg disabled:opacity-60"
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
              <Plus size={16} /> Naya Kaam Assign
            </motion.button>
          </div>
        </div>

        {/* Per-employee score chips */}
        <div className="flex flex-wrap items-center gap-2 border-t border-white/50 pt-3.5">
          <span className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-400">
            <Users size={13} /> Is din ka score
          </span>
          {perEmployee.length === 0 && (
            <span className="text-[12px] font-semibold text-slate-400">Is din kisi ko kaam assign nahi hua</span>
          )}
          {perEmployee.map((p) => {
            const all = p.total > 0 && p.done === p.total
            return (
              <span key={p.name}
                className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold ring-1 ${
                  all ? 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/25'
                      : 'bg-amber-500/10 text-amber-600 ring-amber-500/25'}`}>
                {p.name} <span className="tnum font-extrabold">{p.done}/{p.total}</span>
                {p.points ? (
                  <span className="tnum ml-1 font-medium opacity-80" title="Approve hue point / kul point">
                    • {p.earned}/{p.points} pt
                  </span>
                ) : null}
                {p.late ? <span className="ml-1 font-medium opacity-80">• {p.late} late</span> : null}
              </span>
            )
          })}
          {noWork.length > 0 && (
            <>
              <span className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-rose-500">
                <UserX size={13} /> Kaam nahi mila
              </span>
              {noWork.map((u) => (
                <span key={u.id} className="rounded-full bg-rose-500/10 px-2.5 py-1 text-[11.5px] font-bold text-rose-600 ring-1 ring-rose-500/25">
                  {u.name}
                </span>
              ))}
            </>
          )}
          {perEmployee.length > 0 && noWork.length === 0 && stats.pending === 0 && (
            <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1.5 text-[11.5px] font-bold text-emerald-600 ring-1 ring-emerald-500/25">
              <BadgeCheck size={13} /> Sabka kaam submit ho gaya
            </span>
          )}
        </div>
      </motion.div>

      {/* ── Har assign hue kaam ka card — click → poori detail ─────────────── */}
      {rows.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r, i) => {
            const done = isSubmitted(r)
            return (
              <motion.button key={r.id} type="button" onClick={() => openView(r)}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.35 }}
                whileHover={{ y: -4 }}
                className="glass-strong depth-1 group relative overflow-hidden rounded-3xl p-4 text-left transition-shadow hover:shadow-xl">
                <span className={`absolute inset-y-0 left-0 w-1.5 ${done ? 'bg-emerald-500' : r.priority === 'High' ? 'bg-rose-500' : 'bg-brand-500'}`} />
                <div className="flex items-center justify-between gap-2 pl-1">
                  <Avatar name={r.assignedTo} sub={r.assignedToRole || 'employee'} photo={photoOf(r)} />
                  <Pill tone={statusTone(r.status)}>{r.status}</Pill>
                </div>

                <p className="mt-3 line-clamp-2 pl-1 text-[15px] font-extrabold text-slate-800">{r.title}</p>

                {(r.project || r.module) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 pl-1">
                    {r.project && (
                      <span className="flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2 py-1 text-[11.5px] font-bold text-indigo-600">
                        <FolderGit2 size={12} /> {r.project}
                      </span>
                    )}
                    {r.module && (
                      <span className="flex items-center gap-1 rounded-lg bg-slate-500/10 px-2 py-1 text-[11.5px] font-bold text-slate-600">
                        <Boxes size={12} /> {r.module}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-1">
                  {r.taskType && <Pill tone={taskTypeTone(r.taskType)}>{r.taskType}</Pill>}
                  <Pill tone={priorityTone(r.priority)}>{r.priority}</Pill>
                  {r.points ? <span className="rounded-lg bg-amber-500/12 px-2 py-0.5 text-[11px] font-extrabold text-amber-600">{r.points} pt</span> : null}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 pl-1 text-[11.5px] font-semibold text-slate-500">
                  <span className="flex items-center gap-1"><Clock size={12} /> {timeLabel(r.dueTime)} tak</span>
                  <span>{done ? `✓ ${r.submittedTime || 'Submit'}` : `${r.progress || 0}%`}</span>
                  <span className="font-bold text-brand-600 opacity-0 transition-opacity group-hover:opacity-100">Detail →</span>
                </div>
              </motion.button>
            )
          })}
        </div>
      )}

      <Toolbar
        title={`Team ka Kaam — ${date}`}
        search={search}
        setSearch={setSearch}
        placeholder="Employee, kaam ya status dhoondo…"
        addLabel="⬇ Export CSV"
        onAdd={() => exportCSV(`team-daily-work-${date}`, rows, EXPORT_COLS)}
        note={`Kaam assign karte hi us employee ko notification chali jaati hai aur uske "Mera Kaam" page pe dikhne lagta hai. Shaam ko submit karte hi wapas aapko (Admin + Super-Admin dono ko) poori detail mil jaati hai — kya kiya, kitne ghante lage, koi rukawat. Default deadline ${timeLabel(TASK_DUE_DEFAULT)} hai.`}
      />

      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1400}
        emptyText={loading ? 'Load ho raha hai…' : 'Is din ka koi kaam assign nahi hua'} />

      <AssignTaskModal
        open={!!assign}
        mode={assign?.mode || 'add'}
        initial={assign?.initial}
        users={targets}
        defaultDate={date}
        recentTitles={recentTitles}
        team={team || (canSwitchTeam ? '' : subRole)}
        projects={uniq(data.map((r) => r.project))}
        modules={uniq(data.map((r) => r.module))}
        onSave={saveAssign}
        onPhotoChange={savePhoto}
        onPhotoError={(m) => toast(m, 'error')}
        onClose={() => setAssign(null)}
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
