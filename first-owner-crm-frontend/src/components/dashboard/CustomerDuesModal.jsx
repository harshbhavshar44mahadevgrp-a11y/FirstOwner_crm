import { motion, AnimatePresence } from 'motion/react'
import { X } from 'lucide-react'
import CustomerDuesPanel from './CustomerDuesPanel'

/*
 * Customer Baaki KPI par click — poori client list ek bade modal me, wahi
 * panel jo dashboard par hai (add, update, history sab uske andar hi hai).
 */
export default function CustomerDuesModal({ open, rows, onClose, onNavigate, onSaved }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] grid place-items-center p-4"
        >
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className="glass-strong depth-2 relative flex max-h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl"
          >
            <button
              onClick={onClose}
              className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-xl bg-white/80 text-slate-500 shadow-sm transition hover:bg-white"
            >
              <X size={16} />
            </button>
            <CustomerDuesPanel
              embedded
              rows={rows}
              onNavigate={(p) => { onClose?.(); onNavigate?.(p) }}
              onSaved={onSaved}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
