import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, ArrowRight, ArrowLeftRight, Phone, UserRound } from 'lucide-react'
import Select from '../ui/Select'
import { gradFor } from './ui'

function MiniCard({ name, role, tone = 'from-brand-500 to-accent-400' }) {
  return (
    <div className="flex flex-1 items-center gap-2.5 rounded-2xl bg-white/50 px-3.5 py-3 ring-1 ring-white/60">
      <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${tone} text-[14px] font-bold text-white shadow-sm`}>
        {(name || '?').charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-bold text-slate-800" title={name}>{name || '—'}</p>
        <p className="truncate text-[11px] font-semibold text-slate-400">{role || 'Employee'}</p>
      </div>
    </div>
  )
}

export default function TransferLeadsModal({ open, source, employees = [], leadCount = 0, onClose, onConfirm }) {
  const [targetId, setTargetId] = useState('')
  const [err, setErr] = useState('')

  const options = employees.filter((e) => e.id !== source?.id)
  const target = options.find((e) => String(e.id) === String(targetId)) || null

  useEffect(() => {
    if (open) { setTargetId(''); setErr('') }
  }, [open, source])

  const submit = () => {
    if (!target) { setErr('Kis employee ko leads dene hain wo select karo.'); return }
    onConfirm(target)
  }

  return (
    <AnimatePresence>
      {open && source && (
        <motion.div
          className="fixed inset-0 z-[95] grid place-items-center p-3 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.95, rotateX: -6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 27 }}
            className="glass-strong depth-3 relative z-10 w-full max-w-lg overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/50 bg-gradient-to-r from-brand-500/10 to-accent-500/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
                  <ArrowLeftRight size={19} strokeWidth={2.2} />
                </div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Transfer Leads</h3>
                  <p className="text-[12px] font-medium text-slate-500">Reassign this employee's leads to another</p>
                </div>
              </div>
              <motion.button
                whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 hover:bg-white/60 hover:text-slate-800 transition-colors"
              >
                <X size={18} />
              </motion.button>
            </div>

            {/* Body */}
            <div className="space-y-4 px-6 py-5">
              {/* Lead count banner */}
              <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-brand-500/10 to-accent-500/10 px-4 py-3">
                <span className="flex items-center gap-2 text-[12.5px] font-bold text-slate-600">
                  <UserRound size={15} className="text-brand-500" /> Leads to transfer
                </span>
                <span className="tnum rounded-full bg-brand-600 px-3 py-1 text-[13px] font-extrabold text-white shadow-sm">
                  {leadCount}
                </span>
              </div>

              {/* From → To */}
              <div className="flex items-center gap-2">
                <MiniCard name={source.name} role={source.role} tone={gradFor(source.name)} />
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500/12 text-brand-600">
                  <ArrowRight size={16} strokeWidth={2.6} />
                </div>
                {target ? (
                  <MiniCard name={target.name} role={target.role} tone={gradFor(target.name)} />
                ) : (
                  <div className="flex flex-1 items-center gap-2.5 rounded-2xl border border-dashed border-slate-300/70 bg-white/30 px-3.5 py-3 text-[12.5px] font-semibold text-slate-400">
                    Select target employee →
                  </div>
                )}
              </div>

              {/* Target select */}
              <div>
                <label className="mb-1.5 block text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
                  Transfer Leads To
                </label>
                <Select
                  value={targetId}
                  onChange={(e) => { setTargetId(e.target.value); setErr('') }}
                  placeholder="— Select employee —"
                  options={options.map((e) => ({ value: e.id, label: `${e.name} · ${e.role}` }))}
                  ariaLabel="Transfer leads to"
                  className="field rounded-2xl px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700"
                />
              </div>

              {err && (
                <motion.p
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  className="rounded-xl bg-rose-500/10 px-3 py-2 text-[12.5px] font-semibold text-rose-600"
                >
                  {err}
                </motion.p>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-white/50 bg-white/40 px-6 py-4">
              <motion.button
                whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors"
              >
                Cancel
              </motion.button>
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
                onClick={submit}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
                style={{ boxShadow: '0 10px 26px rgba(44,98,65,0.4)' }}
              >
                <ArrowLeftRight size={16} strokeWidth={2.4} /> Confirm Transfer
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
