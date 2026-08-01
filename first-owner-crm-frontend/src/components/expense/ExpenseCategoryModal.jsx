import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Layers, ListTree, StickyNote, Save, Eye, Plus, ToggleLeft, ToggleRight } from 'lucide-react'

const EMPTY = { main: '', sub: '', status: 'Active', note: '' }

export default function ExpenseCategoryModal({ open, mode = 'add', record, mains = [], onClose, onSave }) {
  const [form, setForm] = useState(EMPTY)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (open) {
      setForm(record ? { ...EMPTY, ...record } : EMPTY)
      setErr('')
    }
  }, [open, record])

  const readOnly = mode === 'view'
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = () => {
    if (!form.main.trim() || !form.sub.trim()) {
      setErr('Main aur Sub category dono zaroori hain.')
      return
    }
    onSave({ ...form, main: form.main.trim(), sub: form.sub.trim(), note: form.note.trim() })
  }

  const title = mode === 'add' ? 'Add Expense Category' : mode === 'edit' ? 'Edit Expense Category' : 'Category Details'
  const active = form.status === 'Active'

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.94, rotateX: -8 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="glass-strong glass-sheen depth-3 relative z-10 w-full max-w-lg overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/50 bg-gradient-to-r from-brand-500/10 to-accent-500/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
                  {mode === 'view' ? <Eye size={19} /> : mode === 'edit' ? <Save size={18} /> : <Plus size={20} strokeWidth={2.4} />}
                </div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">{title}</h3>
                  <p className="text-[12px] font-medium text-slate-500">Agency & CRM expense master</p>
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
              {/* Main category */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-slate-500">
                  <Layers size={13} className="text-brand-500" /> Main Category
                </label>
                <div className="field rounded-2xl px-3.5 py-2.5">
                  <input
                    value={form.main}
                    onChange={set('main')}
                    disabled={readOnly}
                    list="expense-mains"
                    placeholder="e.g. Transport"
                    className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none disabled:text-slate-500"
                  />
                  <datalist id="expense-mains">
                    {mains.map((m) => <option key={m} value={m} />)}
                  </datalist>
                </div>
              </div>

              {/* Sub category */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-slate-500">
                  <ListTree size={13} className="text-accent-500" /> Sub Category
                </label>
                <div className="field rounded-2xl px-3.5 py-2.5">
                  <input
                    value={form.sub}
                    onChange={set('sub')}
                    disabled={readOnly}
                    placeholder="e.g. Cab / Taxi"
                    className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none disabled:text-slate-500"
                  />
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-slate-500">
                  <StickyNote size={13} className="text-amber-500" /> Note <span className="font-medium normal-case tracking-normal text-slate-400">(optional)</span>
                </label>
                <div className="field rounded-2xl px-3.5 py-2.5">
                  <input
                    value={form.note}
                    onChange={set('note')}
                    disabled={readOnly}
                    placeholder="Short description for expense forms"
                    className="w-full bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none disabled:text-slate-500"
                  />
                </div>
              </div>

              {/* Status toggle */}
              <div className="flex items-center justify-between rounded-2xl bg-white/40 px-4 py-3">
                <div>
                  <p className="text-[13px] font-bold text-slate-700">Status</p>
                  <p className="text-[11.5px] font-medium text-slate-400">Active categories expense forms me dikhengi</p>
                </div>
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  disabled={readOnly}
                  onClick={() => !readOnly && setForm((f) => ({ ...f, status: active ? 'Inactive' : 'Active' }))}
                  className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-bold ring-1 transition-colors disabled:opacity-70 ${
                    active
                      ? 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30'
                      : 'bg-slate-400/15 text-slate-500 ring-slate-400/30'
                  }`}
                >
                  {active ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                  {form.status}
                </motion.button>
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
            <div className="flex items-center justify-end gap-2.5 border-t border-white/50 bg-white/30 px-6 py-4">
              <motion.button
                whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors"
              >
                {readOnly ? 'Close' : 'Cancel'}
              </motion.button>
              {!readOnly && (
                <motion.button
                  whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
                  onClick={submit}
                  className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
                  style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
                >
                  <Save size={16} strokeWidth={2.4} />
                  {mode === 'edit' ? 'Save Changes' : 'Add Category'}
                </motion.button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
