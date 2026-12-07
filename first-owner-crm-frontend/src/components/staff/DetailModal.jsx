import { motion, AnimatePresence } from 'motion/react'
import { X } from 'lucide-react'
import { gradFor } from './ui'

/**
 * Read-only detail viewer for View / Profile actions.
 * props: open, title, subtitle, name, items:[{ label, value }], onClose
 */
export default function DetailModal({ open, title, subtitle, name, items = [], onClose }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] grid place-items-center p-4"
        >
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-brand-500/20 bg-slate-900/80 px-6 py-4 backdrop-blur">
              <div className="min-w-0">
                <h3 className="text-[16px] font-extrabold tracking-tight text-slate-100">{title}</h3>
                {subtitle && <p className="mt-0.5 text-[12px] font-medium text-slate-400">{subtitle}</p>}
              </div>
              <button onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-700 hover:bg-slate-800 hover:text-slate-200 transition-colors">
                <X size={17} />
              </button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 overflow-y-auto p-6 bg-slate-900/50">
              {/* Written in the popup palette (dark classes are flipped to light inside
                  popups by index.css), so text stays readable. */}
              {name && (
                <div className="mb-4 flex items-center gap-2.5">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(name)} text-[13px] font-bold text-white shadow-sm`}>
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <p className="truncate text-[14px] font-extrabold text-slate-100">{name}</p>
                </div>
              )}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {items.map((it, i) => (
                  <motion.div
                    key={it.label}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: Math.min(i * 0.035, 0.3) }}
                    className={`rounded-2xl border border-slate-700/70 bg-slate-950 p-3.5 shadow-sm ${it.full ? 'sm:col-span-2' : ''}`}
                  >
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">{it.label}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[14px] font-extrabold text-slate-100">{it.value ?? '—'}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
