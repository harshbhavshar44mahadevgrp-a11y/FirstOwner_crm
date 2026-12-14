import { motion } from 'motion/react'
import { ListChecks, ArrowRight } from 'lucide-react'
import { formatINR } from '../../lib/format'

/* Sirf logged-in user ke naam par jo kaam pending hai */
export default function MyPendingWork({ rows, onNavigate, title = 'My Pending Work' }) {
  const list = rows || []
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.16 }}
      className="glass-strong glass-sheen overflow-hidden rounded-3xl"
    >
      <div className="flex items-center gap-3 border-b border-white/50 px-5 py-4">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm">
          <ListChecks size={17} strokeWidth={2.2} />
        </div>
        <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">{title}</h3>
      </div>

      <div className="px-5 py-2">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-1 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
          <span>Pending Work</span>
          <span className="text-right">Count</span>
          <span className="text-right">Amount</span>
          <span className="text-right">Action</span>
        </div>
        {list.map((r, i) => (
          <motion.div
            key={r.work}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.04 * i }}
            className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 rounded-xl px-3 py-2.5 text-[13px] transition-colors hover:bg-white/50"
          >
            <span className="font-semibold text-slate-700">{r.work}</span>
            <span className="text-right">
              <span className={`inline-flex min-w-7 justify-center rounded-full px-2 py-0.5 text-[12px] font-bold ${
                r.count > 0 ? 'bg-violet-500/12 text-violet-700' : 'bg-slate-400/12 text-slate-400'
              }`}>
                {r.count}
              </span>
            </span>
            <span className="text-right text-[12.5px] font-bold text-slate-600">
              {r.amount > 0 ? `₹${formatINR(r.amount)}` : '—'}
            </span>
            <span className="text-right">
              <button
                disabled={r.count === 0}
                onClick={() => r.count > 0 && onNavigate?.(r.page || 'bde-desk')}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand-600 to-accent-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition hover:brightness-110 disabled:opacity-30 disabled:shadow-none"
              >
                Open <ArrowRight size={12} />
              </button>
            </span>
          </motion.div>
        ))}
      </div>
    </motion.section>
  )
}
