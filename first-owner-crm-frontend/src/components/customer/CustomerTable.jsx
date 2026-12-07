import { motion, AnimatePresence } from 'motion/react'
import { Phone, MapPin, CalendarDays, Eye, Pencil, Trash2, Inbox } from 'lucide-react'
import { formatINR } from '../../lib/format'

const COLS =
  'grid-cols-[1.35fr_1fr_0.6fr_0.7fr_1fr_0.95fr_1fr_1.4fr_1fr_0.6fr_1fr_0.8fr]'

const AVATAR_GRADS = [
  'from-indigo-500 to-violet-500',
  'from-cyan-500 to-sky-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
  'from-fuchsia-500 to-purple-500',
]
const gradFor = (name) => AVATAR_GRADS[name.charCodeAt(0) % AVATAR_GRADS.length]

const statusStyle = {
  'Active':          'bg-sky-500/12 text-sky-600 ring-sky-500/30',
  'Repeat Customer': 'bg-violet-500/12 text-violet-600 ring-violet-500/30',
  'New':             'bg-amber-500/12 text-amber-600 ring-amber-500/30',
  'Inactive':        'bg-slate-400/15 text-slate-500 ring-slate-400/30',
}

function Row({ c, index, onView, onEdit, onDelete }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.035, 0.35), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      onClick={(e) => {
        if (e.target.closest('button, select, input, a')) return
        onView?.(c)
      }}
      className="row-glow group cursor-pointer rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_18px_45px_rgba(46,54,36,0.14)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        {/* Name */}
        <div className="flex items-center gap-2.5">
          <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(c.name)} text-[13px] font-bold text-white shadow-sm`}>
            {String(c.name || '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-slate-800" title={c.name}>{c.name}</p>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{c.type}</span>
          </div>
        </div>

        {/* Mobile */}
        <div className="flex items-center gap-1.5 text-slate-600">
          <Phone size={12} className="text-slate-400" />
          <span className="tnum text-[12.5px] font-semibold">{c.mobile}</span>
        </div>

        {/* Total Orders */}
        <div className="flex justify-center">
          <span className="tnum inline-flex min-w-7 justify-center rounded-full bg-brand-500/12 px-2 py-0.5 text-[12px] font-extrabold text-brand-700">{c.orders}</span>
        </div>

        {/* Total Persons */}
        <div className="text-center">
          <span className="tnum text-[12.5px] font-bold text-slate-600">{c.persons}</span>
        </div>

        {/* Total Business */}
        <div className="text-right">
          <span className="tnum text-[12.5px] font-extrabold text-slate-800">₹{formatINR(c.business)}</span>
        </div>

        {/* Total Paid */}
        <div className="text-right">
          <span className="tnum text-[12.5px] font-bold text-emerald-600">₹{formatINR(c.paid)}</span>
        </div>

        {/* Total Pending */}
        <div className="text-right">
          <span className={`tnum text-[12.5px] font-bold ${c.pending > 0 ? 'text-rose-500' : 'text-slate-400'}`}>
            ₹{formatINR(c.pending)}
          </span>
        </div>

        {/* Last Service */}
        <div className="flex items-center gap-1.5">
          <MapPin size={12} className="shrink-0 text-accent-500" />
          <span className="truncate text-[12px] font-semibold text-slate-700" title={c.lastService}>{c.lastService}</span>
        </div>

        {/* Last Order Date */}
        <div className="flex items-center gap-1.5 text-slate-500">
          <CalendarDays size={12} className="text-slate-400" />
          <span className="tnum text-[12px] font-semibold">{c.lastOrderDate}</span>
        </div>

        {/* Lead Count */}
        <div className="text-center">
          <span className="tnum text-[12px] font-bold text-slate-500">{c.leads ?? '—'}</span>
        </div>

        {/* Status */}
        <div>
          <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 ${statusStyle[c.status] || statusStyle.Inactive}`}>
            {c.status || '—'}
          </span>
        </div>

        {/* Actions — icon-only taaki table 100% zoom par bhi fit rahe */}
        <div className="flex items-center justify-end gap-1.5">
          <motion.button whileHover={{ y: -2, scale: 1.08 }} whileTap={{ scale: 0.92 }}
            onClick={() => onView?.(c)} title="View"
            className="grid h-8 w-8 place-items-center rounded-lg border border-brand-500/40 bg-brand-500/10 text-brand-600 hover:bg-brand-500/20 transition-colors">
            <Eye size={15} />
          </motion.button>
          <motion.button whileHover={{ y: -2, scale: 1.08 }} whileTap={{ scale: 0.92 }}
            onClick={() => onEdit?.(c)} title="Edit"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 hover:bg-slate-500/12 transition-colors">
            <Pencil size={15} />
          </motion.button>
          <motion.button whileHover={{ y: -2, scale: 1.08 }} whileTap={{ scale: 0.92 }}
            onClick={() => onDelete?.(c)} title="Delete"
            className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-r from-rose-500 to-red-500 text-white shadow-sm hover:brightness-110 transition">
            <Trash2 size={15} />
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}

export default function CustomerTable({ items, onView, onEdit, onDelete }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="scroll-area overflow-x-auto">
        <div className="min-w-[1080px]">
          <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
            <span>Customer Name</span>
            <span>Mobile</span>
            <span className="text-center">Orders</span>
            <span className="text-center">Qty / Team</span>
            <span className="text-right">Business</span>
            <span className="text-right">Paid</span>
            <span className="text-right">Pending</span>
            <span>Last Service</span>
            <span>Service Date</span>
            <span className="text-center">Leads</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>

          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {items.length > 0 ? (
                items.map((c, i) => (
                  <Row key={c.id} c={c} index={i} onView={onView} onEdit={onEdit} onDelete={onDelete} />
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
                  <p className="text-[15px] font-bold text-slate-600">No customers found</p>
                  <p className="text-[13px] text-slate-400">Try clearing the filters.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
