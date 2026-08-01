import { motion } from 'motion/react'
import { Files, UserPlus, Wallet, ShieldCheck, BadgeCheck } from 'lucide-react'
import CountUp from '../CountUp'

const CARDS = [
  { key: 'total',          filter: 'all',            label: 'Total Forms',          icon: Files,       grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.3)' },
  { key: 'registration',   filter: 'Registration',   label: 'Customer Registration', icon: UserPlus,   grad: 'from-sky-500 to-blue-500',      glow: 'rgba(141,151,84,0.3)' },
  { key: 'verifyPayment',  filter: 'Verify Payment', label: 'Verify Payment',       icon: Wallet,      grad: 'from-amber-500 to-orange-500',  glow: 'rgba(245,158,11,0.3)' },
  { key: 'approvalMaster', filter: 'approvalMaster', label: 'Approval Master',      icon: ShieldCheck, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)' },
  { key: 'approved',       filter: 'Approved',       label: 'Approved',             icon: BadgeCheck,  grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.3)' },
]

export default function RegistrationStats({ stats, activeFilter, onFilter }) {
  return (
    <div className="space-y-3">
      <div className="scene grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {CARDS.map((c, i) => {
          const Icon = c.icon
          const active = activeFilter === c.filter
          return (
            <motion.button
              key={c.key}
              initial={{ opacity: 0, y: 20, rotateX: -10 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.5, delay: i * 0.06 }}
              whileHover={{ y: -5, z: 28 }}
              whileTap={{ scale: 0.97 }}
              style={{ transformStyle: 'preserve-3d' }}
              onClick={() => onFilter(active ? 'all' : c.filter)}
              className={`glass shine glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-4 text-left transition-shadow ${
                active ? 'ring-2 ring-brand-500/60' : ''
              }`}
            >
              <div
                className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl transition-opacity group-hover:opacity-90"
                style={{ background: c.glow }}
              />
              <div className="flex items-start justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">{c.label}</p>
                <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}>
                  <Icon size={15} strokeWidth={2.2} />
                </div>
              </div>
              <div className="mt-2.5 text-[24px] font-extrabold leading-none tracking-tight text-slate-800">
                <CountUp key={stats[c.key]} value={stats[c.key]} duration={0.9} />
              </div>
            </motion.button>
          )
        })}
      </div>

      {/* Status breakdown */}
      <div className="glass rounded-2xl px-4 py-2.5 text-[12px] font-medium text-slate-500">
        <span className="font-bold text-slate-600">Status:</span>{' '}
        <span className="text-emerald-600">Order Approved ({stats.approved})</span> ·{' '}
        <span className="text-rose-600">Order Rejected ({stats.rejected})</span> ·{' '}
        <span className="text-slate-500">Deleted ({stats.deleted})</span> ·{' '}
        <span className="text-violet-600">Payment Confirmed - Sent For Order Approval ({stats.sentForApproval})</span> ·{' '}
        <span className="text-indigo-600">Pending Approval ({stats.pendingApproval})</span> ·{' '}
        <span className="text-amber-600">Verify Payment ({stats.verifyPayment})</span>
      </div>
    </div>
  )
}
