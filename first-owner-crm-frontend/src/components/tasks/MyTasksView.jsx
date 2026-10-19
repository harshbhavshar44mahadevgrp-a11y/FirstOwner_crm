// ─────────────────────────────────────────────────────────────────────────────
// MyTasksView.jsx — "Mera Aaj ka Kaam"  [NEW]
//
// Employee AUR admin dono ko yahi tab dikhta hai — jo bhi kaam unke naam par
// assign hua hai wo roz yahan aa jaata hai.
//
//   • Upar aaj ke kaam ke bade card — kya karna hai, kab tak, kitni priority.
//   • "Kaam Shuru Karo" → status In Progress (admin ko live dikh jaata hai).
//   • Shaam ko "Submit Karo" → kya kiya, kitne ghante, koi rukawat. Due time ke
//     baad diya to Late mark hota hai (time server ke stamp se aata hai).
//   • Submit hote hi Admin + Super-Admin ko notification + poori detail.
//   • Admin ka Approve / Rework note wapas isi card pe dikhta hai.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  ListTodo, CheckCircle2, Clock, AlertTriangle, Send, RotateCcw, Play,
  CalendarDays, Eye, MessageSquare, Flag, Timer, Award, Tag,
} from 'lucide-react'
import StatCards from '../staff/StatCards'
import StaffTable from '../staff/StaffTable'
import DetailModal from '../staff/DetailModal'
import FormModal from '../ui/FormModal'
import { Toolbar, Pill, ActionBtn } from '../staff/ui'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useCrmUI } from '../../context/CrmUI'
import { useAuth } from '../../context/Auth'
import { exportCSV } from '../../lib/exportCSV'
import {
  decorateTask, taskStats, taskState, STATE_META, priorityTone, statusTone,
  isSubmitted, taskTypeTone, todayISO, timeLabel, TASK_DUE_DEFAULT, isTechType,
} from '../../lib/dailyTaskRules'

const GRID = 'grid-cols-[1.5fr_0.8fr_0.7fr_0.5fr_0.8fr_0.8fr_0.9fr_0.8fr]'

/* Submit form — kaam khatam hone par */
const SUBMIT_FIELDS = [
  { key: 'workDone', label: 'Kya kaam kiya (detail me)', type: 'textarea', full: true,
    placeholder: 'Point-wise likho — kitna complete hua, kaunse client / task, kya result mila…' },
  { key: 'hoursSpent', label: 'Kitne ghante lage', type: 'number' },
  { key: 'blockers', label: 'Koi rukawat / help chahiye', type: 'text' },
]

/* Tech kaam (project diya ho ya Coding type) — GitHub tak ki poori detail */
const TECH_FIELDS = [
  { key: 'moduleDone', label: 'Kaunse module / page pe kaam kiya', type: 'text', full: true,
    placeholder: 'Jaise — Login page, Invoice PDF, Leads filter' },
  { key: 'githubPushed', label: 'GitHub pe push kiya?', type: 'select', options: ['Haan', 'Nahi'] },
  { key: 'branch', label: 'Branch', type: 'text', placeholder: 'main / feature-xyz' },
  { key: 'commitLink', label: 'Commit / PR link', type: 'url', full: true,
    placeholder: 'https://github.com/…/commit/…' },
  { key: 'tomorrowPlan', label: 'Kal kya karoge', type: 'textarea', full: true,
    placeholder: 'Agla step — kaunsa module, kya bacha hai' },
]
const TECH_KEYS = TECH_FIELDS.map((f) => f.key)
const isTechTask = (r) => !!(r && (r.project || r.module || r.repoUrl || isTechType(r.taskType)))

/* Details me project / GitHub ki lines — har view me same */
export const techDetailItems = (r) => (isTechTask(r) ? [
  { label: 'Project', value: r.project || '—' },
  { label: 'Module', value: r.module || '—' },
  { label: 'Repo', value: r.repoUrl || '—', full: true },
  { label: 'Module pe kaam kiya', value: r.moduleDone || '—', full: true },
  { label: 'GitHub Push', value: r.githubPushed || '—' },
  { label: 'Branch', value: r.branch || '—' },
  { label: 'Commit / PR', value: r.commitLink || '—', full: true },
  { label: 'Kal ka Plan', value: r.tomorrowPlan || '—', full: true },
] : [])

const EXPORT_COLS = [
  { key: 'date', label: 'Date' },
  { key: 'title', label: 'Kaam' },
  { key: 'taskType', label: 'Kaam ka Type' },
  { key: 'points', label: 'Point' },
  { key: 'priority', label: 'Priority' },
  { key: 'dueTime', label: 'Due Time' },
  { key: 'status', label: 'Status' },
  { key: 'submittedTime', label: 'Submitted At' },
  { key: 'lateText', label: 'On Time / Late' },
  { key: 'hoursSpent', label: 'Hours' },
  { key: 'workDone', label: 'Kya Kiya' },
  { key: 'blockers', label: 'Blockers' },
  { key: 'review', label: 'Admin Review' },
  { key: 'reviewNote', label: 'Admin Note' },
  { key: 'assignedBy', label: 'Assign By' },
]

const norm = (v) => String(v || '').trim().toLowerCase()

const CARD_TONE = {
  approved:         { ring: 'ring-emerald-500/30', bg: 'bg-emerald-500/10', text: 'text-emerald-600' },
  submitted:        { ring: 'ring-emerald-500/30', bg: 'bg-emerald-500/10', text: 'text-emerald-600' },
  'late-submitted': { ring: 'ring-amber-500/30',   bg: 'bg-amber-500/10',   text: 'text-amber-600' },
  rework:           { ring: 'ring-rose-500/30',    bg: 'bg-rose-500/10',    text: 'text-rose-600' },
  overdue:          { ring: 'ring-rose-500/30',    bg: 'bg-rose-500/10',    text: 'text-rose-600' },
  working:          { ring: 'ring-sky-500/30',     bg: 'bg-sky-500/10',     text: 'text-sky-600' },
  open:             { ring: 'ring-brand-500/25',   bg: 'bg-brand-500/8',    text: 'text-brand-600' },
}

export default function MyTasksView() {
  const { toast, setExporter } = useCrmUI()
  const { rows: allRows, update, loading } = useCrmCollection('daily_tasks')
  const { currentUser } = useAuth()

  const [search, setSearch] = useState('')
  const [submitFor, setSubmitFor] = useState(null)
  const [detail, setDetail] = useState(null)

  /* Sirf mere naam ka kaam — id se match (naam badal jaye to bhi chale),
     purani rows ke liye naam bhi dekh lete hain. */
  const mine = useMemo(() => {
    const myId = String(currentUser?.id || '')
    const myName = norm(currentUser?.name)
    return (allRows || [])
      .filter((r) => (r.assignedToId ? String(r.assignedToId) === myId : norm(r.assignedTo) === myName))
      .map(decorateTask)
  }, [allRows, currentUser])

  const today = todayISO()
  const todayTasks = useMemo(
    () => mine.filter((r) => r.date === today)
      .sort((a, b) => (a.dueTime || '').localeCompare(b.dueTime || '')),
    [mine, today],
  )

  // Purane din ka kaam jo abhi tak submit nahi hua — chhup na jaye
  const carryOver = useMemo(
    () => mine.filter((r) => r.date < today && !isSubmitted(r))
      .sort((a, b) => String(b.date).localeCompare(String(a.date))),
    [mine, today],
  )

  const openCards = useMemo(() => [...carryOver, ...todayTasks], [carryOver, todayTasks])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = [...mine].sort((a, b) => String(b.date).localeCompare(String(a.date)))
    if (!q) return list
    return list.filter((r) =>
      `${r.title} ${r.details || ''} ${r.date} ${r.status} ${r.priority} ${r.assignedBy || ''}`.toLowerCase().includes(q))
  }, [mine, search])

  const stats = useMemo(() => taskStats(todayTasks), [todayTasks])
  const cards = [
    { id: 'total',   label: 'Aaj ka Kaam', value: stats.total,
      icon: ListTodo, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
    { id: 'done',    label: 'Submit Ho Gaya', value: stats.submitted,
      icon: CheckCircle2, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.32)' },
    { id: 'pending', label: 'Abhi Baaki', value: stats.pending,
      icon: Clock, grad: 'from-amber-500 to-orange-500', glow: 'rgba(179,154,99,0.32)' },
    { id: 'overdue', label: 'Overdue / Rework', value: stats.overdue + stats.rework + carryOver.length,
      icon: AlertTriangle, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.32)' },
    { id: 'points', label: 'Mere Point (aaj)', value: `${stats.pointsEarned}/${stats.points}`,
      icon: Award, grad: 'from-amber-500 to-orange-500', glow: 'rgba(179,154,99,0.32)' },
  ]

  useEffect(() => {
    setExporter(() => exportCSV('my-daily-work', rows, EXPORT_COLS))
  }, [rows, setExporter])

  /* ---- actions ---- */
  const startTask = async (row) => {
    try {
      await update(row.id, { status: 'In Progress', startedAt: new Date().toISOString(), progress: Math.max(Number(row.progress) || 0, 10) })
      toast('Kaam shuru — admin ko dikh gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const setProgress = async (row, pct) => {
    try {
      await update(row.id, { progress: pct, status: row.status === 'Pending' ? 'In Progress' : row.status })
      toast(`Progress ${pct}%`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const saveSubmit = async (v) => {
    const row = submitFor
    if (!String(v.workDone || '').trim()) return toast('Pehle likho ki kya kaam kiya', 'error')
    try {
      const already = isSubmitted(row)
      const payload = {
        workDone: String(v.workDone).trim(),
        hoursSpent: Number(v.hoursSpent) || 0,
        blockers: String(v.blockers || '').trim(),
        ...(isTechTask(row) ? Object.fromEntries(TECH_KEYS.map((k) => [k, String(v[k] || '').trim()])) : {}),
        progress: 100,
        status: 'Submitted',
        review: 'Pending',
        reviewNote: '',
      }
      if (already) {
        // Dobara likha to server pehla submit-stamp waisa hi rakhta hai —
        // late/on-time edit kar ke badla nahi ja sakta.
        await update(row.id, { ...payload, editedAt: new Date().toISOString() })
        toast('Submission update ho gaya', 'success')
      } else {
        // submittedAt / submittedTime / late — teeno SERVER stamp karta hai.
        const saved = await update(row.id, payload)
        toast(saved?.late ? 'Submit ho gaya (Late mark hua)' : 'Submit ho gaya — admin ko chala gaya',
          saved?.late ? 'warn' : 'success')
      }
      setSubmitFor(null)
    } catch (e) { toast(e.message, 'error') }
  }

  const openView = (r) => setDetail({
    title: r.title,
    subtitle: `${r.date} • ${timeLabel(r.dueTime)} tak • ${r.priority} priority`,
    items: [
      { label: 'Details', value: r.details || '—', full: true },
      { label: 'Kaam ka Type', value: r.taskType || '—' },
      { label: 'Point', value: r.points ? `${r.points} pt ${r.status === 'Approved' ? '(mil gaye)' : '(Approve hone par milenge)'}` : '—' },
      { label: 'Assign By', value: r.assignedBy || '—' },
      { label: 'Status', value: r.status },
      { label: 'Submitted At', value: r.submittedTime ? `${r.submittedTime} (${r.lateText})` : 'Abhi nahi' },
      { label: 'Hours', value: r.hoursSpent ? `${r.hoursSpent} h` : '—' },
      { label: 'Kya Kiya', value: r.workDone || '—', full: true },
      { label: 'Blockers', value: r.blockers || '—', full: true },
      ...techDetailItems(r),
      { label: 'Admin Review', value: r.review },
      { label: 'Admin Note', value: r.reviewNote || '—', full: true },
    ],
  })

  const columns = [
    { key: 'title', label: 'Kaam', render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-slate-800" title={r.title}>{r.title}</p>
          <span className="mt-0.5 flex items-center gap-1.5">
            {r.taskType && <Pill tone={taskTypeTone(r.taskType)}>{r.taskType}</Pill>}
            <span className="text-[10.5px] font-semibold text-slate-400">{r.assignedBy ? `by ${r.assignedBy}` : '—'}</span>
          </span>
        </div>
      ) },
    { key: 'date', label: 'Date', render: (r) => (
        <span className="flex items-center gap-1.5 text-slate-500">
          <CalendarDays size={12} className="text-slate-400" />
          <span className="tnum text-[12px] font-semibold">{r.date}</span>
        </span>
      ) },
    { key: 'priority', label: 'Priority', align: 'center', render: (r) => <Pill tone={priorityTone(r.priority)}>{r.priority}</Pill> },
    { key: 'points', label: 'Point', align: 'center', render: (r) => (
        r.points ? (
          <span className={`tnum inline-flex rounded-lg px-2 py-0.5 text-[12px] font-extrabold ${
            r.status === 'Approved' ? 'bg-emerald-500/12 text-emerald-600' : 'bg-amber-500/12 text-amber-600'
          }`} title={r.status === 'Approved' ? 'Mil gaye' : 'Approve hone par milenge'}>
            {r.points}
          </span>
        ) : <span className="text-[12px] font-semibold text-slate-400">—</span>
      ) },
    { key: 'status', label: 'Status', align: 'center', render: (r) => <Pill tone={statusTone(r.status)}>{r.status}</Pill> },
    { key: 'submittedTime', label: 'Submitted', align: 'center', render: (r) => (
        <span className="tnum text-[12.5px] font-semibold text-slate-600">{r.submittedTime || '—'}</span>
      ) },
    { key: 'lateText', label: 'On Time', align: 'center', render: (r) => (
        isSubmitted(r) ? <Pill tone={r.late ? 'amber' : 'emerald'}>{r.lateText}</Pill> : <span className="text-[12px] font-semibold text-slate-400">—</span>
      ) },
    { key: 'action', label: 'Action', align: 'right', render: (r) => (
        <div className="flex justify-end gap-1">
          <ActionBtn icon={Eye} label="View" tone="brand" onClick={() => openView(r)} />
          <ActionBtn icon={isSubmitted(r) ? RotateCcw : Send} label={isSubmitted(r) ? 'Edit' : 'Submit'} tone="emerald"
            onClick={() => setSubmitFor(r)} />
        </div>
      ) },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />

      {/* ── Aaj ke kaam ke card ─────────────────────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        {openCards.map((r, i) => {
          const state = taskState(r)
          const meta = STATE_META[state] || STATE_META.open
          const tone = CARD_TONE[state] || CARD_TONE.open
          const done = isSubmitted(r)
          const isOld = r.date < today

          return (
            <motion.div key={r.id}
              initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: Math.min(i * 0.06, 0.4) }}
              className={`glass-strong glass-sheen depth-1 flex flex-col rounded-3xl p-5 ring-1 ${tone.ring}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
                    <ListTodo size={20} strokeWidth={2.1} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-extrabold leading-tight tracking-tight text-slate-800">{r.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-semibold text-slate-500">
                      {r.taskType ? <span className="flex items-center gap-1"><Tag size={11} />{r.taskType}</span> : null}
                      <span className="flex items-center gap-1"><Clock size={11} />{timeLabel(r.dueTime)} tak</span>
                      <span className="flex items-center gap-1"><Flag size={11} />{r.priority}</span>
                      {r.estHours ? <span className="flex items-center gap-1"><Timer size={11} />~{r.estHours} h</span> : null}
                      {r.points ? (
                        <span className={`flex items-center gap-1 rounded-full px-1.5 py-0.5 font-bold ${
                          r.status === 'Approved' ? 'bg-emerald-500/12 text-emerald-600' : 'bg-amber-500/12 text-amber-600'
                        }`} title={r.status === 'Approved' ? 'Ye point mil gaye' : 'Approve hone par milenge'}>
                          <Award size={11} />{r.points} pt
                        </span>
                      ) : null}
                      {r.assignedBy ? <span>• {r.assignedBy}</span> : null}
                    </p>
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-bold ${tone.bg} ${tone.text}`}>
                  {meta.pill}
                </span>
              </div>

              {isOld && (
                <p className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-rose-500/10 px-2.5 py-1.5 text-[11.5px] font-bold text-rose-600">
                  <AlertTriangle size={12} /> {r.date} ka kaam abhi tak pending hai
                </p>
              )}

              {r.details && (
                <p className="mt-3 whitespace-pre-line rounded-2xl border border-slate-200/70 bg-white/50 p-3 text-[12.5px] font-medium text-slate-600">
                  {r.details}
                </p>
              )}

              <p className={`mt-3 text-[12px] font-semibold ${tone.text}`}>{meta.label}</p>



              {/* Submitted summary */}
              {done && (
                <div className="mt-3 rounded-2xl border border-slate-200/70 bg-white/50 p-3">
                  <p className="line-clamp-3 whitespace-pre-line text-[12.5px] font-semibold text-slate-700">{r.workDone}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-400">
                    <Clock size={11} /> {r.submittedTime || '—'}
                    {r.hoursSpent ? ` • ${r.hoursSpent} h` : ''}
                    {' • '}Review:
                    <span className={`font-bold ${r.review === 'Approved' ? 'text-emerald-600' : r.review === 'Rework' ? 'text-rose-600' : 'text-amber-600'}`}>
                      {r.review}
                    </span>
                  </p>
                  {r.reviewNote && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-brand-500/8 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-600">
                      <MessageSquare size={12} className="mt-0.5 shrink-0 text-brand-500" />
                      <span><b className="text-slate-700">Admin:</b> {r.reviewNote}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="mt-auto flex gap-2 pt-4">
                {!done && r.status === 'Pending' && (
                  <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={() => startTask(r)}
                    className="glass flex flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-brand-600">
                    <Play size={15} /> Kaam Shuru Karo
                  </motion.button>
                )}
                <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={() => setSubmitFor(r)}
                  className={`shine flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-[13px] font-bold text-white shadow-lg ${
                    done ? 'bg-gradient-to-r from-slate-500 to-slate-600' : 'bg-gradient-to-r from-emerald-500 to-teal-500'}`}>
                  {done ? <><RotateCcw size={15} /> Submission Badlo</> : <><Send size={15} /> Kaam Submit Karo</>}
                </motion.button>
              </div>
            </motion.div>
          )
        })}

        {!loading && openCards.length === 0 && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            className="glass-strong glass-sheen depth-1 col-span-full flex flex-col items-center gap-2 rounded-3xl px-6 py-12 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-3xl bg-emerald-500/12 text-emerald-600">
              <CheckCircle2 size={26} />
            </div>
            <p className="text-[15px] font-extrabold text-slate-700">Aaj ke liye koi kaam assign nahi hua</p>
            <p className="text-[12.5px] font-medium text-slate-500">
              Admin jaise hi kaam dega, wo yahan turant dikh jayega (bell pe notification bhi aayegi).
            </p>
          </motion.div>
        )}
      </div>

      {/* ── History ─────────────────────────────────────────────────────────── */}
      <Toolbar
        title="Mera Poora Kaam History"
        search={search}
        setSearch={setSearch}
        placeholder="Kaam, date ya status dhoondo…"
        addLabel="⬇ Export CSV"
        onAdd={() => exportCSV('my-daily-work', rows, EXPORT_COLS)}
        note={`Har din ka kaam admin assign karta hai. Shaam ${timeLabel(TASK_DUE_DEFAULT)} tak (ya jo due time diya ho) submit karna hota hai — uske baad "Late" mark hota hai. Submit karte hi detail Admin aur Super-Admin dono ko chali jaati hai.`}
      />

      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1260}
        emptyText={loading ? 'Load ho raha hai…' : 'Abhi tak koi kaam assign nahi hua'} />

      <FormModal
        open={!!submitFor}
        title={isSubmitted(submitFor || {}) ? 'Submission Badlo' : 'Kaam Submit Karo'}
        subtitle={submitFor ? `${submitFor.title} • ${submitFor.date} • ${timeLabel(submitFor.dueTime)} tak` : ''}
        fields={isTechTask(submitFor) ? [...SUBMIT_FIELDS, ...TECH_FIELDS] : SUBMIT_FIELDS}
        initial={submitFor ? {
          workDone: submitFor.workDone || '',
          hoursSpent: submitFor.hoursSpent || '',
          blockers: submitFor.blockers || '',
          moduleDone: submitFor.moduleDone || submitFor.module || '',
          githubPushed: submitFor.githubPushed || 'Haan',
          branch: submitFor.branch || '',
          commitLink: submitFor.commitLink || '',
          tomorrowPlan: submitFor.tomorrowPlan || '',
        } : {}}
        saveLabel={isSubmitted(submitFor || {}) ? 'Save Changes' : 'Submit Karo'}
        onSave={saveSubmit}
        onClose={() => setSubmitFor(null)}
      />

      <DetailModal open={!!detail} {...(detail || {})} onClose={() => setDetail(null)} />
    </motion.div>
  )
}
