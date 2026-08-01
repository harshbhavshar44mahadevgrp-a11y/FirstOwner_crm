import { motion } from 'motion/react'
import { RefreshCw } from 'lucide-react'
import { ROLES } from '../../data/roles'

/* Har role dashboard ka header — kiska dashboard hai + kaunsa scope */
export default function RoleHeader({ user, roleId, subtitle, onReload, loading, right }) {
  const role = ROLES[roleId] || null
  const Icon = role?.icon
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening'

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.05 }}
      className="glass-strong glass-sheen mx-6 flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center md:justify-between"
    >
      <div className="flex items-start gap-3">
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${
          role?.badge || 'from-brand-500 to-accent-400'
        } text-white shadow-md`}>
          {Icon ? <Icon size={20} strokeWidth={2.1} /> : null}
        </div>
        <div>
          <h2 className="text-[17px] font-extrabold tracking-tight text-slate-800">
            {hello}, {user?.name || 'User'}
          </h2>
          <p className="mt-0.5 max-w-3xl text-[12px] font-medium leading-relaxed text-slate-500">
            <span className="font-bold text-brand-600">{role?.label || 'User'}</span> Dashboard · {subtitle}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {right}
        <motion.button
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={onReload}
          className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-colors hover:text-brand-600"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </motion.button>
      </div>
    </motion.section>
  )
}
