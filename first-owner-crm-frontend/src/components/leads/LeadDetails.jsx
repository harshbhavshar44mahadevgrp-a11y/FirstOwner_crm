import { motion, AnimatePresence } from 'motion/react'
import { X, Phone } from 'lucide-react'
import StageSelect from './StageSelect'
import { STAGES } from '../../data/leads'
import { formatINR } from '../../lib/format'
import { useAuth } from '../../context/Auth'

const val = (v) => (v === 0 ? '0' : v ? v : '—')
const money = (v) => `₹${formatINR(v || 0)}`

/* Field card inside a section */
function Field({ label, children, full }) {
  return (
    <div className={`rounded-2xl border border-teal-200/50 bg-teal-50/40 px-4 py-3 ${full ? 'sm:col-span-2' : ''}`}>
      <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-teal-700/70">{label}</p>
      <div className="mt-1.5 text-[14px] font-bold text-slate-800">{children}</div>
    </div>
  )
}

/* White section card */
function Section({ title, children, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="rounded-3xl border border-white/70 bg-white/75 p-5 shadow-sm"
    >
      <h4 className="mb-4 text-[15px] font-extrabold tracking-tight text-teal-800">{title}</h4>
      {children}
    </motion.div>
  )
}

/* Header stat pill */
function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-center ring-1 ring-white/25 backdrop-blur">
      <p className="text-[10px] font-bold uppercase tracking-wide text-white/70">{label}</p>
      <p className="mt-1 whitespace-nowrap text-[14px] font-extrabold text-white">{value}</p>
    </div>
  )
}

export default function LeadDetails({ lead, onClose, onStage }) {
  const { roleId } = useAuth()
  const canSeeTime = roleId === 'super-admin' || roleId === 'admin'
  const stageLabel = STAGES.find((s) => s.id === lead?.stage)?.label || 'New Lead'

  return (
    <AnimatePresence>
      {lead && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6"
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Sticky top bar */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/50 bg-white/70 px-6 py-4 backdrop-blur">
              <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">First Owner Leads Details</h3>
              <button
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 transition-colors hover:bg-slate-500/10 hover:text-slate-600"
              >
                <X size={17} />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="scroll-area flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="space-y-5">
                {/* Header banner */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-800 p-5 sm:p-6 shadow-lg"
                >
                  <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-emerald-400/20 blur-3xl" />
                  <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">Lead View</p>
                      <h2 className="mt-1 truncate text-[26px] font-extrabold capitalize leading-tight text-white">
                        {lead.name}
                      </h2>
                      <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-white/80">
                        <Phone size={13} className="text-white/60" />
                        <span className="tnum">{lead.mobile}</span>
                        <span className="text-white/40">·</span>
                        <span className="truncate">{lead.service}</span>
                      </p>
                    </div>
                    <div className="grid shrink-0 grid-cols-3 gap-2.5">
                      <Stat label="Date" value={`${lead.leadDate}`} />
                      <Stat label="Amount" value={money(lead.amount)} />
                      <Stat label="Status" value={stageLabel} />
                    </div>
                  </div>
                </motion.div>

                {/* Customer Details */}
                <Section title="Customer Details" delay={0.05}>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <Field label="Customer ID">{val(lead.customerId)}</Field>
                    <Field label="Customer Name"><span className="capitalize">{val(lead.name)}</span></Field>
                    <Field label="Mobile"><span className="tnum">{val(lead.mobile)}</span></Field>
                  </div>
                </Section>

                {/* Service Interest */}
                <Section title="Service Interest" delay={0.1}>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <Field label="Registration No">{val(lead.registrationNo)}</Field>
                    <Field label="Interested Service"><span className="text-teal-800">{val(lead.service)}</span></Field>
                    <Field label="Service Date">{val(lead.startDate)}</Field>
                    <Field label="Package Total">{money(lead.packageTotal)}</Field>
                    <Field label="Source">{val(lead.source)}</Field>
                  </div>
                </Section>

                {/* Follow-up & Ownership */}
                <Section title="Follow-up & Ownership" delay={0.15}>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div className="rounded-2xl border border-teal-200/50 bg-teal-50/40 px-4 py-3">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-teal-700/70">Change Stage (Drop Down)</p>
                      <div className="mt-2">
                        <StageSelect value={lead.stage} onChange={(v) => onStage(lead.id, v)} />
                      </div>
                    </div>
                    <Field label="Follow-up Date">{val(lead.followUp)}</Field>
                    {canSeeTime && <Field label="Meeting Time"><span className="tnum">{val(lead.followUpTime)}</span></Field>}
                    <Field label="Lead By"><span className="capitalize">{val(lead.leadBy)}</span></Field>
                    <Field label="Assigned To"><span className="capitalize">{val(lead.assignedTo)}</span></Field>
                    <Field label="Updated By"><span className="capitalize">{val(lead.updatedBy)}</span></Field>
                  </div>
                </Section>

                {/* Notes */}
                <Section title="Notes" delay={0.2}>
                  <Field label="Notes" full>{val(lead.notes)}</Field>
                  {canSeeTime && <Field label="Employee Notes" full>{val(lead.employeeNotes)}</Field>}
                </Section>
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 justify-end border-t border-white/50 bg-white/70 px-6 py-3.5 backdrop-blur">
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="glass rounded-2xl px-6 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors"
              >
                Close
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
