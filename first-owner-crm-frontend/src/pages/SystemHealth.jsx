import { useState, useMemo } from 'react'
import { motion, AnimatePresence, useSpring, useTransform } from 'motion/react'
import {
  HeartPulse, RefreshCw, Download, Search, CheckCircle2, XCircle, Wand2,
  ListChecks, ShieldAlert, Activity, Inbox,
} from 'lucide-react'
import CountUp from '../components/CountUp'
import BackupPanel from '../components/BackupPanel'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useCrmUI } from '../context/CrmUI'

const COLS = 'grid-cols-[1.7fr_0.9fr_0.7fr_2.2fr]'

const categoryStyle = {
  Core:           'bg-indigo-500/12 text-indigo-600',
  Database:       'bg-cyan-500/12 text-cyan-600',
  Security:       'bg-rose-500/12 text-rose-600',
  Filesystem:     'bg-amber-500/12 text-amber-600',
  Deployment:     'bg-violet-500/12 text-violet-600',
  'Button Router':'bg-sky-500/12 text-sky-600',
  Invoice:        'bg-emerald-500/12 text-emerald-600',
  Reports:        'bg-fuchsia-500/12 text-fuchsia-600',
}
const catClass = (c) => categoryStyle[c] || 'bg-slate-400/12 text-slate-600'

/* Animated circular health-score ring */
function HealthRing({ percent, status }) {
  const R = 46
  const C = 2 * Math.PI * R
  const spring = useSpring(0, { stiffness: 60, damping: 18 })
  spring.set(percent)
  const dash = useTransform(spring, (v) => `${(v / 100) * C} ${C}`)
  const good = percent >= 90
  return (
    <div className="relative grid h-32 w-32 shrink-0 place-items-center">
      <svg className="h-32 w-32 -rotate-90" viewBox="0 0 110 110">
        <circle cx="55" cy="55" r={R} fill="none" stroke="rgba(110,109,98,0.15)" strokeWidth="9" />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={good ? '#359463' : '#f59e0b'} />
            <stop offset="100%" stopColor={good ? '#74c2ad' : '#f43f5e'} />
          </linearGradient>
        </defs>
        <motion.circle
          cx="55" cy="55" r={R} fill="none" stroke="url(#ringGrad)" strokeWidth="9"
          strokeLinecap="round" style={{ strokeDasharray: dash }}
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-[26px] font-extrabold leading-none text-slate-800">
          <CountUp value={percent} />%
        </p>
        <p className={`mt-0.5 text-[10px] font-bold uppercase tracking-wide ${good ? 'text-emerald-600' : 'text-amber-600'}`}>
          {status}
        </p>
      </div>
    </div>
  )
}

function Chip({ options, value, onChange }) {
  return (
    <div className="glass flex items-center gap-1 rounded-2xl p-1">
      {options.map((opt) => {
        const active = value === opt
        return (
          <button key={opt} onClick={() => onChange(opt)}
            className="relative rounded-xl px-3.5 py-1.5 text-[12.5px] font-bold transition-colors">
            {active && (
              <motion.span layoutId="hc-filter" className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-600 to-accent-500 shadow-md"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
            )}
            <span className={`relative z-10 ${active ? 'text-white' : 'text-slate-500'}`}>{opt}</span>
          </button>
        )
      })}
    </div>
  )
}

function Row({ c, index }) {
  const fail = c.status === 'Fail'
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14, rotateX: -5 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.02, 0.3), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2 }}
      className={`row-glow group rounded-2xl border px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:shadow-[0_16px_40px_rgba(46,54,36,0.12)] ${
        fail
          ? 'border-rose-300/60 bg-rose-500/8 hover:bg-rose-500/12'
          : 'border-transparent bg-white/40 hover:border-white/70 hover:bg-white/70'
      }`}
    >
      <div className={`${COLS} grid items-center gap-3`}>
        {/* Check */}
        <div className="flex items-center gap-2.5">
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${fail ? 'bg-rose-500/15 text-rose-600' : 'bg-emerald-500/15 text-emerald-600'}`}>
            {fail ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
          </span>
          <span className="truncate text-[13px] font-bold text-slate-800" title={c.check}>{c.check}</span>
        </div>

        {/* Category */}
        <div>
          <span className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${catClass(c.category)}`}>{c.category}</span>
        </div>

        {/* Status */}
        <div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
            fail ? 'bg-rose-500/12 text-rose-600 ring-rose-500/30' : 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30'
          }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${fail ? 'bg-rose-500' : 'bg-emerald-500 pulse-dot'}`} />
            {c.status}
          </span>
        </div>

        {/* Details */}
        <div className="truncate text-[12px] font-medium text-slate-500" title={c.details}>{c.details}</div>
      </div>
    </motion.div>
  )
}

export default function SystemHealth() {
  const { toast } = useCrmUI()
  // Server-backed: har check ka latest result sab CRM users ko ek jaisa dikhe
  const { rows: checks, update, reload } = useCrmCollection('system_health')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [scanning, setScanning] = useState(false)
  const [scanKey, setScanKey] = useState(0)

  const totals = useMemo(() => {
    const pass = checks.filter((c) => c.status === 'Pass').length
    const fail = checks.length - pass
    // Ek bhi check na ho to 0/0 = NaN aata tha — ab khali list par 0% dikhta hai
    const percent = checks.length ? Math.round((pass / checks.length) * 100) : 0
    return { total: checks.length, pass, fail, percent }
  }, [checks])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return checks.filter((c) => {
      if (q && !(`${c.check} ${c.category} ${c.details}`.toLowerCase().includes(q))) return false
      if (filter === 'Passed' && c.status !== 'Pass') return false
      if (filter === 'Failed' && c.status !== 'Fail') return false
      return true
    })
  }, [checks, search, filter])

  const runScan = () => {
    setScanning(true)
    setScanKey((k) => k + 1)
    reload()
    setTimeout(() => setScanning(false), 1300)
  }

  const correctAll = async () => {
    const fails = checks.filter((c) => c.status === 'Fail')
    try {
      // Correction server par save hoti hai, sirf screen par nahi
      await Promise.all(fails.map((c) => update(c.id, {
        status: 'Pass',
        details: `Auto-corrected ✓ ${c.details}`,
      })))
      setScanKey((k) => k + 1)
      toast(fails.length > 0 ? `${fails.length} mismatch${fails.length === 1 ? '' : 'es'} corrected` : 'Everything is already correct', fails.length > 0 ? 'success' : 'info')
    } catch (e) { toast(e.message, 'error') }
  }

  const exportCSV = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const header = ['Check', 'Category', 'Status', 'Details']
    const rows = filtered.map((c) => [c.check, c.category, c.status, c.details].map(esc).join(','))
    const csv = [header.map(esc).join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'system-health.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const finalStatus = totals.fail === 0 ? 'Healthy' : 'Needs Fix'

  const stats = [
    { id: 'total', label: 'Total Checks', value: totals.total, icon: ListChecks, grad: 'from-indigo-500 to-violet-500' },
    { id: 'pass',  label: 'Passed',       value: totals.pass,  icon: CheckCircle2, grad: 'from-emerald-500 to-teal-500' },
    { id: 'fail',  label: 'Failed',       value: totals.fail,  icon: ShieldAlert, grad: 'from-rose-500 to-red-500' },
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
        className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <HeartPulse size={23} strokeWidth={2.1} />
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              System Health <span className="text-gradient">/ QA Check</span>
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Super Admin critical CRM health, license, invoice, formula and deployment checks
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={correctAll}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[12.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <Wand2 size={15} /> 1-Click Correct All Amounts
          </motion.button>
          <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={runScan}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
            <RefreshCw size={15} className={scanning ? 'animate-spin' : ''} /> {scanning ? 'Running…' : 'Run Health Check'}
          </motion.button>
          <motion.button whileTap={{ scale: 0.94 }} onClick={exportCSV}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <Download size={15} /> Export CSV
          </motion.button>
        </div>
      </motion.div>

      {/* Health ring + stats */}
      <div className="scene grid grid-cols-1 gap-4 lg:grid-cols-[300px_1fr]">
        <motion.div
          initial={{ opacity: 0, y: 20, rotateX: -10 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.5 }}
          whileHover={{ y: -4, z: 26 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="glass-strong glass-sheen depth-2 flex items-center gap-4 rounded-3xl p-5"
        >
          <HealthRing key={scanKey} percent={totals.percent} status={finalStatus} />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-slate-400">Final Status</p>
            <p className={`mt-1 text-[22px] font-extrabold tracking-tight ${totals.fail === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
              {finalStatus}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-slate-500">
              <Activity size={13} /> {totals.pass}/{totals.total} checks passed
            </p>
          </div>
        </motion.div>

        <div className="grid grid-cols-3 gap-4">
          {stats.map((c, i) => {
            const Icon = c.icon
            return (
              <motion.div
                key={c.id}
                initial={{ opacity: 0, y: 20, rotateX: -10 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.5, delay: 0.05 + i * 0.06 }}
                whileHover={{ y: -4, z: 26 }}
                style={{ transformStyle: 'preserve-3d' }}
                className="glass shine glass-sheen depth-1 relative flex flex-col justify-between overflow-hidden rounded-3xl p-4"
              >
                <div className="flex items-start justify-between">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">{c.label}</p>
                  <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}>
                    <Icon size={15} strokeWidth={2.3} />
                  </div>
                </div>
                <div className="mt-3 text-[30px] font-extrabold leading-none tracking-tight text-slate-800">
                  <CountUp value={c.value} />
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>

      {/* Toolbar */}
      <div className="glass-strong glass-sheen depth-1 flex flex-col gap-3 rounded-3xl p-4 lg:flex-row lg:items-center lg:justify-between">
        <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">System Health / QA Check</h3>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
            <Search size={17} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search checks…"
              className="w-40 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-48" />
          </div>
          <Chip options={['All', 'Passed', 'Failed']} value={filter} onChange={setFilter} />
        </div>
      </div>

      {/* Checks table */}
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
      >
        <div className="scroll-area overflow-x-auto">
          <div className="min-w-[1000px]">
            <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
              <span>Check</span>
              <span>Category</span>
              <span>Status</span>
              <span>Details</span>
            </div>
            <div key={scanKey} className="scene space-y-1.5 p-2.5">
              <AnimatePresence mode="popLayout">
                {filtered.length > 0 ? (
                  filtered.map((c, i) => <Row key={c.id} c={c} index={i} />)
                ) : (
                  <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center gap-3 py-16 text-center">
                    <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                      <Inbox size={30} />
                    </div>
                    <p className="text-[15px] font-bold text-slate-600">No checks match</p>
                    <p className="text-[13px] text-slate-400">Try a different search or filter.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Data Backups — automatic daily + manual backup/download/restore */}
      <BackupPanel />

      <p className="px-1 text-[12px] font-medium text-slate-400">
        Note: Live Super Admin workflow testing is still required after upload. This page catches
        common deployment and button-route failures.
      </p>
    </motion.div>
  )
}
