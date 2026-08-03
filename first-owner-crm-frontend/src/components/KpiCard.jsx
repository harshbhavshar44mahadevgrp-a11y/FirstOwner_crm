import { motion } from 'motion/react'
import { TrendingUp, TrendingDown, Minus, Wallet, Users, Briefcase, ShieldCheck, ReceiptText, Banknote, HandCoins, PiggyBank, UserCheck } from 'lucide-react'
import CountUp from './CountUp'
import { accentMap } from '../lib/format'

const iconFor = {
  business: Banknote, collection: HandCoins, expense: ReceiptText, netcash: PiggyBank,
  pending: Wallet, approval: ShieldCheck, orders: ReceiptText, balance: Wallet,
  leads: UserCheck, clients: Briefcase, employees: Users,
}

function Sparkline({ points, color }) {
  if (!points) return null
  const max = Math.max(...points)
  const min = Math.min(...points)
  const range = max - min || 1
  const w = 100
  const h = 30
  const step = w / (points.length - 1)
  const coords = points.map((p, i) => [i * step, h - ((p - min) / range) * h])
  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(' ')
  const area = `${line} L${w},${h} L0,${h} Z`
  const gid = `spark-${color.replace(/[^a-z0-9]/gi, '')}`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" preserveAspectRatio="none">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.2, ease: 'easeInOut' }}
      />
    </svg>
  )
}

export default function KpiCard({ kpi, index, spark, onClick }) {
  const a = accentMap[kpi.accent] || accentMap.indigo
  const Icon = iconFor[kpi.id] || Wallet
  const TrendIcon = kpi.trend > 0 ? TrendingUp : kpi.trend < 0 ? TrendingDown : Minus
  const trendColor = kpi.trend > 0 ? 'text-emerald-600 bg-emerald-500/12' : kpi.trend < 0 ? 'text-rose-600 bg-rose-500/12' : 'text-slate-500 bg-slate-400/12'

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -5 }}
      onClick={onClick}
      className={`glass shine glass-sheen group relative overflow-hidden rounded-3xl p-4 ${onClick ? 'cursor-pointer hover:border-brand-500/50' : ''}`}
    >
      {/* Accent glow blob */}
      <div
        className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl transition-opacity group-hover:opacity-90"
        style={{ background: a.glow }}
      />
      <div className={`accent-bar mb-3.5 w-9 bg-gradient-to-r ${a.grad}`} />

      <div className="flex items-start justify-between">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">
          {kpi.label}
        </p>
        <div
          className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${a.grad} text-white shadow-sm`}
        >
          <Icon size={15} strokeWidth={2.2} />
        </div>
      </div>

      <div className="mt-2 text-[24px] font-extrabold leading-none tracking-tight text-slate-800">
        <CountUp value={kpi.value} decimals={kpi.decimals || 0} prefix={kpi.prefix} />
      </div>

      <div className="mt-3 flex items-end justify-between gap-2">
        {kpi.trend !== undefined && (
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${trendColor}`}>
            <TrendIcon size={12} />
            {kpi.trend === 0 ? '—' : `${Math.abs(kpi.trend)}%`}
          </span>
        )}
        <div className="h-8 flex-1">
          {spark && <Sparkline points={spark} color={a.text} />}
        </div>
      </div>
    </motion.div>
  )
}
