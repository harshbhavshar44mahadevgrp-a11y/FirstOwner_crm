import { motion, AnimatePresence } from 'motion/react'
import { CheckCircle2, XCircle, Plus, X } from 'lucide-react'

/* variant: 'include' (green check) | 'exclude' (red cross) | 'term' (numbered) */
const VARIANTS = {
  include: { icon: CheckCircle2, color: 'text-emerald-500', ring: 'focus-within:ring-emerald-400/40' },
  exclude: { icon: XCircle,      color: 'text-rose-500',    ring: 'focus-within:ring-rose-400/40' },
  term:    { icon: null,         color: 'text-brand-500',   ring: 'focus-within:ring-brand-400/40' },
}

export default function ListEditor({ items, onChange, variant = 'include', placeholder = 'Add an item…' }) {
  const v = VARIANTS[variant] || VARIANTS.include
  const Icon = v.icon

  const update = (i, val) => onChange(items.map((it, idx) => (idx === i ? val : it)))
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i))
  const add = () => onChange([...items, ''])

  return (
    <div className="field rounded-2xl p-2">
      <div className="space-y-1.5">
        <AnimatePresence initial={false}>
          {items.map((item, i) => (
            <motion.div
              key={i}
              layout
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10, transition: { duration: 0.15 } }}
              className={`group flex items-start gap-2 rounded-xl bg-white/50 px-2.5 py-1.5 ring-1 ring-transparent transition ${v.ring}`}
            >
              {Icon ? (
                <Icon size={15} className={`mt-0.5 shrink-0 ${v.color}`} strokeWidth={2.4} />
              ) : (
                <span className={`mt-px grid h-5 w-5 shrink-0 place-items-center rounded-md bg-brand-500/12 text-[10px] font-extrabold ${v.color}`}>
                  {i + 1}
                </span>
              )}
              {/* Grows with the text, so long lines wrap instead of being cut off */}
              <textarea
                rows={1}
                value={item}
                onChange={(e) => update(i, e.target.value.replace(/\n/g, ' '))}
                placeholder={placeholder}
                className="field-sizing-content w-full resize-none bg-transparent text-[12.5px] font-medium leading-[1.45] text-slate-700 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => remove(i)}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-slate-300 opacity-0 transition hover:bg-rose-500/12 hover:text-rose-500 group-hover:opacity-100"
                title="Remove"
              >
                <X size={13} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={add}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-400/50 py-1.5 text-[12px] font-bold text-brand-600 hover:bg-brand-500/8 transition-colors"
      >
        <Plus size={14} strokeWidth={2.6} /> Add line
      </motion.button>
    </div>
  )
}
