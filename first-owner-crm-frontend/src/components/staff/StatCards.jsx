import { motion } from 'motion/react'
import CountUp from '../CountUp'

/**
 * Config-driven KPI row.
 * cards: [{ id, label, value, prefix, decimals, icon, grad, glow }]
 */
export default function StatCards({ cards }) {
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
            <div
              className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl transition-opacity group-hover:opacity-90"
              style={{ background: c.glow }}
            />
            <div className="flex items-start justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">{c.label}</p>
              <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}>
                <Icon size={15} strokeWidth={2.2} />
              </div>
            </div>
            <div className="mt-2.5 text-[23px] font-extrabold leading-none tracking-tight text-slate-800">
              <CountUp value={c.value} prefix={c.prefix || ''} decimals={c.decimals || 0} />
              {c.suffix && <span className="text-[15px] font-bold text-slate-500">{c.suffix}</span>}
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
