import { motion } from 'motion/react'
import { Power, BellRing, Send, IdCard } from 'lucide-react'

export default function SmsSummary({ automation, activeTriggers, logCount, senderId }) {
  const cards = [
    {
      id: 'automation',
      label: 'Automation',
      value: automation ? 'Enabled' : 'Disabled',
      icon: Power,
      grad: automation ? 'from-emerald-500 to-teal-500' : 'from-slate-400 to-slate-500',
      glow: automation ? 'rgba(53,148,99,0.3)' : 'rgba(110,109,98,0.25)',
    },
    {
      id: 'triggers',
      label: 'Active Triggers',
      value: `${activeTriggers} / 3`,
      icon: BellRing,
      grad: 'from-indigo-500 to-violet-500',
      glow: 'rgba(61,128,85,0.3)',
    },
    {
      id: 'logs',
      label: 'SMS Logs',
      value: String(logCount),
      icon: Send,
      grad: 'from-cyan-500 to-sky-500',
      glow: 'rgba(82,168,146,0.3)',
    },
    {
      id: 'sender',
      label: 'Sender ID',
      value: senderId || '—',
      icon: IdCard,
      grad: 'from-fuchsia-500 to-purple-500',
      glow: 'rgba(192,121,79,0.3)',
    },
  ]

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
            <div className="mt-2.5 truncate text-[20px] font-extrabold leading-none tracking-tight text-slate-800" title={c.value}>
              {c.value}
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}
