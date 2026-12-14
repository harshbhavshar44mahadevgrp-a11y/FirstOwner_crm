import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowLeft, Check } from 'lucide-react'
// Native <select> ki jagah custom dropdown — isse CRM ke SAARE add/edit modal
// ke dropdown ek jaise dikhte hain (tone="dark" kyunki modal dark hai).
import Select from './Select'
import DictateButton from './DictateButton'

/**
 * Generic schema-driven Add/Edit modal.
 * fields: [{ key, label, type, options?, full?, placeholder?, icon? }]
 *   type: text | number | tel | email | date | time | select | textarea
 *   dictate: true on a textarea adds a "Dictate" (speech-to-text) button
 * initial: object of starting values (Edit) or {} (Add)
 * onSave(values) — called with collected values
 */
export default function FormModal({ open, title, subtitle, fields = [], initial = {}, saveLabel = 'Save', onSave, onDelete, onClose, extra }) {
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

  // Full page: Escape works like the Back button
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const [saving, setSaving] = useState(false)
  const submit = async () => {
    if (saving) return
    setSaving(true)
    try {
      await onSave?.(values)
    } catch (e) {
      console.error('FormModal submission error:', e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          // Full page (not a popup): Back button, form centred in a readable column
          className="fixed inset-0 z-[90] flex"
        >
          <div className="absolute inset-0 bg-slate-900/45" />
          <motion.div
            initial={{ opacity: 0, x: 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden bg-cream"
          >
            {/* Header */}
            <div className="shrink-0 border-b border-ink/5 bg-[#ffffffb3] backdrop-blur">
              <div className="mx-auto flex w-full max-w-3xl items-center gap-4 px-5 py-4 sm:px-8">
                <button onClick={onClose} className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13.5px] font-semibold text-ink shadow-sm ring-1 ring-ink/5 transition-colors hover:bg-cream">
                  <ArrowLeft size={16} /> Back
                </button>
                <div className="min-w-0">
                  <h3 className="truncate text-[22px] font-semibold uppercase leading-none tracking-[-0.02em] text-ink">{title}</h3>
                  {subtitle && <p className="mt-1 line-clamp-2 text-[13px] text-ink-500">{subtitle}</p>}
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 overflow-y-auto px-5 py-8 sm:px-8">
              <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-4 rounded-[28px] bg-white p-6 shadow-sm ring-1 ring-ink/5 sm:grid-cols-2 sm:p-8">
                {(typeof fields === 'function' ? fields(values) : fields).map((f) => {
                  const Icon = f.icon
                  return (
                    <div key={f.key} className={f.full || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-300">
                        {Icon && <Icon size={13} className="text-brand-400" />}
                        {f.label}
                        {f.dictate && f.type === 'textarea' && !f.readOnly && (
                          <DictateButton value={values[f.key] ?? ''} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
                        )}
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
            <div className="flex shrink-0 items-center justify-end gap-3 border-t border-ink/5 bg-[#ffffffcc] px-5 py-3.5 backdrop-blur sm:px-[max(2rem,calc((100%-48rem)/2+2rem))]">
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className="mr-auto rounded-2xl px-4 py-2.5 text-[13px] font-bold text-rose-300 hover:bg-rose-500/15 transition-colors"
                >
                  Delete
                </button>
              )}
              {/* Optional extra action (e.g. Make quotation) */}
              {extra && <div className={onDelete ? '' : 'mr-auto'}>{extra}</div>}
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
