import { motion } from 'motion/react'
import {
  TrendingUp, TrendingDown, Minus, Wallet, Users, Route, ShieldCheck, ReceiptText,
  Banknote, HandCoins, PhoneCall, UserCheck, CalendarCheck, Target, Clock,
} from 'lucide-react'
import CountUp from '../CountUp'
import { accentMap } from '../../lib/format'

/* Icon `icon` naam se aata hai — role dashboards apne hisaab se choose karte hain */
const ICONS = {
  money: Banknote, collection: HandCoins, pending: Wallet, order: ReceiptText,
  lead: UserCheck, call: PhoneCall, service: Route, approval: ShieldCheck,
  attendance: CalendarCheck, team: Users, target: Target, time: Clock,
}

export default function StatCard({ kpi, index = 0 }) {
  const a = accentMap[kpi.accent] || accentMap.indigo
  const Icon = ICONS[kpi.icon] || Wallet
  const TrendIcon = kpi.trend > 0 ? TrendingUp : kpi.trend < 0 ? TrendingDown : Minus
  const trendColor = kpi.trend > 0
    ? 'text-emerald-600 bg-emerald-500/12'
    : kpi.trend < 0 ? 'text-rose-600 bg-rose-500/12' : 'text-slate-500 bg-slate-400/12'

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -5 }}
      className="glass shine glass-sheen group relative overflow-hidden rounded-3xl p-4"
    >
      <div
        className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl transition-opacity group-hover:opacity-90"
        style={{ background: a.glow }}
      />
      <div className={`accent-bar mb-3.5 w-9 bg-gradient-to-r ${a.grad}`} />

      <div className="flex items-start justify-between">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">
          {kpi.label}
        </p>
        <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${a.grad} text-white shadow-sm`}>
          <Icon size={15} strokeWidth={2.2} />
        </div>
      </div>

      <div className="mt-2 text-[24px] font-extrabold leading-none tracking-tight text-slate-800">
        {kpi.text !== undefined
          ? <span className="text-[20px]">{kpi.text}</span>
          : <CountUp value={kpi.value} decimals={kpi.decimals || 0} prefix={kpi.prefix} suffix={kpi.suffix} />}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        {kpi.trend !== undefined ? (
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${trendColor}`}>
            <TrendIcon size={12} />
            {kpi.trend === 0 ? '—' : `${Math.abs(kpi.trend)}%`}
          </span>
        ) : <span />}
        {kpi.sub && <span className="truncate text-[10.5px] font-semibold text-slate-400">{kpi.sub}</span>}
      </div>
    </motion.div>
  )
}
