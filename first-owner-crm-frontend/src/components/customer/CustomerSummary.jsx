import { motion } from 'motion/react'
import { Users, Wallet, HandCoins, Clock } from 'lucide-react'
import CountUp from '../CountUp'

const cards = [
  { id: 'count',    label: 'Customers',      key: 'count',    icon: Users,     grad: 'from-sky-500 to-blue-500',       glow: 'rgba(141,151,84,0.32)', plain: true },
  { id: 'business', label: 'Total Business', key: 'business', icon: Wallet,    grad: 'from-indigo-500 to-violet-500',  glow: 'rgba(61,128,85,0.32)' },
  { id: 'paid',     label: 'Total Paid',     key: 'paid',     icon: HandCoins, grad: 'from-emerald-500 to-teal-500',   glow: 'rgba(53,148,99,0.32)' },
  { id: 'pending',  label: 'Total Pending',  key: 'pending',  icon: Clock,     grad: 'from-rose-500 to-pink-500',      glow: 'rgba(244,63,94,0.32)' },
]

export default function CustomerSummary({ totals }) {
  return (
    <div className="scene grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((c, i) => {
        const Icon = c.icon
        return (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 20, rotateX: -10 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.5, delay: i * 0.06 }}
            whileHover={{ y: -5, z: 28 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="glass shine glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-4"
          >
            <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl transition-opacity group-hover:opacity-90" style={{ background: c.glow }} />
            <div className="flex items-start justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">{c.label}</p>
              <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}>
                <Icon size={15} strokeWidth={2.2} />
              </div>
            </div>
            <div className="mt-2.5 text-[23px] font-extrabold leading-none tracking-tight text-slate-800">
              <CountUp value={totals[c.key]} prefix={c.plain ? '' : '₹'} />
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
