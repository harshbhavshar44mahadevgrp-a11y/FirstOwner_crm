import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { Search, RefreshCw, CheckCircle2, Clock, Check, X } from 'lucide-react'
import CountUp from '../components/CountUp'
import ApprovalTabs from '../components/approval/ApprovalTabs'
import ApprovalTable from '../components/approval/ApprovalTable'
import { APPROVAL_TABS } from '../data/approvals'
import { useCrmCollection } from '../lib/useCrmCollection'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const EXPORT_COLS = [
  { key: 'type', label: 'Approval Type' },
  { key: 'name', label: 'Name / Details' },
  { key: 'detail', label: 'Detail' },
  { key: 'service', label: 'Service / Requirement' },
  { key: 'date', label: 'Date' },
  { key: 'amount', label: 'Amount', value: (r) => (r.amount != null ? r.amount : '') },
  { key: 'submittedBy', label: 'Submitted By' },
  { key: 'status', label: 'Status' },
  { key: 'source', label: 'Source' },
]

export default function Approval() {
  const { toast, confirm, setExporter } = useCrmUI()
  // Server-backed: wahi `approvals` collection jo dashboard ki pending queue padhta hai.
  const { rows, update, reload } = useCrmCollection('approvals')
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [spin, setSpin] = useState(false)

  const onDecide = async (row, status) => {
    if (status === 'Rejected') {
      const ok = await confirm({
        title: `Reject "${row.type}"?`,
        message: `${row.name} ka request reject ho jayega.`,
        confirmLabel: 'Reject',
        tone: 'rose',
      })
      if (!ok) return
    }
    try {
      await update(row.id, { status })
      toast(
        status === 'Approved' ? `${row.name} approved` : `${row.name} rejected`,
        status === 'Approved' ? 'success' : 'warn'
      )
    } catch (e) { toast(e.message, 'error') }
  }

  const onSource = (row) => toast(`Source: ${row.source}`, 'info')

  // Pending counts per tab (drives tab badges + stat card)
  const counts = useMemo(() => {
    const c = { all: 0 }
    APPROVAL_TABS.forEach((t) => { if (t.id !== 'all') c[t.id] = 0 })
    rows.forEach((r) => {
      if (r.status === 'Pending') {
        c.all += 1
        c[r.category] = (c[r.category] || 0) + 1
      }
    })
    return c
  }, [rows])

  const inTab = useMemo(
    () => (tab === 'all' ? rows : rows.filter((r) => r.category === tab)),
    [rows, tab]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return inTab
    return inTab.filter((r) =>
      `${r.type} ${r.name} ${r.detail} ${r.service} ${r.submittedBy}`.toLowerCase().includes(q)
    )
  }, [inTab, search])

  const decidedCount = useMemo(
    () => ({
      approved: rows.filter((r) => r.status === 'Approved').length,
      rejected: rows.filter((r) => r.status === 'Rejected').length,
    }),
    [rows]
  )

  const refresh = () => {
    setSpin(true)
    reload()
    setTimeout(() => setSpin(false), 1000)
    toast('Approvals refreshed', 'info')
  }

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-approvals', filtered, EXPORT_COLS))
  }, [filtered, setExporter])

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
        className="flex items-center gap-3 pt-1"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <CheckCircle2 size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Approvals &amp; <span className="text-gradient">Signoffs</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            Payment, employee and project approvals in one workspace
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <ApprovalTabs active={tab} setActive={setTab} counts={counts} />

      {/* Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.06 }}
        className="glass-strong glass-sheen depth-1 rounded-3xl p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">
              {APPROVAL_TABS.find((t) => t.id === tab)?.label}
            </h3>
            <p className="mt-1 max-w-2xl text-[12.5px] font-medium text-slate-500">
              Payment, expense, leave, advance salary, signup, employee, claim and
              project approvals — all at one place. Order pending approvals are inside Clients
              &amp; Accounts.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
              <Search size={17} className="text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search approvals…"
                className="w-40 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-52"
              />
            </div>
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.94 }}
              onClick={refresh}
              className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
            >
              <RefreshCw size={16} className={spin ? 'animate-spin' : ''} />
              Refresh
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Stat cards */}
      <div className="scene grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { id: 'pending',  label: 'Pending Approval', value: counts.all,          icon: Clock, grad: 'from-amber-400 to-orange-500', glow: 'rgba(245,158,11,0.3)', sub: 'pending approval' },
          { id: 'approved', label: 'Approved',         value: decidedCount.approved, icon: Check, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', sub: 'this session' },
          { id: 'rejected', label: 'Rejected',         value: decidedCount.rejected, icon: X,     grad: 'from-rose-500 to-pink-500',   glow: 'rgba(244,63,94,0.3)',  sub: 'this session' },
        ].map((c, i) => {
          const Icon = c.icon
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 20, rotateX: -10 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.5, delay: i * 0.06 }}
              whileHover={{ y: -4, z: 26 }}
              style={{ transformStyle: 'preserve-3d' }}
              className="glass shine glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-5"
            >
              <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl" style={{ background: c.glow }} />
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-slate-400">{c.label}</p>
                <div className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}>
                  <Icon size={16} strokeWidth={2.6} />
                </div>
              </div>
              <div className="mt-2 text-[34px] font-extrabold leading-none tracking-tight text-slate-800">
                <CountUp value={c.value} />
              </div>
              <p className="mt-1.5 text-[12px] font-semibold text-slate-400">{c.sub}</p>
            </motion.div>
          )
        })}
      </div>

      {/* Table */}
      <ApprovalTable items={filtered} onDecide={onDecide} onSource={onSource} />
    </motion.div>
  )
}
