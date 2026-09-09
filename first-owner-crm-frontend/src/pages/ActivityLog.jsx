import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  History, RefreshCw, Download, Search, Clock, CalendarDays, Boxes,
  Plus, Pencil, LogIn, Shuffle, Trash2, CheckCircle2, Activity, Inbox,
} from 'lucide-react'
import CountUp from '../components/CountUp'
import { useCrmCollection } from '../lib/useCrmCollection'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'
import Select from '../components/ui/Select'

const EXPORT_COLS = [
  { key: 'at', label: 'Created At' },
  { key: 'user', label: 'User Name' },
  { key: 'role', label: 'Role' },
  { key: 'module', label: 'Module' },
  { key: 'details', label: 'Details' },
]

const COLS = 'grid-cols-[1.3fr_1.4fr_1fr_1.2fr_2fr]'

/* classify a log entry by its details text */
function classify(details) {
  const d = details.toLowerCase()
  if (d.startsWith('created')) return { key: 'create', icon: Plus, tint: 'text-emerald-600 bg-emerald-500/12', dot: 'bg-emerald-500' }
  if (d.startsWith('updated')) return { key: 'update', icon: Pencil, tint: 'text-amber-600 bg-amber-500/12', dot: 'bg-amber-500' }
  if (d.startsWith('logged')) return { key: 'login', icon: LogIn, tint: 'text-sky-600 bg-sky-500/12', dot: 'bg-sky-500' }
  if (d.startsWith('stage')) return { key: 'stage', icon: Shuffle, tint: 'text-violet-600 bg-violet-500/12', dot: 'bg-violet-500' }
  if (d.startsWith('deleted')) return { key: 'delete', icon: Trash2, tint: 'text-rose-600 bg-rose-500/12', dot: 'bg-rose-500' }
  if (d.startsWith('approved')) return { key: 'approve', icon: CheckCircle2, tint: 'text-teal-600 bg-teal-500/12', dot: 'bg-teal-500' }
  return { key: 'other', icon: Activity, tint: 'text-slate-600 bg-slate-400/12', dot: 'bg-slate-400' }
}

const moduleStyle = {
  leads:           'bg-sky-500/12 text-sky-600',
  employeeReports: 'bg-indigo-500/12 text-indigo-600',
  'Lead Master':   'bg-violet-500/12 text-violet-600',
  Auth:            'bg-emerald-500/12 text-emerald-600',
  projects:        'bg-amber-500/12 text-amber-600',
  orders:          'bg-cyan-500/12 text-cyan-600',
  approval:        'bg-teal-500/12 text-teal-600',
  specialForm:     'bg-fuchsia-500/12 text-fuchsia-600',
  customer:        'bg-rose-500/12 text-rose-600',
}
const moduleClass = (m) => moduleStyle[m] || 'bg-slate-400/12 text-slate-600'

const AVATAR_GRADS = [
  'from-indigo-500 to-violet-500', 'from-cyan-500 to-sky-500', 'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500', 'from-amber-500 to-orange-500', 'from-fuchsia-500 to-purple-500',
]
const gradFor = (n) => AVATAR_GRADS[n.charCodeAt(0) % AVATAR_GRADS.length]

function Chip({ options, value, onChange }) {
  return (
    <div className="glass flex items-center gap-1 rounded-2xl p-1">
      {options.map((opt) => {
        const active = value === opt
        return (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className="relative rounded-xl px-3.5 py-1.5 text-[12.5px] font-bold transition-colors"
          >
            {active && (
              <motion.span layoutId="act-role" className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-600 to-accent-500 shadow-md"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
            )}
            <span className={`relative z-10 ${active ? 'text-white' : 'text-slate-500'}`}>{opt}</span>
          </button>
        )
      })}
    </div>
  )
}

function Row({ e, index }) {
  const a = classify(e.details)
  const Icon = a.icon
  const [date, time] = e.at.split(' ')
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, rotateX: -5 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.025, 0.3), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_16px_40px_rgba(46,54,36,0.12)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        {/* Created at */}
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 shrink-0 rounded-full ${a.dot}`} />
          <div>
            <p className="tnum flex items-center gap-1 text-[12.5px] font-bold text-slate-700">
              <CalendarDays size={11} className="text-slate-400" /> {date}
            </p>
            <p className="tnum flex items-center gap-1 text-[11px] font-semibold text-slate-400">
              <Clock size={10} /> {time}
            </p>
          </div>
        </div>

        {/* User */}
        <div className="flex items-center gap-2.5">
          <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(e.user)} text-[12px] font-bold text-white shadow-sm`}>
            {String(e.user || '?').charAt(0).toUpperCase()}
          </div>
          <span className="truncate text-[13px] font-bold capitalize text-slate-800">{e.user}</span>
        </div>

        {/* Role */}
        <div>
          <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 ${
            e.role === 'Super Admin' ? 'bg-violet-500/12 text-violet-600 ring-violet-500/30' : 'bg-sky-500/12 text-sky-600 ring-sky-500/30'
          }`}>
            {e.role}
          </span>
        </div>

        {/* Module */}
        <div>
          <span className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] font-bold ${moduleClass(e.module)}`}>
            <Boxes size={11} /> {e.module}
          </span>
        </div>

        {/* Details */}
        <div className="flex items-center gap-2">
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${a.tint}`}>
            <Icon size={13} strokeWidth={2.4} />
          </span>
          <span className="truncate text-[12.5px] font-semibold text-slate-600" title={e.details}>{e.details}</span>
        </div>
      </div>
    </motion.div>
  )
}

export default function ActivityLog() {
  const { toast, setExporter } = useCrmUI()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('All')
  const [module, setModule] = useState('')
  const [spin, setSpin] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  // Server-backed — purana First Owner activity log yahi se aata hai.
  const { rows: seed, reload } = useCrmCollection('activity_log')

  const modules = useMemo(() => [...new Set(seed.map((e) => e.module))].sort(), [seed])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return seed.filter((e) => {
      if (q && !(`${e.user} ${e.module} ${e.details} ${e.role}`.toLowerCase().includes(q))) return false
      if (role !== 'All' && e.role !== role) return false
      if (module && e.module !== module) return false
      return true
    })
  }, [seed, search, role, module])

  const totals = useMemo(() => {
    const is = (p) => (e) => e.details.toLowerCase().startsWith(p)
    return {
      total: seed.length,
      logins: seed.filter(is('logged')).length,
      created: seed.filter(is('created')).length,
      updated: seed.filter(is('updated')).length,
    }
  }, [seed])

  const refresh = () => {
    setSpin(true)
    reload()
    setRefreshKey((k) => k + 1)
    setTimeout(() => setSpin(false), 900)
    toast('Activity log refreshed', 'info')
  }

  const handleExport = () => {
    const ok = exportCSV('activity-log', filtered, EXPORT_COLS)
    toast(ok === false ? 'Export ke liye koi data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success')
  }

  useEffect(() => {
    setExporter(() => exportCSV('activity-log', filtered, EXPORT_COLS))
  }, [filtered, setExporter])

  const stats = [
    { id: 'total',   label: 'Total Activities', value: totals.total,   icon: Activity,     grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.3)' },
    { id: 'logins',  label: 'Logins',           value: totals.logins,  icon: LogIn,        grad: 'from-sky-500 to-blue-500',      glow: 'rgba(141,151,84,0.3)' },
    { id: 'created', label: 'Created',          value: totals.created, icon: Plus,         grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.3)' },
    { id: 'updated', label: 'Updated',          value: totals.updated, icon: Pencil,       grad: 'from-amber-400 to-orange-500',  glow: 'rgba(245,158,11,0.3)' },
  ]

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 px-6 pb-12"
    >
      {/* Heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <History size={23} strokeWidth={2.1} />
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              Activity <span className="text-gradient">Log</span>
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">Track important CRM actions</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <motion.button whileTap={{ scale: 0.94 }} onClick={refresh}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <RefreshCw size={15} className={spin ? 'animate-spin' : ''} /> Refresh
          </motion.button>
          <motion.button whileTap={{ scale: 0.94 }} whileHover={{ y: -1 }} onClick={handleExport}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 28px rgba(44,98,65,0.4)' }}>
            <Download size={15} /> Export CSV
          </motion.button>
        </div>
      </motion.div>

      {/* Summary */}
      <div className="scene grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((c, i) => {
          const Icon = c.icon
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 20, rotateX: -10 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.5, delay: i * 0.06 }}
              whileHover={{ y: -4, z: 26 }}
              style={{ transformStyle: 'preserve-3d' }}
              className="glass shine glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-4"
            >
              <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl" style={{ background: c.glow }} />
              <div className="flex items-start justify-between">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">{c.label}</p>
                <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}>
                  <Icon size={15} strokeWidth={2.3} />
                </div>
              </div>
              <div className="mt-2.5 text-[26px] font-extrabold leading-none tracking-tight text-slate-800">
                <CountUp value={c.value} />
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* Toolbar */}
      <div className="glass-strong glass-sheen depth-1 flex flex-col gap-3 rounded-3xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Activity Log</h3>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
            <Search size={17} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search activity…"
              className="w-40 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-48" />
          </div>
          <Chip options={['All', 'Super Admin', 'Employee']} value={role} onChange={setRole} />
          <div className="field flex items-center rounded-2xl px-3 py-2.5">
            <Select value={module} onChange={(e) => setModule(e.target.value)}
              className="min-w-[120px] bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none">
              <option value="">All Modules</option>
              {modules.map((m) => (<option key={m} value={m}>{m}</option>))}
            </Select>
          </div>
        </div>
      </div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
      >
        <div className="scroll-area overflow-x-auto">
          <div className="min-w-[1000px]">
            <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
              <span>Created At</span>
              <span>User Name</span>
              <span>Role</span>
              <span>Module</span>
              <span>Details</span>
            </div>
            <div key={refreshKey} className="scene space-y-1.5 p-2.5">
              <AnimatePresence mode="popLayout">
                {filtered.length > 0 ? (
                  filtered.map((e, i) => <Row key={e.id} e={e} index={i} />)
                ) : (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center gap-3 py-16 text-center">
                    <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                      <Inbox size={30} />
                    </div>
                    <p className="text-[15px] font-bold text-slate-600">No activity found</p>
                    <p className="text-[13px] text-slate-400">Try a different search or filter.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
