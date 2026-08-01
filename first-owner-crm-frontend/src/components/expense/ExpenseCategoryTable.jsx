import { motion, AnimatePresence } from 'motion/react'
import {
  Eye, Pencil, Trash2, Inbox,
  Ticket, Landmark, Utensils, Bus, BedDouble, UsersRound, Megaphone, Building2, Tag,
} from 'lucide-react'
import { MAIN_META, MAIN_FALLBACK } from '../../data/expenseCategories'

const ICONS = { Ticket, Landmark, Utensils, Bus, BedDouble, UsersRound, Megaphone, Building2, Tag }
const metaFor = (main) => MAIN_META[main] || MAIN_FALLBACK

const COLS = 'grid-cols-[1.35fr_1.5fr_0.9fr_1.1fr]'

function Row({ item, index, onView, onEdit, onDelete, onToggle }) {
  const meta = metaFor(item.main)
  const Icon = ICONS[meta.icon] || Tag
  const active = item.status === 'Active'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.32), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_18px_45px_rgba(46,54,36,0.14)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        {/* Main category */}
        <div className="flex items-center gap-2.5">
          <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${meta.grad} text-white shadow-sm`}>
            <Icon size={16} strokeWidth={2.2} />
          </div>
          <p className="truncate text-[13px] font-bold text-slate-800" title={item.main}>{item.main}</p>
        </div>

        {/* Sub category */}
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-slate-700" title={item.sub}>{item.sub}</p>
          {item.note && (
            <p className="truncate text-[11px] font-medium text-slate-400" title={item.note}>{item.note}</p>
          )}
        </div>

        {/* Status (click to toggle) */}
        <div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => onToggle(item.id)}
            title="Toggle status"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 transition-colors ${
              active
                ? 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-slate-400/15 text-slate-500 ring-slate-400/30 hover:bg-slate-400/25'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {item.status}
          </motion.button>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-1.5">
          <motion.button
            whileHover={{ y: -2, scale: 1.05 }} whileTap={{ scale: 0.92 }}
            onClick={() => onView(item)}
            className="flex items-center gap-1 rounded-lg border border-brand-500/40 bg-brand-500/10 px-2.5 py-1.5 text-[11.5px] font-bold text-brand-600 hover:bg-brand-500/20 transition-colors"
          >
            <Eye size={13} /> View
          </motion.button>
          <motion.button
            whileHover={{ y: -2, scale: 1.05 }} whileTap={{ scale: 0.92 }}
            onClick={() => onEdit(item)}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold text-slate-600 hover:bg-slate-500/12 transition-colors"
          >
            <Pencil size={13} /> Edit
          </motion.button>
          <motion.button
            whileHover={{ y: -2, scale: 1.05 }} whileTap={{ scale: 0.92 }}
            onClick={() => onDelete(item)}
            className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-rose-500 to-red-500 px-2.5 py-1.5 text-[11.5px] font-bold text-white shadow-sm hover:brightness-110 transition"
          >
            <Trash2 size={13} /> Delete
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}

export default function ExpenseCategoryTable({ items, onView, onEdit, onDelete, onToggle }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="scroll-area overflow-x-auto">
        <div className="min-w-[720px]">
          <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
            <span>Main Category</span>
            <span>Sub Category</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>

          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {items.length > 0 ? (
                items.map((item, i) => (
                  <Row
                    key={item.id}
                    item={item}
                    index={i}
                    onView={onView}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onToggle={onToggle}
                  />
                ))
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-3 py-16 text-center"
                >
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                    <Inbox size={30} />
                  </div>
                  <p className="text-[15px] font-bold text-slate-600">No expense categories found</p>
                  <p className="text-[13px] text-slate-400">Search clear karo ya nayi category add karo.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
