import { motion } from 'motion/react'
import { CheckCircle2, ArrowUpRight, Inbox } from 'lucide-react'

export default function ApprovalMaster({ onNavigate, rows = [] }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.15 }}
      className="glass-strong glass-sheen depth-2 mx-6 overflow-hidden rounded-3xl"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-white/50 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm">
            <CheckCircle2 size={19} strokeWidth={2.2} />
          </div>
          <div>
            <h2 className="text-[16px] font-extrabold tracking-tight text-slate-800">Approval Master</h2>
            <p className="mt-0.5 max-w-2xl text-[12px] font-medium text-slate-500">
              All approval requests are managed from one place. Summary above shows full pending
              approval load.
            </p>
          </div>
        </div>
        <motion.button
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => onNavigate?.('approval')}
          className="shine flex items-center gap-2 self-start rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
          style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
        >
          Open Approval Master <ArrowUpRight size={15} />
        </motion.button>
      </div>

      {/* Body */}
      <div className="px-5 py-3">
        <div className="grid grid-cols-[1.6fr_1fr] px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
          <span>Approval Type</span>
          <span className="text-right">Pending</span>
        </div>
        {rows.length > 0 ? (
          rows.map((r, i) => (
            <motion.div
              key={r.type}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.05 * i }}
              className="grid grid-cols-[1.6fr_1fr] items-center rounded-xl px-3 py-2.5 text-[13.5px] transition-colors hover:bg-white/50"
            >
              <span className="font-semibold text-slate-700">{r.type}</span>
              <span className="text-right">
                <span className="inline-flex min-w-7 justify-center rounded-full bg-emerald-500/12 px-2 py-0.5 text-[12px] font-bold text-emerald-700">
                  {r.pending}
                </span>
              </span>
            </motion.div>
          ))
        ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="my-2 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300/60 bg-slate-500/5 px-6 py-8 text-center"
        >
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-500/10 text-slate-400">
            <Inbox size={22} />
          </div>
          <p className="text-[14px] font-bold text-slate-700">No pending approval found</p>
          <p className="max-w-md text-[12.5px] font-medium text-slate-400">
            Only pending approval records will show here.
          </p>
        </motion.div>
        )}
      </div>
    </motion.section>
  )
}
