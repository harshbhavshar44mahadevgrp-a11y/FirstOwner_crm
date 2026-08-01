import { motion } from 'motion/react'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts'
import {
  TrendingUp, Users, Eye, MousePointerClick, UserPlus, ShoppingBag, Wallet,
  Gauge, Activity, ArrowUpRight, Zap, Plus,
} from 'lucide-react'
import CountUp from '../CountUp'
import { compactINR, formatINR } from '../../lib/format'
import { AD_STATS, SPEND_SERIES } from '../../data/metaAds'

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const get = (k) => payload.find((p) => p.dataKey === k)?.value ?? 0
  return (
    <div className="glass-strong rounded-xl px-3 py-2 text-[12px] shadow-lg">
      <p className="mb-1 font-bold text-slate-700">{label}</p>
      <p className="font-semibold text-[#1877F2]">Spend: ₹{formatINR(get('spend'))}</p>
      <p className="font-semibold text-emerald-600">Leads: {get('leads')}</p>
    </div>
  )
}

// Meta se aaye live insights ke saath banta hai; account connect na ho to
// AD_STATS (ab sab zero) fallback hai.
const funnelOf = (s) => [
  { key: 'reach',       label: 'Reach',        value: s.reach,       icon: Users,              grad: 'from-violet-500 to-purple-500', pct: 100 },
  { key: 'impressions', label: 'Impressions',  value: s.impressions, icon: Eye,                grad: 'from-indigo-500 to-blue-500',   pct: 100 },
  { key: 'clicks',      label: 'Clicks',       value: s.clicks,      icon: MousePointerClick,  grad: 'from-sky-500 to-cyan-500',      pct: 46 },
  { key: 'leads',       label: 'Leads',        value: s.leads,       icon: UserPlus,           grad: 'from-emerald-500 to-teal-500',  pct: 22 },
  { key: 'conversions', label: 'Orders',     value: s.conversions, icon: ShoppingBag,        grad: 'from-amber-500 to-orange-500',  pct: 9 },
]

export default function Overview({ account, stats, onGoTab }) {
  const S = { ...AD_STATS, ...(stats || {}) }
  const FUNNEL = funnelOf(S)
  const usedPct = account.spendCap ? Math.round((account.spentThisMonth / account.spendCap) * 100) : 0

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Spend & leads chart */}
        <motion.div
          initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="glass-strong glass-sheen depth-2 rounded-3xl p-5 lg:col-span-2"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-[#1877F2] to-indigo-500 text-white shadow-lg">
                <TrendingUp size={19} strokeWidth={2.1} />
              </div>
              <div>
                <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Spend &amp; Leads — Last 14 Days</h3>
                <p className="text-[12px] font-medium text-slate-500">Daily ad spend vs leads generated</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-[12px] font-bold">
              <span className="flex items-center gap-1.5 text-[#1877F2]"><span className="h-2.5 w-2.5 rounded-full bg-[#1877F2]" /> Spend</span>
              <span className="flex items-center gap-1.5 text-emerald-600"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Leads</span>
            </div>
          </div>

          <div className="h-[268px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={SPEND_SERIES} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gSpend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1877F2" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#1877F2" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#359463" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#359463" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(110,109,98,0.14)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: '#a5a294', fontSize: 10, fontWeight: 700 }} axisLine={false} tickLine={false} interval={1} />
                <YAxis yAxisId="l" tick={{ fill: '#a5a294', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => compactINR(v)} />
                <YAxis yAxisId="r" orientation="right" tick={{ fill: '#a5a294', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(61,128,85,0.25)', strokeWidth: 2 }} />
                <Area yAxisId="l" dataKey="spend" name="Spend" type="monotone" stroke="#1877F2" strokeWidth={2.6} fill="url(#gSpend)" dot={false} activeDot={{ r: 5 }} />
                <Area yAxisId="r" dataKey="leads" name="Leads" type="monotone" stroke="#359463" strokeWidth={2.6} fill="url(#gLeads)" dot={false} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Account health */}
        <motion.div
          initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}
          className="glass-strong glass-sheen depth-2 flex flex-col rounded-3xl p-5"
        >
          <div className="mb-3 flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg">
              <Gauge size={19} strokeWidth={2.1} />
            </div>
            <div>
              <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Account Health</h3>
              <p className="text-[12px] font-medium text-slate-500">{account.connected ? 'Active' : 'Demo data'} · No policy issues</p>
            </div>
          </div>

          {/* Balance */}
          <div className="rounded-2xl bg-gradient-to-br from-[#1877F2]/10 to-violet-500/10 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Wallet Balance</p>
            <p className="mt-1 text-[26px] font-extrabold tracking-tight text-slate-800">
              <CountUp value={account.balance} prefix="₹" />
            </p>
            <button
              onClick={() => onGoTab?.('wallet')}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1877F2] to-indigo-500 px-3.5 py-2 text-[12px] font-bold text-white shadow-md hover:shadow-lg transition-shadow"
            >
              <Plus size={14} strokeWidth={2.8} /> Add Funds
            </button>
          </div>

          {/* Spend cap meter */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-[12px] font-bold">
              <span className="text-slate-500">Monthly Spend</span>
              <span className="text-slate-700 tnum">₹{formatINR(account.spentThisMonth)} / ₹{compactINR(account.spendCap)}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-200/70">
              <motion.div
                initial={{ width: 0 }} animate={{ width: `${usedPct}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-[#1877F2] to-violet-500"
              />
            </div>
            <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{usedPct}% of spend cap used this month</p>
          </div>

          <div className="mt-auto grid grid-cols-2 gap-2.5 pt-4">
            <div className="rounded-2xl bg-white/50 p-3 text-center">
              <p className="text-[11px] font-bold text-slate-400">ROAS</p>
              <p className="text-[18px] font-extrabold text-emerald-600">{S.roas}x</p>
            </div>
            <div className="rounded-2xl bg-white/50 p-3 text-center">
              <p className="text-[11px] font-bold text-slate-400">Cost / Lead</p>
              <p className="text-[18px] font-extrabold text-[#1877F2]">₹{S.cpl}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Conversion funnel */}
      <motion.div
        initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.12 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5"
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg">
            <Activity size={19} strokeWidth={2.1} />
          </div>
          <div>
            <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Conversion Funnel</h3>
            <p className="text-[12px] font-medium text-slate-500">Reach se order tak — this month ka journey</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {FUNNEL.map((f, i) => {
            const Icon = f.icon
            return (
              <motion.div
                key={f.key}
                initial={{ opacity: 0, y: 20, rotateX: -12 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: 0.5, delay: 0.1 + i * 0.07 }}
                whileHover={{ y: -4 }}
                className="glass shine glass-sheen depth-1 relative overflow-hidden rounded-2xl p-4"
              >
                <div className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${f.grad} text-white shadow-sm`}>
                  <Icon size={16} strokeWidth={2.2} />
                </div>
                <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">{f.label}</p>
                <p className="text-[21px] font-extrabold leading-tight tracking-tight text-slate-800">
                  <CountUp value={f.value} />
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
                  <motion.div
                    initial={{ width: 0 }} animate={{ width: `${f.pct}%` }} transition={{ duration: 0.9, delay: 0.2 + i * 0.07 }}
                    className={`h-full rounded-full bg-gradient-to-r ${f.grad}`}
                  />
                </div>
                {i < FUNNEL.length - 1 && (
                  <span className="pointer-events-none absolute -right-2 top-1/2 z-10 hidden -translate-y-1/2 text-slate-300 md:block">
                    <ArrowUpRight size={16} />
                  </span>
                )}
              </motion.div>
            )
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 px-4 py-3">
          <Zap size={16} className="text-emerald-600" />
          <p className="text-[12.5px] font-semibold text-slate-600">
            <span className="font-extrabold text-emerald-700">Insight:</span> Saputara Camp campaign ka CPL sabse kam (₹35) hai — budget yahan badhane se aur leads aa sakti hain.
          </p>
        </div>
      </motion.div>
    </div>
  )
}
