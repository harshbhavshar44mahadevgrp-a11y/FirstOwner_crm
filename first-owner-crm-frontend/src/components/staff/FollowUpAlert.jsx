import { motion, AnimatePresence } from 'motion/react'
import { X, AlarmClock, BellRing, PhoneCall, ArrowRight, CheckCircle2 } from 'lucide-react'
import { gradFor } from './ui'

/* ============================================================
   Follow-up Time Alert — Staff page khulte hi dikhta hai.
   Har employee ka kitna kaam baaki hai wo batata hai.
   ============================================================ */

const STAT = [
  { key: 'dueNow',    label: 'Due Now',  cls: 'bg-amber-500/12 text-amber-700 ring-amber-500/25' },
  { key: 'overdue',   label: 'Overdue',  cls: 'bg-rose-500/12 text-rose-600 ring-rose-500/25' },
  { key: 'dueToday',  label: 'Today',    cls: 'bg-sky-500/12 text-sky-700 ring-sky-500/25' },
  { key: 'upcoming',  label: 'Upcoming', cls: 'bg-slate-400/12 text-slate-600 ring-slate-400/25' },
]

const BUCKET_PILL = {
  overdue:  'bg-rose-500/12 text-rose-600',
  dueToday: 'bg-amber-500/12 text-amber-700',
  noDate:   'bg-violet-500/12 text-violet-600',
  upcoming: 'bg-slate-400/15 text-slate-500',
}
const BUCKET_TEXT = { overdue: 'Overdue', dueToday: 'Aaj', noDate: 'Date nahi', upcoming: 'Aane wala' }

function PersonRow({ r, i }) {
  const top = r.leads.slice(0, 3)
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(i * 0.04, 0.3) }}
      className="glass rounded-2xl px-3.5 py-3"
    >
      <div className="flex items-center gap-2.5">
        <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(r.name)} text-[12px] font-bold text-white shadow-sm`}>
          {(r.name || '?').charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-slate-800" title={r.name}>{r.name}</p>
          {r.role && <p className="truncate text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">{r.role}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {r.overdue > 0 && (
            <span className="tnum rounded-full bg-rose-500/12 px-2 py-0.5 text-[10.5px] font-extrabold text-rose-600">
              {r.overdue} overdue
            </span>
          )}
          <span className="tnum rounded-full bg-amber-500/12 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-700">
            {r.dueNow} baaki
          </span>
        </div>
      </div>

      {top.length > 0 && (
        <div className="mt-2 space-y-1 border-t border-white/60 pt-2">
          {top.map((l) => (
            <div key={l.id} className="flex items-center gap-2 text-[11.5px]">
              <span className="min-w-0 flex-1 truncate font-semibold text-slate-600" title={l.name}>{l.name || '—'}</span>
              <span className="tnum shrink-0 font-medium text-slate-400">{l.followUpISO || '—'}</span>
              <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${BUCKET_PILL[l.bucket]}`}>
                {BUCKET_TEXT[l.bucket]}
              </span>
            </div>
          ))}
          {r.leads.length > top.length && (
            <p className="text-[10.5px] font-semibold text-slate-400">+{r.leads.length - top.length} aur…</p>
          )}
        </div>
      )}
    </motion.div>
  )
}

/**
 * props: open, data (useFollowUpPending ka result), kind (label, e.g. Employee),
 *        onClose, onOpenLeads
 */
export default function FollowUpAlert({ open, data, kind = 'Employee', onClose, onOpenLeads }) {
  const { totals = {}, rows = [], unassigned, newLeadsToday = 0 } = data || {}

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] grid place-items-center p-4"
        >
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/50 bg-white/70 px-5 py-4 backdrop-blur">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-sm">
                  <AlarmClock size={18} strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-[16px] font-extrabold tracking-tight text-slate-800">Follow-up Time Alert</h3>
                  <p className="text-[11.5px] font-medium text-slate-500">{kind} ka baaki kaam</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 transition-colors hover:bg-slate-500/10 hover:text-slate-600"
              >
                <X size={17} />
              </button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 overflow-y-auto px-5 py-4">
              <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 px-3.5 py-3">
                <BellRing size={16} className="mt-0.5 shrink-0 text-amber-600" />
                <p className="text-[12.5px] font-semibold leading-snug text-slate-700">
                  Follow-up ka time ho gaya. Customer call / WhatsApp priority me complete karo.
                </p>
              </div>

              <p className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-slate-500">
                <PhoneCall size={13} className="text-rose-500" />
                Aaj: {newLeadsToday} naye lead · {totals.dueToday || 0} follow-up aaj ke
              </p>

              {/* Stat chips */}
              <div className="mt-3 grid grid-cols-4 gap-2">
                {STAT.map((s) => (
                  <div key={s.key} className={`rounded-2xl px-2 py-2.5 text-center ring-1 ${s.cls}`}>
                    <p className="text-[9.5px] font-bold uppercase tracking-wide opacity-80">{s.label}</p>
                    <p className="tnum mt-0.5 text-[19px] font-extrabold leading-none">{totals[s.key] || 0}</p>
                  </div>
                ))}
              </div>

              {/* Per-person breakdown */}
              <p className="mt-4 mb-2 text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                Kiska kitna kaam baaki
              </p>
              <div className="space-y-2">
                {rows.length === 0 && !unassigned?.dueNow && (
                  <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-3.5 py-3 text-[12.5px] font-semibold text-emerald-700">
                    <CheckCircle2 size={15} /> Sab clear — kisi ka follow-up baaki nahi hai.
                  </div>
                )}
                {rows.map((r, i) => <PersonRow key={r.id || r.name} r={r} i={i} />)}

                {unassigned?.dueNow > 0 && (
                  <div className="rounded-2xl bg-violet-500/10 px-3.5 py-3">
                    <p className="text-[12.5px] font-bold text-violet-700">
                      {unassigned.dueNow} follow-up kisi ko assign nahi
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-medium text-violet-600/80">
                      Lead Master me jaakar inhe kisi {kind.toLowerCase()} ko de do.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center gap-2.5 border-t border-white/50 bg-white/70 px-5 py-3.5 backdrop-blur">
              <button
                onClick={onOpenLeads}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 px-4 py-2.5 text-[13px] font-bold text-white shadow-md transition-transform hover:scale-[1.02]"
              >
                Open Follow-ups <ArrowRight size={15} />
              </button>
              <button
                onClick={onClose}
                className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 ring-1 ring-slate-300/60 transition-colors hover:bg-slate-500/10"
              >
                Baad me
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
