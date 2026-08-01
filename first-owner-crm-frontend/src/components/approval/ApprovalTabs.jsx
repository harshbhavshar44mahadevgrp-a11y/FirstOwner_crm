import { motion } from 'motion/react'
import { APPROVAL_TABS } from '../../data/approvals'

export default function ApprovalTabs({ active, setActive, counts }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.04 }}
      className="scene flex flex-wrap gap-2.5"
      style={{ perspective: 1000 }}
    >
      {APPROVAL_TABS.map((tab, i) => {
        const isActive = active === tab.id
        const Icon = tab.icon
        const count = counts?.[tab.id] ?? 0
        return (
          <motion.button
            key={tab.id}
            onClick={() => setActive(tab.id)}
            initial={{ opacity: 0, y: 12, rotateX: -20 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ delay: 0.06 + i * 0.05, duration: 0.4 }}
            whileHover={{ y: -3, z: 20 }}
            whileTap={{ scale: 0.96 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative"
          >
            {isActive && (
              <motion.span
                layoutId="approval-tab-active"
                className="absolute inset-0 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500"
                style={{ boxShadow: '0 12px 30px rgba(44,98,65,0.45)' }}
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span
              className={`relative z-10 flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13.5px] font-bold transition-colors ${
                isActive ? 'text-white' : 'glass text-slate-600 hover:text-brand-600'
              }`}
            >
              <Icon size={16} strokeWidth={2.2} />
              {tab.label}
              {count > 0 && (
                <span
                  className={`grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-extrabold tnum ${
                    isActive ? 'bg-white/25 text-white' : 'bg-amber-500/15 text-amber-600'
                  }`}
                >
                  {count}
                </span>
              )}
            </span>
          </motion.button>
        )
      })}
    </motion.div>
  )
}
