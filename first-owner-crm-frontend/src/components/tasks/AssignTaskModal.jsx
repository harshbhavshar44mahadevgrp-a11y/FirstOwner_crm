// ─────────────────────────────────────────────────────────────────────────────
// AssignTaskModal.jsx — "Roz ka kaam assign karo"
//
// DO MODE (naya kaam assign karte waqt):
//
//   1) SABKO EK HI KAAM — ek title likho, bada "SABKO" button dabao, Assign.
//   2) HAR EK KO ALAG KAAM — employee pe click karo to uska APNA PAGE khulta
//      hai: hero me naam + role, phir numbered step —
//         01 kaam kya hai   02 kis type ka   03 point   04 priority
//         05 kitna time     06 details       + live preview
//      Wapas aane par us bande ki row par poora summary chip dikhta hai.
//
// ── DESIGN NOTE ──────────────────────────────────────────────────────────────
// App ka theme jaan-bujh kar SINGLE-HUE hai (index.css me emerald/teal/sky/
// violet/indigo sab ek hi steel-blue par map hain). Asli alag rang sirf amber,
// rose aur slate bachte hain. Isliye yahan farq RANG se nahi banaya —
//   • har task type ka apna ICON        (rang ke bina pehchaan)
//   • numbered section cards + depth    (parat dar parat, flat nahi)
//   • teen accent zone: blue = chunav, amber = point, rose = high priority
//   • motion — chip dabane par spring, page slide
// Form fields `.field-dark` use karte hain (`.field` white surfaces ke liye hai
// aur dark modal me safed dhabbe jaisa lagta tha).
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X, Check, Users, CalendarDays, Clock, Flag, Repeat, ListTodo, Search,
  ChevronDown, ChevronLeft, ChevronRight, Settings2, Zap, PenLine, Trash2,
  Tag, Award, Timer, Plus, Eye, AlignLeft, Camera, Loader2,
  Phone, RefreshCw, MapPin, Users2, Palette, Share2, FileBarChart2, FileText, Sparkles, Code2,
  FolderGit2, Boxes, Github, Rocket, Bug, Layout, Server, Database, FlaskConical,
  GitPullRequest, CloudUpload, Target,
} from 'lucide-react'
import Select from '../ui/Select'
import UserAvatar from '../ui/UserAvatar'
import { uploadMedia } from '../../lib/mediaApi'
import {
  TASK_PRIORITIES, TASK_TYPES, TECH_TASK_TYPES, SALES_TASK_TYPES, TASK_POINT_PRESETS, TASK_POINTS_DEFAULT,
  TASK_DUE_DEFAULT, todayISO, timeLabel,
} from '../../lib/dailyTaskRules'

const ROLE_LABEL = { 'super-admin': 'Super Admin', admin: 'Admin', employee: 'Employee' }

/* Har type ka apna icon — single-hue theme me pehchaan yahin se banti hai */
const TYPE_ICON = {
  'Calling': Phone,
  'Follow-up': RefreshCw,
  'Site Visit': MapPin,
  'Meeting': Users2,
  'Design': Palette,
  'Social Media': Share2,
  'Report': FileBarChart2,
  'Documentation': FileText,
  'Coding': Code2,
  'Other': Sparkles,
  'New Feature': Rocket,
  'Bug Fix': Bug,
  'UI / Frontend': Layout,
  'API / Backend': Server,
  'Database': Database,
  'Testing': FlaskConical,
  'Code Review': GitPullRequest,
  'Deployment': CloudUpload,
  'Proposal': FileText,
  'Lead Generation': Target,
}

/* Team ke hisaab se form — type list, placeholder, jhatpat title */
const TEAM_FORM = {
  CTO: {
    heading: 'Developer ko Kaam Do',
    types: TECH_TASK_TYPES,
    placeholder: 'Jaise — Invoice module me PDF download banao',
    quick: ['Naya feature banao', 'Bug fix karo', 'API banao / jodo', 'UI page banao',
      'Code review karo', 'Testing karo', 'Live deploy karo', 'GitHub pe push karo'],
  },
  BDM: {
    heading: 'Sales Team ko Kaam Do',
    types: SALES_TASK_TYPES,
    placeholder: 'Jaise — 20 naye leads ko call karo',
    quick: ['20 leads ko call karo', 'Follow-up calls karo', 'Client meeting', 'Site visit',
      'Proposal bhejo', 'Naye leads nikalo'],
  },
}

/* High = rose (asli laal), Medium = amber (asli peela), Low = brand blue */
const PRIORITY_TONE = { High: 'rose', Medium: 'amber', Low: 'brand' }

/* ── chhote building blocks ──────────────────────────────────────────────── */

const CHIP_ON = {
  brand: 'bg-gradient-to-br from-brand-500 to-brand-600 text-white ring-brand-300/50 shadow-[0_6px_18px_rgba(45,103,149,0.5)]',
  amber: 'bg-gradient-to-br from-amber-400 to-amber-500 text-amber-950 ring-amber-300/60 shadow-[0_6px_18px_rgba(245,158,11,0.42)]',
  rose:  'bg-gradient-to-br from-rose-500 to-rose-600 text-white ring-rose-300/50 shadow-[0_6px_18px_rgba(244,63,94,0.42)]',
}
const CHIP_OFF =
  'bg-slate-950/45 text-slate-300 ring-white/10 hover:bg-white/[0.07] hover:text-slate-50 hover:ring-white/25'

const Chip = ({ on, tone = 'brand', onClick, children, className = '' }) => (
  <motion.button
    type="button" onClick={onClick}
    whileTap={{ scale: 0.93 }}
    transition={{ type: 'spring', stiffness: 520, damping: 28 }}
    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold ring-1 transition-[background-color,color,box-shadow] duration-200 ${
      on ? CHIP_ON[tone] : CHIP_OFF
    } ${className}`}
  >
    {children}
  </motion.button>
)

/* Numbered step card — page ko structure deta hai */
const Section = ({ n, icon: Icon, title, hint, children, className = '' }) => (
  <div className={`inset-card rounded-2xl p-4 ${className}`}>
    <div className="mb-3 flex items-center gap-2">
      <span className="tnum grid h-[22px] w-[22px] shrink-0 place-items-center rounded-lg bg-brand-500/25 text-[10px] font-extrabold text-brand-200 ring-1 ring-brand-400/30">
        {n}
      </span>
      {Icon && <Icon size={13} className="shrink-0 text-brand-300" />}
      <span className="text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-slate-200">{title}</span>
      {hint && <span className="ml-auto truncate pl-2 text-[10.5px] font-semibold text-slate-500">{hint}</span>}
    </div>
    {children}
  </div>
)

/* Ek employee ka khali task — har field ka default shared form se aata hai */
const blankTask = () => ({
  title: '', taskType: '', points: '', dueTime: '', estHours: '', priority: '', details: '',
})

/* Hero ka avatar — click karke usi jagah se photo lag jaati hai. Employee ki
 * photo dhoondne User Management tak jaana na pade, isliye yahin rakha hai. */
function AvatarUpload({ user, onPick, onError }) {
  const [busy, setBusy] = useState(false)
  const [pct, setPct] = useState(0)
  const ref = useRef(null)

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''                     // same file dobara chune to bhi chale
    if (!file) return
    if (!file.type.startsWith('image/')) return onError?.('Sirf photo chun sakte ho (JPG / PNG).')
    if (file.size > 5 * 1024 * 1024) return onError?.('Photo 5MB se chhoti honi chahiye.')

    setBusy(true); setPct(0)
    try {
      const { media, errors } = await uploadMedia([file], {
        uploadedBy: user?.name || '', folder: 'employees', onProgress: setPct,
      })
      const url = media?.[0]?.url
      if (!url) throw new Error(errors?.[0] || 'Photo upload nahi ho payi.')
      await onPick?.(url)
    } catch (err) {
      onError?.(err.message || 'Photo upload nahi ho payi.')
    } finally {
      setBusy(false); setPct(0)
    }
  }

  return (
    <button
      type="button" onClick={() => !busy && ref.current?.click()}
      title={user?.photo ? 'Photo badlo' : 'Photo lagao'}
      className="group relative shrink-0 rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
    >
      <UserAvatar user={user} size="xl" ring="ring-2 ring-white/30 shadow-xl" />

      <span className={`absolute inset-0 grid place-items-center rounded-2xl bg-slate-950/70 text-white transition-opacity ${
        busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
      }`}>
        {busy
          ? <span className="flex flex-col items-center leading-none">
              <Loader2 size={15} className="animate-spin" />
              <span className="tnum mt-0.5 text-[9px] font-bold">{pct}%</span>
            </span>
          : <Camera size={17} />}
      </span>

      {/* Photo nahi hai to ek chhota sa ishara — "yahan click karo" */}
      {!user?.photo && !busy && (
        <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-white text-brand-700 ring-2 ring-brand-600 transition-transform group-hover:scale-110">
          <Camera size={11} strokeWidth={2.6} />
        </span>
      )}

      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={pick} disabled={busy} />
    </button>
  )
}

export default function AssignTaskModal({
  open, mode = 'add', initial, users = [], defaultDate, recentTitles = [], projects = [], modules = [], team = '',
  onSave, onClose, onPhotoChange, onPhotoError,
}) {
  const [v, setV] = useState({})
  const [picked, setPicked] = useState([])      // "sabko ek hi kaam" — user ids
  const [perUser, setPerUser] = useState({})    // "har ek ko alag" — { userId: task }
  const [assignMode, setAssignMode] = useState('same')   // 'same' | 'each'
  const [detailFor, setDetailFor] = useState(null)       // kis employee ka page khula hai
  const [showAdv, setShowAdv] = useState(false)
  const [q, setQ] = useState('')

  const isEdit = mode === 'edit'
  const form = TEAM_FORM[team] || null

  useEffect(() => {
    if (!open) return
    setQ('')
    setShowAdv(false)
    setAssignMode('same')
    setPerUser({})
    setDetailFor(null)
    setV({
      title: initial?.title || '',
      details: initial?.details || '',
      taskType: initial?.taskType || '',
      points: initial?.points ?? TASK_POINTS_DEFAULT,
      date: initial?.date || defaultDate || todayISO(),
      dueTime: initial?.dueTime || TASK_DUE_DEFAULT,
      priority: initial?.priority || 'Medium',
      estHours: initial?.estHours ?? '',
      repeat: initial?.repeat || 'once',
      project: initial?.project || '',
      module: initial?.module || '',
      repoUrl: initial?.repoUrl || '',
    })
    setPicked(initial?.assignedToId ? [String(initial.assignedToId)] : [])
  }, [open, initial, defaultDate])

  const set = (k) => (e) => {
    const val = e && e.target ? e.target.value : e
    setV((s) => ({ ...s, [k]: val }))
  }

  /* ── "sabko ek hi kaam" — chip picker ─────────────────────────────────────── */
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return users
    return users.filter((u) =>
      `${u.name || ''} ${u.username || ''} ${ROLE_LABEL[u.role] || u.role}`.toLowerCase().includes(needle))
  }, [users, q])

  const toggle = (id) => {
    if (isEdit) return
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  const allPicked = users.length > 0 && users.every((u) => picked.includes(String(u.id)))
  const toggleAll = () => {
    if (isEdit) return
    setPicked(allPicked ? [] : users.map((u) => String(u.id)))
  }

  /* ── "har ek ko alag kaam" ────────────────────────────────────────────────── */
  const taskOf = (id) => perUser[String(id)] || blankTask()
  const patchTask = (id, patch) =>
    setPerUser((s) => ({ ...s, [String(id)]: { ...blankTask(), ...s[String(id)], ...patch } }))
  const clearTask = (id) =>
    setPerUser((s) => { const n = { ...s }; delete n[String(id)]; return n })

  const hasTask = (id) => !!String(taskOf(id).title || '').trim()
  const eachCount = useMemo(() => users.filter((u) => hasTask(u.id)).length, [users, perUser])

  // Jo field employee ke page pe khali chhoda, uspe shared setting chalti hai.
  const effOf = (id) => {
    const t = taskOf(id)
    return {
      taskType: t.taskType || v.taskType || '',
      points: t.points === '' || t.points == null ? v.points : t.points,
      dueTime: t.dueTime || v.dueTime || TASK_DUE_DEFAULT,
      estHours: t.estHours === '' || t.estHours == null ? v.estHours : t.estHours,
      priority: t.priority || v.priority || 'Medium',
    }
  }

  const detailUser = useMemo(
    () => users.find((u) => String(u.id) === String(detailFor)) || null,
    [users, detailFor],
  )

  /* ── kitne logon ko ja raha hai + submit allowed? ─────────────────────────── */
  const titleFilled = !!String(v.title || '').trim()
  const count = isEdit ? 1 : assignMode === 'each' ? eachCount : picked.length
  const canSubmit = isEdit
    ? titleFilled
    : assignMode === 'each'
      ? eachCount > 0
      : titleFilled && picked.length > 0

  const hint = isEdit ? ''
    : assignMode === 'each'
      ? (eachCount === 0 ? 'Kisi employee pe click karke uska kaam likho' : '')
      : !titleFilled ? 'Pehle kaam kya hai wo likho'
      : picked.length === 0 ? 'Ab chuno kisko dena hai — "SABKO" bhi daba sakte ho'
      : ''

  const submit = () => {
    if (!canSubmit) return

    if (isEdit) {
      onSave?.({
        ...v,
        assignees: [{ id: initial?.assignedToId, name: initial?.assignedTo, role: initial?.assignedToRole }],
      })
      return
    }

    if (assignMode === 'each') {
      const chosen = users.filter((u) => hasTask(u.id)).map((u) => {
        const t = taskOf(u.id)
        return {
          id: u.id, name: u.name, role: u.role,
          title: String(t.title).trim(),
          details: t.details || '',
          ...effOf(u.id),
        }
      })
      onSave?.({ ...v, title: '', assignees: chosen })
      return
    }

    onSave?.({ ...v, assignees: users.filter((u) => picked.includes(String(u.id))) })
  }

  /* ── reusable: type / point / priority / time — dono mode me same ─────────── */
  const TypeSection = ({ n, value, onPatch }) => (
    <Section n={n} icon={Tag} title="Kis type ka kaam" hint={value.taskType || 'chuno'}>
      <div className="flex flex-wrap gap-1.5">
        {(form?.types || TASK_TYPES).map((t) => {
          const Icon = TYPE_ICON[t] || Sparkles
          const on = value.taskType === t
          return (
            <Chip key={t} on={on} onClick={() => onPatch({ taskType: on ? '' : t })}>
              <Icon size={13} className={on ? '' : 'text-slate-400'} />
              {t}
            </Chip>
          )
        })}
      </div>
    </Section>
  )

  const PointSection = ({ n, value, onPatch }) => (
    <Section n={n} icon={Award} title="Kitne point ka kaam" hint={`${Number(value.points) || 0} pt`}>
      <div className="flex flex-wrap items-center gap-1.5">
        {TASK_POINT_PRESETS.map((p) => (
          <Chip key={p} tone="amber" on={Number(value.points) === p} onClick={() => onPatch({ points: p })}>
            <span className="tnum">{p}</span>
            <span className="text-[10px] opacity-70">pt</span>
          </Chip>
        ))}
        <div className="field-dark flex items-center gap-1 rounded-xl px-2.5 py-1.5">
          <input
            type="number" min="0" step="1"
            value={value.points ?? ''} onChange={(e) => onPatch({ points: e.target.value })}
            placeholder="custom"
            className="tnum w-[64px] bg-transparent text-[12px] font-bold focus:outline-none"
          />
          <span className="text-[10.5px] font-bold text-slate-500">pt</span>
        </div>
      </div>
    </Section>
  )

  const PrioritySection = ({ n, value, onPatch }) => (
    <Section n={n} icon={Flag} title="Priority" hint={value.priority}>
      <div className="flex flex-wrap gap-1.5">
        {TASK_PRIORITIES.map((p) => (
          <Chip key={p} tone={PRIORITY_TONE[p] || 'brand'} on={value.priority === p} onClick={() => onPatch({ priority: p })}>
            {p}
          </Chip>
        ))}
      </div>
    </Section>
  )

  const TimeSection = ({ n, value, onPatch }) => (
    <Section n={n} icon={Timer} title="Kitna time" hint={timeLabel(value.dueTime)}>
      <div className="flex items-center gap-2">
        <div className="field-dark flex flex-1 items-center gap-2 rounded-xl px-3 py-2.5">
          <Clock size={14} className="shrink-0 text-brand-300" />
          <input
            type="time" value={value.dueTime ?? ''} onChange={(e) => onPatch({ dueTime: e.target.value })}
            className="tnum w-full bg-transparent text-[13px] font-bold focus:outline-none"
          />
          <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wide text-slate-500">tak</span>
        </div>
        <div className="field-dark flex w-[132px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-2.5">
          <Timer size={14} className="shrink-0 text-brand-300" />
          <input
            type="number" min="0" step="0.5"
            value={value.estHours ?? ''} onChange={(e) => onPatch({ estHours: e.target.value })}
            placeholder="2"
            className="tnum w-full min-w-0 bg-transparent text-[13px] font-bold focus:outline-none"
          />
          <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wide text-slate-500">ghante</span>
        </div>
      </div>
    </Section>
  )

  /* Employee ko ye kaam bilkul kaisa dikhega — live */
  const PreviewCard = ({ title, eff, who }) => {
    const Icon = TYPE_ICON[eff.taskType] || ListTodo
    return (
      <div className="rounded-2xl bg-slate-950/55 p-3.5 ring-1 ring-white/10">
        <div className="flex items-start gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <Icon size={17} strokeWidth={2.1} />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-[13px] font-extrabold ${title ? 'text-slate-100' : 'text-slate-500'}`}>
              {title || 'Kaam ka naam yahan aayega…'}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] font-bold text-slate-400">
              {eff.taskType && <span>{eff.taskType}</span>}
              <span>{timeLabel(eff.dueTime)} tak</span>
              <span>{eff.priority}</span>
              {eff.estHours ? <span>~{eff.estHours} h</span> : null}
              {Number(eff.points) > 0 && (
                <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                  {Number(eff.points)} pt
                </span>
              )}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-brand-500/20 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-brand-200">
            Pending
          </span>
        </div>
        <p className="mt-2.5 border-t border-white/5 pt-2 text-[10.5px] font-semibold text-slate-500">
          {who} ko apne <b className="text-slate-400">Mera Kaam</b> page pe bilkul aisa dikhega
        </p>
      </div>
    )
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] grid place-items-center p-4"
        >
          <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-md" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            className="depth-3 relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[26px] bg-slate-900 ring-1 ring-white/10"
          >
            {/* ── Hero header ─────────────────────────────────────────────── */}
            <div className="relative shrink-0 overflow-hidden border-b border-white/10">
              <div className="absolute inset-0 bg-gradient-to-r from-brand-700 via-brand-600/70 to-slate-900" />
              <div className="pointer-events-none absolute -left-12 -top-20 h-48 w-48 rounded-full bg-brand-300/20 blur-3xl" />
              <div className="pointer-events-none absolute -right-10 -bottom-24 h-44 w-44 rounded-full bg-accent-400/10 blur-3xl" />

              <div className="relative flex items-center gap-3 px-6 py-4">
                {detailUser && (
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setDetailFor(null)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white ring-1 ring-white/20 transition-colors hover:bg-white/20"
                    title="Wapas list pe"
                  >
                    <ChevronLeft size={18} />
                  </motion.button>
                )}

                {detailUser ? (
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {onPhotoChange ? (
                      <AvatarUpload
                        user={detailUser}
                        onPick={(url) => onPhotoChange(detailUser.id, url)}
                        onError={onPhotoError}
                      />
                    ) : (
                      <UserAvatar user={detailUser} size="xl" ring="ring-2 ring-white/30 shadow-xl" />
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate text-[17px] font-extrabold tracking-tight text-white">{detailUser.name}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-white ring-1 ring-white/25">
                          {ROLE_LABEL[detailUser.role] || detailUser.role}
                        </span>
                        <span className="text-[11px] font-semibold text-brand-100/80">
                          {v.date} • {timeLabel(effOf(detailFor).dueTime)} tak
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[17px] font-extrabold tracking-tight text-white">
                      {isEdit ? 'Kaam Edit Karo' : form?.heading || 'Roz ka Kaam Assign Karo'}
                    </h3>
                    <p className="mt-0.5 truncate text-[11.5px] font-semibold text-brand-100/75">
                      {isEdit
                        ? `${initial?.assignedTo || ''} • ${initial?.date || ''}`
                        : `${v.date || ''} • deadline ${timeLabel(v.dueTime || TASK_DUE_DEFAULT)}`}
                    </p>
                  </div>
                )}

                <button onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/80 ring-1 ring-white/20 transition-colors hover:bg-white/20 hover:text-white">
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* ── Body ────────────────────────────────────────────────────── */}
            <div className="scroll-area flex-1 overflow-y-auto bg-slate-900 p-5 sm:p-6">

              {/* ═══ EK EMPLOYEE KA APNA PAGE ═══════════════════════════════ */}
              {detailUser ? (
                <motion.div
                  key={detailFor}
                  initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3"
                >
                  <Section n="01" icon={ListTodo} title="Kaam kya hai">
                    <div className="field-dark flex items-center rounded-xl px-3.5 py-3">
                      <input
                        autoFocus
                        value={taskOf(detailFor).title}
                        onChange={(e) => patchTask(detailFor, { title: e.target.value })}
                        placeholder={`${String(detailUser.name).split(' ')[0]} ko kya kaam dena hai…`}
                        className="w-full bg-transparent text-[14.5px] font-semibold focus:outline-none"
                      />
                    </div>
                    {recentTitles.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-500">
                          <Zap size={11} className="text-amber-400" /> Pehle wale
                        </span>
                        {recentTitles.map((t) => (
                          <button
                            key={t} type="button" onClick={() => patchTask(detailFor, { title: t })} title={t}
                            className="max-w-[180px] truncate rounded-full bg-slate-950/45 px-2.5 py-1 text-[11px] font-semibold text-slate-400 ring-1 ring-white/10 transition-colors hover:bg-brand-500/25 hover:text-brand-100 hover:ring-brand-400/40"
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    )}
                  </Section>

                  <TypeSection n="02" value={effOf(detailFor)} onPatch={(p) => patchTask(detailFor, p)} />

                  <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
                    <PointSection n="03" value={effOf(detailFor)} onPatch={(p) => patchTask(detailFor, p)} />
                    <PrioritySection n="04" value={effOf(detailFor)} onPatch={(p) => patchTask(detailFor, p)} />
                  </div>

                  <TimeSection n="05" value={effOf(detailFor)} onPatch={(p) => patchTask(detailFor, p)} />

                  <Section n="06" icon={AlignLeft} title="Details / instructions" hint="optional">
                    <div className="field-dark rounded-xl px-3.5 py-2.5">
                      <textarea
                        rows={3}
                        value={taskOf(detailFor).details}
                        onChange={(e) => patchTask(detailFor, { details: e.target.value })}
                        placeholder="Point-wise likho — kya karna hai, kaunse client, kya expected output…"
                        className="w-full resize-none bg-transparent text-[13.5px] font-semibold focus:outline-none"
                      />
                    </div>
                  </Section>

                  {/* Live preview */}
                  <div className="inset-card rounded-2xl p-4">
                    <div className="mb-3 flex items-center gap-2">
                      <Eye size={13} className="shrink-0 text-brand-300" />
                      <span className="text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-slate-200">
                        Preview
                      </span>
                    </div>
                    <PreviewCard
                      title={taskOf(detailFor).title}
                      eff={effOf(detailFor)}
                      who={String(detailUser.name).split(' ')[0]}
                    />
                  </div>

                  {hasTask(detailFor) && (
                    <button
                      type="button"
                      onClick={() => { clearTask(detailFor); setDetailFor(null) }}
                      className="flex items-center gap-1.5 px-1 text-[12px] font-bold text-slate-500 transition-colors hover:text-rose-400"
                    >
                      <Trash2 size={13} /> Is bande ka kaam hatao
                    </button>
                  )}
                </motion.div>
              ) : (
                <>
                  {/* MODE SWITCH */}
                  {!isEdit && (
                    <div className="mb-4 grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'same', icon: Users, title: 'Sabko ek hi kaam', sub: 'Ek kaam → poori team' },
                        { id: 'each', icon: PenLine, title: 'Har ek ko alag kaam', sub: 'Har bande ka apna page' },
                      ].map((m) => {
                        const on = assignMode === m.id
                        return (
                          <motion.button
                            key={m.id} type="button" onClick={() => setAssignMode(m.id)}
                            whileTap={{ scale: 0.97 }}
                            className={`relative flex items-center gap-2.5 overflow-hidden rounded-2xl px-3.5 py-3 text-left transition-all ${
                              on
                                ? 'bg-gradient-to-br from-brand-600 to-brand-700 ring-2 ring-brand-300/50 shadow-[0_8px_24px_rgba(45,103,149,0.4)]'
                                : 'inset-card hover:bg-white/[0.07]'
                            }`}
                          >
                            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                              on ? 'bg-white/20 text-white ring-1 ring-white/25' : 'bg-slate-950/50 text-slate-400'
                            }`}>
                              <m.icon size={17} />
                            </span>
                            <span className="min-w-0">
                              <span className={`block truncate text-[13px] font-extrabold ${on ? 'text-white' : 'text-slate-300'}`}>
                                {m.title}
                              </span>
                              <span className={`block truncate text-[10.5px] font-semibold ${on ? 'text-brand-100/80' : 'text-slate-500'}`}>
                                {m.sub}
                              </span>
                            </span>
                            {on && <Check size={16} className="ml-auto shrink-0 text-white" strokeWidth={3} />}
                          </motion.button>
                        )
                      })}
                    </div>
                  )}

                  {/* ═══ MODE: sabko ek hi kaam ═════════════════════════════ */}
                  {(isEdit || assignMode === 'same') && (
                    <div className="space-y-3">
                      <Section n="01" icon={ListTodo} title="Kaam kya hai">
                        <div className="field-dark flex items-center rounded-xl px-3.5 py-3">
                          <input
                            autoFocus value={v.title ?? ''} onChange={set('title')}
                            placeholder={form?.placeholder || 'Jaise — 20 naye leads ko call karo'}
                            className="w-full bg-transparent text-[14.5px] font-semibold focus:outline-none"
                          />
                        </div>
                        {!isEdit && form && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-500">
                              <Sparkles size={11} className="text-brand-400" /> Jhatpat
                            </span>
                            {form.quick.map((t) => (
                              <button key={t} type="button" onClick={() => setV((s) => ({ ...s, title: t }))}
                                className="rounded-full bg-brand-500/15 px-2.5 py-1 text-[11px] font-bold text-brand-200 ring-1 ring-brand-400/30 transition-colors hover:bg-brand-500/30">
                                {t}
                              </button>
                            ))}
                          </div>
                        )}
                        {!isEdit && recentTitles.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-slate-500">
                              <Zap size={11} className="text-amber-400" /> Pehle wale
                            </span>
                            {recentTitles.map((t) => (
                              <button
                                key={t} type="button" onClick={() => setV((s) => ({ ...s, title: t }))} title={t}
                                className="max-w-[180px] truncate rounded-full bg-slate-950/45 px-2.5 py-1 text-[11px] font-semibold text-slate-400 ring-1 ring-white/10 transition-colors hover:bg-brand-500/25 hover:text-brand-100 hover:ring-brand-400/40"
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        )}
                      </Section>

                      {/* Tech kaam: kaunsa project, kaunsa module, kaunsa repo (Sales team ko nahi) */}
                      {team !== 'BDM' && <Section n="02" icon={Code2} title="Project & Module" hint="tech kaam ke liye">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="field-dark flex items-center gap-2 rounded-xl px-3.5 py-2.5">
                            <FolderGit2 size={14} className="shrink-0 text-brand-300" />
                            <input list="task-projects" value={v.project ?? ''} onChange={set('project')}
                              placeholder="Project — jaise First Owner CRM"
                              className="w-full bg-transparent text-[13.5px] font-semibold focus:outline-none" />
                          </div>
                          <div className="field-dark flex items-center gap-2 rounded-xl px-3.5 py-2.5">
                            <Boxes size={14} className="shrink-0 text-brand-300" />
                            <input list="task-modules" value={v.module ?? ''} onChange={set('module')}
                              placeholder="Module — jaise Login, Invoice, Leads"
                              className="w-full bg-transparent text-[13.5px] font-semibold focus:outline-none" />
                          </div>
                          <div className="field-dark flex items-center gap-2 rounded-xl px-3.5 py-2.5 sm:col-span-2">
                            <Github size={14} className="shrink-0 text-brand-300" />
                            <input type="url" value={v.repoUrl ?? ''} onChange={set('repoUrl')}
                              placeholder="GitHub repo link (optional) — https://github.com/…"
                              className="w-full bg-transparent text-[13.5px] font-semibold focus:outline-none" />
                          </div>
                        </div>
                        <datalist id="task-projects">{projects.map((p) => <option key={p} value={p} />)}</datalist>
                        <datalist id="task-modules">{modules.map((m) => <option key={m} value={m} />)}</datalist>
                      </Section>}

                      <TypeSection n="03" value={v} onPatch={(p) => setV((s) => ({ ...s, ...p }))} />

                      <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
                        <PointSection n="04" value={v} onPatch={(p) => setV((s) => ({ ...s, ...p }))} />
                        <PrioritySection n="05" value={v} onPatch={(p) => setV((s) => ({ ...s, ...p }))} />
                      </div>

                      <TimeSection n="06" value={v} onPatch={(p) => setV((s) => ({ ...s, ...p }))} />

                      <Section n="07" icon={AlignLeft} title="Details / instructions" hint="optional">
                        <div className="field-dark rounded-xl px-3.5 py-2.5">
                          <textarea
                            rows={2} value={v.details ?? ''} onChange={set('details')}
                            placeholder="Point-wise likho — kya karna hai, kaunse client, kya expected output…"
                            className="w-full resize-none bg-transparent text-[13.5px] font-semibold focus:outline-none"
                          />
                        </div>
                      </Section>

                      {/* Kisko dena hai */}
                      {isEdit ? (
                        <Section n="08" icon={Users} title="Kisko diya hai">
                          <div className="field-dark flex flex-wrap items-center gap-2 rounded-xl px-3.5 py-2.5 opacity-75">
                            <span className="text-[13.5px] font-bold">{initial?.assignedTo}</span>
                            <span className="text-[11px] font-semibold text-slate-400">
                              ({ROLE_LABEL[initial?.assignedToRole] || initial?.assignedToRole || 'Employee'}) — edit me badla nahi ja sakta
                            </span>
                          </div>
                        </Section>
                      ) : (
                        <Section
                          n="08" icon={Users} title="Kisko dena hai"
                          hint={picked.length > 0 ? `${picked.length} chune` : `${users.length} me se`}
                        >
                          {/* SABKO — sabse bada, sabse pehla */}
                          <motion.button
                            type="button" onClick={toggleAll} disabled={users.length === 0}
                            whileTap={{ scale: 0.985 }}
                            className={`mb-2.5 flex w-full items-center gap-3 rounded-2xl px-4 py-3 transition-all disabled:opacity-40 ${
                              allPicked
                                ? 'bg-gradient-to-r from-brand-600 to-accent-600 ring-2 ring-brand-300/50 shadow-[0_10px_28px_rgba(45,103,149,0.45)]'
                                : 'bg-slate-950/50 ring-1 ring-white/10 hover:bg-white/[0.07] hover:ring-white/25'
                            }`}
                          >
                            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                              allPicked ? 'bg-white/20 text-white ring-1 ring-white/30' : 'bg-slate-900 text-slate-400 ring-1 ring-white/10'
                            }`}>
                              {allPicked ? <Check size={20} strokeWidth={3} /> : <Users size={19} />}
                            </span>
                            <span className="min-w-0 flex-1 text-left">
                              <span className={`block text-[14px] font-extrabold tracking-tight ${allPicked ? 'text-white' : 'text-slate-200'}`}>
                                {allPicked ? 'SABKO CHUN LIYA' : 'SABKO'}
                              </span>
                              <span className={`block text-[10.5px] font-semibold ${allPicked ? 'text-brand-100/85' : 'text-slate-500'}`}>
                                {allPicked ? 'Dobara dabao to sab hat jayenge' : `Poori team — ${users.length} log`}
                              </span>
                            </span>
                            <span className={`tnum shrink-0 rounded-full px-3 py-1 text-[13px] font-extrabold ${
                              allPicked ? 'bg-white text-brand-700' : 'bg-slate-900 text-slate-300 ring-1 ring-white/10'
                            }`}>
                              {users.length}
                            </span>
                          </motion.button>

                          {users.length > 8 && (
                            <div className="field-dark mb-2 flex items-center gap-2 rounded-xl px-3 py-2">
                              <Search size={14} className="text-slate-500" />
                              <input
                                value={q} onChange={(e) => setQ(e.target.value)} placeholder="Naam se dhoondo…"
                                className="w-full bg-transparent text-[12.5px] font-semibold focus:outline-none"
                              />
                            </div>
                          )}

                          {list.length === 0 ? (
                            <p className="rounded-2xl bg-slate-950/45 px-2 py-5 text-center text-[12.5px] font-semibold text-slate-500 ring-1 ring-white/10">
                              Koi active employee / admin nahi mila
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {list.map((u) => {
                                const id = String(u.id)
                                const on = picked.includes(id)
                                return (
                                  <motion.button
                                    key={id} type="button" onClick={() => toggle(id)}
                                    whileTap={{ scale: 0.94 }}
                                    transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                                    className={`flex items-center gap-2 rounded-2xl py-2 pl-2 pr-3.5 ring-1 transition-colors ${
                                      on
                                        ? 'bg-brand-500/25 ring-brand-400/60'
                                        : 'bg-slate-950/45 ring-white/10 hover:bg-white/[0.07] hover:ring-white/25'
                                    }`}
                                  >
                                    <UserAvatar user={u} size="sm" checked={on} ring={on ? 'ring-2 ring-brand-300/50' : ''} />
                                    <span className="min-w-0 text-left">
                                      <span className={`block max-w-[130px] truncate text-[12.5px] font-bold ${on ? 'text-white' : 'text-slate-300'}`}>
                                        {u.name}
                                      </span>
                                      <span className="block text-[9px] font-extrabold uppercase tracking-[0.08em] text-slate-500">
                                        {ROLE_LABEL[u.role] || u.role}
                                      </span>
                                    </span>
                                  </motion.button>
                                )
                              })}
                            </div>
                          )}
                        </Section>
                      )}
                    </div>
                  )}

                  {/* ═══ MODE: har ek ko alag kaam — employee list ══════════ */}
                  {!isEdit && assignMode === 'each' && (
                    <div>
                      <div className="mb-2.5 flex items-center gap-2">
                        <PenLine size={13} className="shrink-0 text-brand-300" />
                        <span className="text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-slate-200">
                          Employee pe click karo
                        </span>
                        {eachCount > 0 && (
                          <span className="tnum rounded-full bg-brand-500/25 px-2 py-0.5 text-[10px] font-extrabold text-brand-200 ring-1 ring-brand-400/30">
                            {eachCount} ko kaam milega
                          </span>
                        )}
                        {eachCount > 0 && (
                          <button
                            type="button" onClick={() => setPerUser({})}
                            className="ml-auto text-[11px] font-bold text-slate-500 transition-colors hover:text-rose-400"
                          >
                            Sab saaf karo
                          </button>
                        )}
                      </div>

                      {users.length === 0 ? (
                        <p className="rounded-2xl bg-slate-950/45 px-2 py-5 text-center text-[12.5px] font-semibold text-slate-500 ring-1 ring-white/10">
                          Koi active employee / admin nahi mila
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {users.map((u, i) => {
                            const id = String(u.id)
                            const t = taskOf(id)
                            const on = hasTask(id)
                            const e = effOf(id)
                            const TypeIcon = TYPE_ICON[e.taskType] || Tag
                            return (
                              <motion.button
                                key={id} type="button" onClick={() => setDetailFor(id)}
                                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.28, delay: Math.min(i * 0.035, 0.25) }}
                                whileTap={{ scale: 0.99 }}
                                className={`group flex w-full items-center gap-3 rounded-2xl p-2.5 text-left ring-1 transition-all ${
                                  on
                                    ? 'bg-brand-500/15 ring-brand-400/45 hover:bg-brand-500/22'
                                    : 'inset-card hover:bg-white/[0.07] hover:ring-white/20'
                                }`}
                              >
                                <UserAvatar user={u} size="lg" checked={on} ring={on ? 'ring-2 ring-brand-300/50' : ''} />

                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-1.5">
                                    <span className="truncate text-[13.5px] font-extrabold text-slate-100">{u.name}</span>
                                    <span className="shrink-0 rounded-full bg-slate-950/60 px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.08em] text-slate-400 ring-1 ring-white/10">
                                      {ROLE_LABEL[u.role] || u.role}
                                    </span>
                                  </span>

                                  {on ? (
                                    <>
                                      <span className="mt-0.5 block truncate text-[12.5px] font-semibold text-brand-100" title={t.title}>
                                        {t.title}
                                      </span>
                                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                        {e.taskType && (
                                          <span className="flex items-center gap-1 rounded-full bg-slate-950/60 px-1.5 py-0.5 text-slate-300 ring-1 ring-white/10">
                                            <TypeIcon size={10} /> {e.taskType}
                                          </span>
                                        )}
                                        <span className="tnum rounded-full bg-amber-500/15 px-1.5 py-0.5 text-amber-300 ring-1 ring-amber-400/25">
                                          {Number(e.points) || 0} pt
                                        </span>
                                        <span className="tnum rounded-full bg-slate-950/60 px-1.5 py-0.5 text-slate-300 ring-1 ring-white/10">
                                          {timeLabel(e.dueTime)}
                                        </span>
                                        {e.estHours ? (
                                          <span className="tnum rounded-full bg-slate-950/60 px-1.5 py-0.5 text-slate-300 ring-1 ring-white/10">
                                            ~{e.estHours} h
                                          </span>
                                        ) : null}
                                        <span className={`rounded-full px-1.5 py-0.5 ring-1 ${
                                          e.priority === 'High' ? 'bg-rose-500/15 text-rose-300 ring-rose-400/25'
                                          : e.priority === 'Medium' ? 'bg-amber-500/15 text-amber-300 ring-amber-400/25'
                                          : 'bg-slate-950/60 text-slate-300 ring-white/10'
                                        }`}>
                                          {e.priority}
                                        </span>
                                      </span>
                                    </>
                                  ) : (
                                    <span className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-slate-500 transition-colors group-hover:text-brand-200">
                                      <Plus size={12} /> Kaam do — click karo
                                    </span>
                                  )}
                                </span>

                                <ChevronRight size={18} className="shrink-0 text-slate-600 transition-all group-hover:translate-x-0.5 group-hover:text-brand-300" />
                              </motion.button>
                            )
                          })}
                        </div>
                      )}

                      <p className="mt-3 rounded-xl bg-slate-950/40 px-3 py-2 text-[11.5px] font-medium leading-relaxed text-slate-500 ring-1 ring-white/5">
                        Jiske saamne kaam likha hai sirf usko milega. Har bande ka type, point aur time alag ho sakta hai —
                        jo khali chhoda uspe neeche <span className="font-bold text-slate-400">Aur settings</span> wali default lag jayegi.
                      </p>
                    </div>
                  )}

                  {/* ═══ AUR SETTINGS ══════════════════════════════════════ */}
                  <div className="mt-3 overflow-hidden rounded-2xl bg-slate-950/40 ring-1 ring-white/[0.07]">
                    <button
                      type="button" onClick={() => setShowAdv((s) => !s)}
                      className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      <Settings2 size={15} className="shrink-0 text-brand-300" />
                      <span className="flex-1 text-[12.5px] font-extrabold text-slate-300">Aur settings</span>
                      <span className="tnum hidden text-[11px] font-semibold text-slate-500 sm:block">
                        {v.date} • {timeLabel(v.dueTime || TASK_DUE_DEFAULT)} • {Number(v.points) || 0} pt
                      </span>
                      <motion.span animate={{ rotate: showAdv ? 180 : 0 }} transition={{ duration: 0.2 }}>
                        <ChevronDown size={16} className="text-slate-500" />
                      </motion.span>
                    </button>

                    <AnimatePresence initial={false}>
                      {showAdv && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <div className="grid grid-cols-1 gap-3.5 border-t border-white/[0.07] p-4 sm:grid-cols-2">
                            <div>
                              <label className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-slate-400">
                                <CalendarDays size={12} className="text-brand-300" /> Kis din ka kaam
                              </label>
                              <div className="field-dark flex items-center rounded-xl px-3 py-2.5">
                                <input type="date" value={v.date ?? ''} onChange={set('date')}
                                  className="tnum w-full bg-transparent text-[13.5px] font-semibold focus:outline-none" />
                              </div>
                            </div>

                            {assignMode === 'each' && !isEdit && (
                              <div>
                                <label className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-slate-400">
                                  <Clock size={12} className="text-brand-300" /> Default deadline (sabke liye)
                                </label>
                                <div className="field-dark flex items-center rounded-xl px-3 py-2.5">
                                  <input type="time" value={v.dueTime ?? ''} onChange={set('dueTime')}
                                    className="tnum w-full bg-transparent text-[13.5px] font-semibold focus:outline-none" />
                                </div>
                              </div>
                            )}

                            <div className="sm:col-span-2">
                              <label className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-slate-400">
                                <Repeat size={12} className="text-brand-300" /> Repeat
                              </label>
                              <Select
                                value={v.repeat ?? 'once'} onChange={set('repeat')}
                                options={[
                                  { value: 'once', label: 'Sirf is din ka kaam' },
                                  { value: 'daily', label: 'Roz ka kaam — agle din ek click me dobara ban jayega' },
                                ]}
                                ariaLabel="Repeat" tone="dark"
                                className="field-dark rounded-xl px-3 py-2.5 text-[13.5px] font-semibold"
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </>
              )}
            </div>

            {/* ── Footer ──────────────────────────────────────────────────── */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 bg-slate-950/60 px-6 py-3.5 backdrop-blur">
              {detailUser ? (
                <>
                  <p className="hidden text-[11.5px] font-semibold text-slate-500 sm:block">
                    {hasTask(detailFor)
                      ? 'Ho gaya — wapas ja kar aur logon ko bhi kaam de sakte ho.'
                      : 'Kaam likhte hi ye bande ki list me chip jayega.'}
                  </p>
                  <motion.button
                    whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }}
                    onClick={() => setDetailFor(null)}
                    className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-2.5 text-[13px] font-extrabold text-white shadow-lg"
                    style={{ boxShadow: '0 10px 26px rgba(45,103,149,0.5)' }}
                  >
                    <Check size={16} strokeWidth={3} /> Ho Gaya
                  </motion.button>
                </>
              ) : (
                <>
                  <p className={`hidden text-[11.5px] font-semibold sm:block ${hint ? 'text-amber-400' : 'text-slate-500'}`}>
                    {hint || 'Assign karte hi bell notification chali jayegi.'}
                  </p>
                  <div className="flex gap-3">
                    <button onClick={onClose} className="rounded-2xl bg-white/[0.06] px-5 py-2.5 text-[13px] font-bold text-slate-300 ring-1 ring-white/10 transition-colors hover:bg-white/[0.12] hover:text-white">
                      Cancel
                    </button>
                    <motion.button
                      whileHover={canSubmit ? { y: -2, scale: 1.03 } : undefined}
                      whileTap={canSubmit ? { scale: 0.95 } : undefined}
                      onClick={submit}
                      disabled={!canSubmit}
                      className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-2.5 text-[13px] font-extrabold text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none"
                      style={canSubmit ? { boxShadow: '0 10px 26px rgba(45,103,149,0.5)' } : undefined}
                    >
                      <Check size={16} strokeWidth={3} />
                      {isEdit ? 'Save Changes' : `Assign${count > 0 ? ` (${count})` : ''}`}
                    </motion.button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
