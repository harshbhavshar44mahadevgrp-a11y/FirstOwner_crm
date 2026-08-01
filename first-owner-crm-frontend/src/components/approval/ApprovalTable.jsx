import { motion, AnimatePresence } from 'motion/react'
import {
  ShieldCheck, MapPin, CalendarDays, UserRound, ExternalLink,
  Check, X, CircleCheck, CircleX, Inbox,
} from 'lucide-react'
import { formatINR } from '../../lib/format'

const COLS =
  'grid-cols-[1.5fr_1.4fr_1.5fr_0.8fr_1fr_1.15fr_0.7fr_1.3fr]'

const statusStyle = {
  Pending:  'bg-amber-500/12 text-amber-600 ring-amber-500/30',
  Approved: 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  Rejected: 'bg-rose-500/12 text-rose-600 ring-rose-500/30',
}
const statusLabel = {
  Pending: 'Pending Approval',
  Approved: 'Approved',
  Rejected: 'Rejected',
}

function Row({ r, index, onDecide, onSource }) {
  const decided = r.status !== 'Pending'
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.35), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_18px_45px_rgba(46,54,36,0.14)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        {/* Approval Type */}
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500/15 to-accent-500/15 text-brand-600">
            <ShieldCheck size={16} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-slate-800">{r.type}</p>
            <p className="truncate text-[10.5px] font-medium text-slate-400">Authority: {r.authority}</p>
          </div>
        </div>

        {/* Name / Details */}
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold capitalize text-slate-700">{r.name}</p>
          <p className="truncate text-[11px] font-semibold text-brand-500">{r.detail}</p>
        </div>

        {/* Service / Date */}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-slate-600">
            <MapPin size={12} className="shrink-0 text-accent-500" />
            <span className="truncate text-[12px] font-semibold">{r.service}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-slate-400">
            <CalendarDays size={11} />
            <span className="tnum text-[11px] font-semibold">{r.date}</span>
          </div>
        </div>

        {/* Amount */}
        <div className="text-right">
          {r.amount != null ? (
            <span className="tnum text-[13px] font-extrabold text-slate-800">₹{formatINR(r.amount)}</span>
          ) : (
            <span className="text-[12px] font-bold text-slate-300">—</span>
          )}
        </div>

        {/* Submitted By */}
        <div className="flex items-center gap-1.5 text-slate-600">
          <UserRound size={13} className="text-slate-400" />
          <span className="truncate text-[12px] font-semibold capitalize">{r.submittedBy}</span>
        </div>

        {/* Status */}
        <div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${statusStyle[r.status]}`}>
            {r.status === 'Pending' && <span className="h-1.5 w-1.5 rounded-full bg-amber-500 pulse-dot" />}
            {r.status === 'Approved' && <CircleCheck size={12} />}
            {r.status === 'Rejected' && <CircleX size={12} />}
            {statusLabel[r.status]}
          </span>
        </div>

        {/* Source */}
        <div>
          <button
            onClick={() => onSource?.(r)}
            className="inline-flex items-center gap-1 text-[12px] font-bold text-brand-600 hover:text-brand-700 hover:underline"
          >
            Open <ExternalLink size={12} />
          </button>
        </div>

        {/* Action */}
        <div className="flex items-center justify-end gap-1.5">
          <AnimatePresence mode="wait">
            {decided ? (
              <motion.span
                key="decided"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`text-[12px] font-extrabold ${r.status === 'Approved' ? 'text-emerald-600' : 'text-rose-600'}`}
              >
                {r.status === 'Approved' ? '✓ Approved' : '✕ Rejected'}
              </motion.span>
            ) : (
              <motion.div key="actions" className="flex items-center gap-1.5" exit={{ opacity: 0 }}>
                <motion.button
                  whileHover={{ y: -2, scale: 1.05 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => onDecide(r, 'Approved')}
                  className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 text-[11.5px] font-bold text-white shadow-sm hover:brightness-110 transition"
                >
                  <Check size={13} strokeWidth={3} /> Approve
                </motion.button>
                <motion.button
                  whileHover={{ y: -2, scale: 1.05 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => onDecide(r, 'Rejected')}
                  className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-[11.5px] font-bold text-rose-600 hover:bg-rose-500/20 transition-colors"
                >
                  <X size={13} strokeWidth={3} /> Reject
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  )
}

export default function ApprovalTable({ items, onDecide, onSource }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="scroll-area overflow-x-auto">
        <div className="min-w-[1320px]">
          <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
            <span>Approval Type</span>
            <span>Name / Details</span>
            <span>Service / Date</span>
            <span className="text-right">Amount</span>
            <span>Submitted By</span>
            <span>Status</span>
            <span>Source</span>
            <span className="text-right">Action</span>
          </div>

          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {items.length > 0 ? (
                items.map((r, i) => <Row key={r.id} r={r} index={i} onDecide={onDecide} onSource={onSource} />)
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-3 py-16 text-center"
                >
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                    <Inbox size={30} />
                  </div>
                  <p className="text-[15px] font-bold text-slate-600">No approvals here</p>
                  <p className="text-[13px] text-slate-400">All caught up, or try another tab.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
