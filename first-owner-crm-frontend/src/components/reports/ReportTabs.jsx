import { motion } from 'motion/react'
import { REPORT_TABS } from '../../data/reports'

export default function ReportTabs({ active, setActive }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.04 }}
      className="scene flex flex-wrap gap-2.5"
      style={{ perspective: 1000 }}
    >
      {REPORT_TABS.map((tab, i) => {
        const isActive = active === tab.id
        const Icon = tab.icon
        return (
          <motion.button
            key={tab.id}
            onClick={() => setActive(tab.id)}
            initial={{ opacity: 0, y: 14, rotateX: -22 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ delay: 0.06 + i * 0.05, duration: 0.42 }}
            whileHover={{ y: -3, z: 22 }}
            whileTap={{ scale: 0.96 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative"
          >
            {isActive && (
              <motion.span
                layoutId="report-tab-active"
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
            </span>
          </motion.button>
        )
      })}
    </motion.div>
  )
}
