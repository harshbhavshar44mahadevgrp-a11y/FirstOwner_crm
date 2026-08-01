import { motion } from 'motion/react'
import { ShieldCheck, PartyPopper, ArrowRight } from 'lucide-react'
import { pendingApprovalRows } from '../data/dashboardExtra'

export default function PendingApprovalSummary({ rows: liveRows, onNavigate }) {
  const rows = liveRows || pendingApprovalRows
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.05 }}
      className="glass-strong glass-sheen depth-2 mx-6 overflow-hidden rounded-3xl"
    >
      <div className="flex items-center gap-3 border-b border-white/50 px-5 py-4">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm">
          <ShieldCheck size={17} strokeWidth={2.2} />
        </div>
        <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Pending Approval Summary</h3>
      </div>

      <div className="px-5 py-3">
        <div className="grid grid-cols-[1.5fr_1fr_1fr] px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
          <span>Approval Type</span>
          <span className="text-center">Pending</span>
          <span className="text-right">Action</span>
        </div>

        {rows.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
            className="my-2 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-emerald-300/60 bg-emerald-500/5 px-6 py-8 text-center"
          >
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
              <PartyPopper size={22} />
            </div>
            <p className="text-[14px] font-bold text-slate-700">No pending approval found</p>
            <p className="max-w-lg text-[12.5px] font-medium text-slate-400">
              Expenses, refunds, leaves, salary and signup approvals will
              appear here.
            </p>
          </motion.div>
        ) : (
          rows.map((r, i) => (
            <motion.div
              key={r.type}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.05 * i }}
              className="grid grid-cols-[1.5fr_1fr_1fr] items-center rounded-xl px-3 py-2.5 text-[13.5px] transition-colors hover:bg-white/50"
            >
              <span className="font-semibold text-slate-700">{r.type}</span>
              <span className="text-center">
                <span className="inline-flex min-w-7 justify-center rounded-full bg-violet-500/12 px-2 py-0.5 text-[12px] font-bold text-violet-700">
                  {r.pending}
                </span>
              </span>
              <span className="text-right">
                <button
                  onClick={() => onNavigate?.(r.page || 'approval')}
                  className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand-600 to-accent-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition hover:brightness-110"
                >
                  Open <ArrowRight size={12} />
                </button>
              </span>
            </motion.div>
          ))
        )}
      </div>
    </motion.section>
  )
}
