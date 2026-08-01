import { useMemo } from 'react'
import { motion } from 'motion/react'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import { Crown, ArrowUpRight, Inbox, Send, Landmark } from 'lucide-react'
import CountUp from './CountUp'
import { commandKpis, revenueSeries } from '../data/mockData'
import { accentMap, compactINR } from '../lib/format'
import { scopeKpis, scopeSeries } from '../lib/scope'

const actions = [
  { id: 'receive', label: 'Open Receive Master', icon: Inbox, page: 'receive-master' },
  { id: 'payment', label: 'Open Payment Master', icon: Send, page: 'payment-master' },
  { id: 'accounts', label: 'Open Accounts', icon: Landmark, page: 'account-reports' },
]

function MiniKpi({ kpi, index }) {
  const a = accentMap[kpi.accent] || accentMap.indigo
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: index * 0.04 }}
      whileHover={{ y: -4 }}
      className="glass shine relative overflow-hidden rounded-2xl p-3.5"
    >
      <div
        className="pointer-events-none absolute -right-4 -top-6 h-16 w-16 rounded-full opacity-50 blur-2xl"
        style={{ background: a.glow }}
      />
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full bg-gradient-to-r ${a.grad}`} />
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{kpi.label}</p>
      </div>
      <div className="mt-1.5 text-[20px] font-extrabold tracking-tight text-slate-800">
        <CountUp value={kpi.value} decimals={kpi.decimals || 0} prefix={kpi.prefix} />
      </div>
      <p className="mt-1 text-[11px] font-medium text-slate-400">{kpi.sub}</p>
    </motion.div>
  )
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-strong rounded-xl px-3 py-2 text-[12px] shadow-lg">
      <p className="mb-1 font-bold text-slate-700">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="font-semibold" style={{ color: p.color }}>
          {p.dataKey === 'expense' ? 'Expense' : 'Collection'}: ₹{compactINR(p.value)}
        </p>
      ))}
    </div>
  )
}

export default function CommandCenter({
  onNavigate, audience = 'All Team', period = 'This Month',
  kpis: liveKpis, revenue: liveRevenue, rangeLabel,
}) {
  // Live data mile to wahi (already scoped); warna purana fallback
  const kpis = useMemo(
    () => liveKpis || scopeKpis(commandKpis, audience, period),
    [liveKpis, audience, period],
  )
  const revenue = useMemo(
    () => liveRevenue || scopeSeries(revenueSeries, audience, period, ['collection', 'expense']),
    [liveRevenue, audience, period],
  )

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.1 }}
      className="glass-strong glass-sheen mx-6 rounded-3xl p-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
            <Crown size={20} strokeWidth={2.2} />
          </div>
          <div>
            <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">
              Super Admin <span className="text-gradient">Command Center</span>
            </h2>
            <p className="mt-0.5 max-w-3xl text-[12px] font-medium text-slate-500">
              {rangeLabel || '2026-07-01 to 2026-07-31'} · collection (paisa aaya) vs expense (paisa gaya)
              by approved payment date · account balance by live cash ledger
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {actions.map((act) => {
            const Icon = act.icon
            return (
              <motion.button
                key={act.id}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => onNavigate?.(act.page)}
                className="glass shine flex items-center gap-2 rounded-2xl px-3.5 py-2 text-[12.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
              >
                <Icon size={15} />
                {act.label}
                <ArrowUpRight size={14} className="text-slate-400" />
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* Revenue chart — full width */}
      <div className="mt-5 glass glass-sheen rounded-2xl p-4">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <p className="text-[13px] font-bold text-slate-700">Collection vs Expense</p>
            <p className="text-[11px] font-medium text-slate-400">Last 7 days</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full bg-indigo-500" /> Expense
            </span>
            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full bg-cyan-500" /> Collection
            </span>
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenue} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gExpense" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3d8055" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#3d8055" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="gCollection" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#52a892" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#52a892" stopOpacity="0" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="rgba(110,109,98,0.14)" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#a5a294', fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#a5a294', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => compactINR(v)} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(61,128,85,0.3)', strokeWidth: 1 }} />
              <Area type="monotone" dataKey="expense" stroke="#3d8055" strokeWidth={2.5} fill="url(#gExpense)" animationDuration={1400} />
              <Area type="monotone" dataKey="collection" stroke="#52a892" strokeWidth={2.5} fill="url(#gCollection)" animationDuration={1400} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.section>
  )
}
