import { motion } from 'motion/react'
import { Zap } from 'lucide-react'

/*
 * Role ke hisaab se quick action buttons. Har action sirf ek nav id par
 * jaata hai — koi naya data flow nahi, bas shortcut.
 */
export default function QuickActions({ actions, onNavigate, title = 'My Quick Actions', subtitle }) {
  if (!actions?.length) return null
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen mx-6 rounded-3xl p-5"
    >
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md">
          <Zap size={20} strokeWidth={2.1} />
        </div>
        <div>
          <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">{title}</h2>
          <p className="mt-0.5 text-[12px] font-medium text-slate-500">
            {subtitle || 'Daily work — open in one click.'}
          </p>
        </div>
      </div>

      {/* Cards share the row evenly, so a short list does not leave an empty gap on the right */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        {actions.map((a, i) => {
          const Icon = a.icon
          return (
            <motion.button
              key={a.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4, delay: 0.05 + i * 0.04 }}
              whileHover={{ y: -4, scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate?.(a.page)}
              // The primary card must not get `glass`: its white background would hide the gradient (white text on white).
              className={`shine flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left transition-colors ${
                a.primary ? 'bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-lg' : 'glass text-slate-700 hover:text-brand-600'
              }`}
            >
              <span
                className={`grid h-9 w-9 place-items-center rounded-xl ${
                  a.primary ? 'bg-white/20 text-white' : `bg-gradient-to-br ${a.grad || 'from-brand-500 to-accent-400'} text-white shadow-sm`
                }`}
              >
                <Icon size={16} strokeWidth={2.2} />
              </span>
              <span className="text-[12.5px] font-extrabold leading-tight">{a.label}</span>
              {a.hint && <span className={`-mt-1.5 text-[11px] font-medium ${a.primary ? 'text-white/75' : 'text-slate-400'}`}>{a.hint}</span>}
            </motion.button>
          )
        })}
      </div>
    </motion.section>
  )
}
