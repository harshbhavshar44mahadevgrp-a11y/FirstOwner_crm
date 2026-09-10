import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Check } from 'lucide-react'
// Native <select> ki jagah custom dropdown — isse CRM ke SAARE add/edit modal
// ke dropdown ek jaise dikhte hain (tone="dark" kyunki modal dark hai).
import Select from './Select'

/**
 * Generic schema-driven Add/Edit modal.
 * fields: [{ key, label, type, options?, full?, placeholder?, icon? }]
 *   type: text | number | tel | email | date | time | select | textarea
 * initial: object of starting values (Edit) or {} (Add)
 * onSave(values) — called with collected values
 */
export default function FormModal({ open, title, subtitle, fields = [], initial = {}, saveLabel = 'Save', onSave, onDelete, onClose }) {
  const [values, setValues] = useState(initial)

  useEffect(() => { if (open) setValues(initial || {}) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key) => (e) => {
    const v = e && e.target ? e.target.value : e
    setValues((s) => {
      const next = { ...s, [key]: v }
      if (key === 'totalAmount' || key === 'amount') {
        const tot = Number(next.totalAmount) || 0
        const rec = Number(next.amount) || 0
        if (tot > 0) {
          next.balance = Math.max(0, tot - rec)
        }
      }
      if (key === 'inTime' || key === 'outTime') {
        if (next.inTime && next.outTime) {
          const [ih, im] = String(next.inTime).split(':').map(Number)
          const [oh, om] = String(next.outTime).split(':').map(Number)
          if (!isNaN(ih) && !isNaN(oh)) {
            const diff = (oh * 60 + (om || 0) - (ih * 60 + (im || 0))) / 60
            next.hours = diff > 0 ? Math.round(diff * 10) / 10 : 0
          }
        }
      }
      return next
    })
  }

  const submit = async () => {
    try {
      await onSave?.(values)
    } catch (e) {
      console.error('FormModal submission error:', e)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] grid place-items-center p-4"
        >
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-brand-500/20 bg-slate-900/80 px-6 py-4 backdrop-blur">
              <div>
                <h3 className="text-[16px] font-extrabold tracking-tight text-slate-100">{title}</h3>
                {subtitle && <p className="mt-0.5 text-[12px] font-medium text-slate-400">{subtitle}</p>}
              </div>
              <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-700 hover:bg-slate-800 hover:text-slate-200 transition-colors">
                <X size={17} />
              </button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 overflow-y-auto p-6 bg-slate-900/50">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {(typeof fields === 'function' ? fields(values) : fields).map((f) => {
                  const Icon = f.icon
                  return (
                    <div key={f.key} className={f.full || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-300">
                        {Icon && <Icon size={13} className="text-brand-400" />}
                        {f.label}
                      </label>
                      {f.type === 'select' ? (
                        <Select
                          value={values[f.key] ?? ''}
                          onChange={set(f.key)}
                          options={f.options || []}
                          placeholder="Select…"
                          ariaLabel={f.label}
                          tone="dark"
                          className="field rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-slate-100"
                        />
                      ) : f.type === 'textarea' ? (
                        <div className={`field rounded-xl px-3 py-2.5 ${f.readOnly ? 'opacity-80 bg-slate-800/80' : ''}`}>
                          <textarea rows={f.rows || 3} value={values[f.key] ?? ''} onChange={set(f.key)} placeholder={f.placeholder} readOnly={f.readOnly}
                            className="w-full resize-none bg-transparent text-[13.5px] font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none" />
                        </div>
                      ) : (
                        <div className={`field flex items-center rounded-xl px-3 py-2.5 ${f.readOnly || f.disabled ? 'opacity-60 bg-slate-800/80 cursor-not-allowed' : ''}`}>
                          <input
                            type={f.type || 'text'}
                            value={values[f.key] ?? ''}
                            onChange={set(f.key)}
                            placeholder={f.placeholder}
                            name={`fm_${f.key}`}
                            autoComplete={f.type === 'password' ? 'new-password' : 'off'}
                            data-lpignore="true"
                            data-1p-ignore="true"
                            readOnly={f.readOnly}
                            disabled={f.disabled}
                            min={f.min}
                            max={f.max}
                            className={`w-full bg-transparent text-[13.5px] font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none ${f.readOnly || f.disabled ? 'cursor-not-allowed' : ''}`}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-brand-500/20 bg-slate-900/80 px-6 py-3.5 backdrop-blur">
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="mr-auto rounded-2xl px-4 py-2.5 text-[13px] font-bold text-rose-300 hover:bg-rose-500/15 transition-colors"
                >
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-300 hover:text-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submit}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg active:scale-95 transition-transform cursor-pointer"
                style={{ boxShadow: '0 10px 26px rgba(54,143,139,0.45)' }}
              >
                <Check size={16} /> {saveLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
