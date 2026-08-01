import { motion, AnimatePresence } from 'motion/react'
import { X, FileSpreadsheet, ExternalLink } from 'lucide-react'

function Cell({ label, span = false, mono = false, children }) {
  return (
    <div className={`rounded-xl border border-slate-200/70 bg-slate-50/60 px-4 py-3 ${span ? 'sm:col-span-2' : ''}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400">{label}</p>
      <div className={`mt-1.5 text-[13px] font-bold text-slate-700 ${mono ? 'break-all font-mono text-[12px] font-semibold' : ''}`}>
        {children}
      </div>
    </div>
  )
}

function StatusBadge({ value, activeWord = 'Active' }) {
  const on = value === activeWord
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold ring-1 ${
        on ? 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30' : 'bg-slate-400/15 text-slate-500 ring-slate-400/30'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      {value}
    </span>
  )
}

const todayISO = () => new Date().toISOString().slice(0, 10)

export default function SpecialFormDetails({ record, onClose }) {
  const r = record
  const filled = r?.filled ?? 0
  const remaining = r ? Math.max(0, (r.permissionLimit ?? 0) - filled) : 0
  const validityStatus = r ? (r.validityDate >= todayISO() ? 'Active' : 'Expired') : '—'

  return (
    <AnimatePresence>
      {r && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          />

          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95, rotateX: -6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="glass-strong depth-3 relative z-10 flex max-h-[93vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <FileSpreadsheet size={20} strokeWidth={2.2} />
                </div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight">First Owner Special Registration Form Setup</h3>
                  <p className="text-[12px] font-medium text-white/75">First Owner</p>
                </div>
              </div>
              <motion.button
                whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                <X size={18} />
              </motion.button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
                <Cell label="ID">{r.refId}</Cell>
                <Cell label="Organization / Company Name">{r.org}</Cell>

                <Cell label="Service / Project Name">{r.service}</Cell>
                <Cell label="Start Date">{r.startDate}</Cell>

                <Cell label="Form Token" mono>{r.token}</Cell>
                <Cell label="Registration Link">
                  <a
                    href={r.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-brand-600 hover:text-brand-700 hover:underline"
                  >
                    Open Link <ExternalLink size={12} />
                  </a>
                </Cell>

                <Cell label="Status"><StatusBadge value={r.status} /></Cell>

                <Cell label="Notes" span>
                  <span className={r.notes ? '' : 'text-slate-400'}>{r.notes || '-'}</span>
                </Cell>

                <Cell label="Added By ID">{r.addedById}</Cell>
                <Cell label="Created By">{r.createdBy}</Cell>

                <Cell label="Created At">{r.createdAt}</Cell>
                <Cell label="Updated At">{r.updatedAt}</Cell>

                <Cell label="Service ID">{r.serviceId}</Cell>
                <Cell label="Form Type">{r.formType}</Cell>

                <Cell label="Self Declaration">
                  <span className="block text-[12.5px] font-medium leading-relaxed text-slate-600">
                    {r.selfDeclaration}
                  </span>
                </Cell>
                <Cell label="Validity Date">{r.validityDate}</Cell>

                <Cell label="Form Permission Limit">{r.permissionLimit}</Cell>
                <Cell label="Filled Forms">{filled}</Cell>

                <Cell label="Last Submission">
                  <span className={r.lastSubmission ? '' : 'text-slate-400'}>{r.lastSubmission || '-'}</span>
                </Cell>
                <Cell label="Remaining Forms">
                  <span className={remaining > 0 ? 'text-emerald-600' : 'text-rose-500'}>{remaining}</span>
                </Cell>

                <Cell label="Validity Status"><StatusBadge value={validityStatus} /></Cell>
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-end border-t border-white/50 bg-white/40 px-6 py-4">
              <motion.button
                whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="rounded-2xl border border-slate-300/70 bg-white/60 px-6 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white transition-colors"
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
