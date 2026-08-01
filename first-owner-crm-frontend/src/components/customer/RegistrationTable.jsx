import { motion } from 'motion/react'
import {
  Phone, MapPin, CalendarDays, Clock3, Eye, Wallet, CheckCircle2, BadgeCheck,
  XCircle, Trash2, RotateCcw, UserCheck2, Inbox, Users,
} from 'lucide-react'
import { formatINR } from '../../lib/format'
import { regMeta } from '../../data/customerRegistrations'

const COLS = 'grid-cols-[0.55fr_1.5fr_1.5fr_0.55fr_1.05fr_1.15fr_1.25fr_1.7fr]'

/* Next step for the primary "advance" button, per status */
const ADVANCE = {
  'Registration':      { to: 'Verify Payment',    label: 'Verify',  icon: Wallet },
  'Verify Payment':    { to: 'Sent For Approval',  label: 'Confirm', icon: CheckCircle2 },
  'Sent For Approval': { to: 'Approved',          label: 'Approve', icon: BadgeCheck },
  'Pending Approval':  { to: 'Approved',          label: 'Approve', icon: BadgeCheck },
}

function ActBtn({ icon: Icon, label, tone = 'ghost', onClick }) {
  const tones = {
    go:     'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm hover:brightness-110',
    use:    'bg-gradient-to-r from-brand-600 to-accent-500 text-white shadow-sm hover:brightness-110',
    view:   'border border-brand-500/40 bg-brand-500/10 text-brand-600 hover:bg-brand-500/20',
    reject: 'border border-rose-500/40 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20',
    ghost:  'text-slate-500 hover:bg-slate-500/12',
  }
  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.05 }} whileTap={{ scale: 0.92 }}
      onClick={onClick}
      className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold transition ${tones[tone]}`}
    >
      <Icon size={13} /> {label}
    </motion.button>
  )
}

function Row({ r, index, onView, onAdvance, onReject, onDelete, onRestore, onUseData }) {
  const meta = regMeta(r.status)
  const adv = ADVANCE[r.status]

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.02, 0.3), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_16px_40px_rgba(46,54,36,0.13)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        {/* Form no */}
        <span className="tnum text-[12px] font-extrabold text-slate-400">#{r.formNo}</span>

        {/* Customer */}
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-slate-800" title={r.name}>{r.name}</p>
          <span className="flex items-center gap-1 text-[11.5px] font-semibold text-slate-500">
            <Phone size={11} className="text-slate-400" /> <span className="tnum">{r.mobile}</span>
          </span>
        </div>

        {/* Service */}
        <div className="min-w-0">
          <p className="flex items-center gap-1 truncate text-[12.5px] font-semibold text-slate-700" title={r.service}>
            <MapPin size={12} className="shrink-0 text-accent-500" /> <span className="truncate">{r.service}</span>
          </p>
          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
            <CalendarDays size={11} /> <span className="tnum">{r.startDate}</span>
          </span>
        </div>

        {/* Persons */}
        <div className="flex justify-center">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/12 px-2 py-0.5 text-[12px] font-extrabold text-brand-700">
            <Users size={11} /> {r.persons}
          </span>
        </div>

        {/* Amount */}
        <div className="text-right">
          <p className="tnum text-[12.5px] font-extrabold text-slate-800">₹{formatINR(r.amount)}</p>
          <p className={`tnum text-[11px] font-bold ${r.pending > 0 ? 'text-rose-500' : 'text-emerald-600'}`}>
            {r.pending > 0 ? `₹${formatINR(r.pending)} due` : 'Paid'}
          </p>
        </div>

        {/* Submitted */}
        <div className="flex items-center gap-1 text-slate-500">
          <Clock3 size={11} className="shrink-0 text-slate-400" />
          <span className="tnum truncate text-[11.5px] font-semibold">{r.submittedAt}</span>
        </div>

        {/* Status */}
        <div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 ${meta.badge}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {adv && <ActBtn icon={adv.icon} label={adv.label} tone="go" onClick={() => onAdvance(r, adv.to)} />}
          {r.status === 'Approved' && <ActBtn icon={UserCheck2} label="Use Data" tone="use" onClick={() => onUseData(r)} />}
          {(r.status === 'Rejected' || r.status === 'Deleted') && (
            <ActBtn icon={RotateCcw} label="Restore" tone="view" onClick={() => onRestore(r)} />
          )}
          <ActBtn icon={Eye} label="View" tone="view" onClick={() => onView(r)} />
          {adv && <ActBtn icon={XCircle} label="Reject" tone="reject" onClick={() => onReject(r)} />}
          {r.status !== 'Deleted' && <ActBtn icon={Trash2} label="" tone="ghost" onClick={() => onDelete(r)} />}
        </div>
      </div>
    </motion.div>
  )
}

export default function RegistrationTable({ items, ...handlers }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.1 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="scroll-area overflow-x-auto">
        <div className="min-w-[1180px]">
          <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
            <span>Form</span>
            <span>Customer</span>
            <span>Service / Requirement</span>
            <span className="text-center">Qty / Team</span>
            <span className="text-right">Amount</span>
            <span>Submitted</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>

          <div className="space-y-1.5 p-2.5">
            {items.length > 0 ? (
              items.map((r, i) => <Row key={r.id} r={r} index={i} {...handlers} />)
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-3 py-16 text-center"
              >
                <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                  <Inbox size={30} />
                </div>
                <p className="text-[15px] font-bold text-slate-600">No registration forms found</p>
                <p className="text-[13px] text-slate-400">Share the service page link to collect submissions.</p>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
