import { motion, AnimatePresence } from 'motion/react'
import { Hash, MapPin, Users, Inbox, ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { formatINR } from '../../lib/format'

/* Column type -> grid fraction */
const WIDTHS = {
  id: '1.2fr', avatar: '1.7fr', service: '1.5fr', text: '1.35fr', muted: '1.1fr',
  date: '0.95fr', currency: '1fr', pax: '0.6fr', badge: '0.95fr', percent: '0.85fr',
}

const AVATAR_GRADS = [
  'from-indigo-500 to-violet-500',
  'from-cyan-500 to-sky-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
  'from-fuchsia-500 to-purple-500',
]
const gradFor = (s) => AVATAR_GRADS[(s?.charCodeAt(0) || 0) % AVATAR_GRADS.length]

/* Badge tone by status label */
const TONE = {
  Paid: 'emerald', Processed: 'emerald', Settled: 'emerald', Credit: 'emerald', Profit: 'emerald',
  Partial: 'amber', Pending: 'amber', Due: 'amber', Hold: 'amber', Low: 'amber',
  Unpaid: 'rose', Rejected: 'rose', Debit: 'rose', Loss: 'rose',
}
const TONE_CLS = {
  emerald: 'bg-emerald-500/12 text-emerald-600',
  amber: 'bg-amber-500/12 text-amber-600',
  rose: 'bg-rose-500/12 text-rose-600',
  slate: 'bg-slate-500/12 text-slate-600',
}

const alignCls = (a) => (a === 'right' ? 'justify-end text-right' : a === 'center' ? 'justify-center text-center' : 'justify-start')

function Cell({ col, row }) {
  const val = row[col.key]

  switch (col.type) {
    case 'id':
      return (
        <div className="flex items-center gap-2">
          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-500/15 to-accent-500/15 text-brand-600">
            <Hash size={13} />
          </div>
          <span className="tnum truncate text-[12.5px] font-extrabold text-brand-700">{val}</span>
        </div>
      )
    case 'avatar':
      return (
        <div className="flex items-center gap-2.5">
          <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(val)} text-[13px] font-bold text-white shadow-sm`}>
            {String(val).charAt(0).toUpperCase()}
          </div>
          <span className="truncate text-[13px] font-bold capitalize text-slate-800">{val}</span>
        </div>
      )
    case 'service':
      return (
        <div className="flex items-center gap-1.5">
          <MapPin size={13} className="shrink-0 text-accent-500" />
          <span className="truncate text-[12.5px] font-semibold text-slate-700">{val}</span>
        </div>
      )
    case 'text':
      return <span className="truncate text-[12.5px] font-semibold text-slate-700">{val}</span>
    case 'muted':
      return <span className="truncate text-[12.5px] font-medium text-slate-500">{val}</span>
    case 'date':
      return <span className="tnum text-[12.5px] font-semibold text-slate-600">{val}</span>
    case 'pax':
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/12 px-2.5 py-1 text-[12px] font-extrabold text-brand-700">
          <Users size={12} />
          {val}
        </span>
      )
    case 'currency': {
      const neg = val < 0
      return (
        <span className={`tnum text-[13px] font-extrabold ${neg ? 'text-rose-600' : 'text-slate-800'}`}>
          {neg ? '-₹' : '₹'}{formatINR(Math.abs(val))}
        </span>
      )
    }
    case 'percent': {
      const neg = val < 0
      return (
        <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[11.5px] font-extrabold tnum ${neg ? 'bg-rose-500/12 text-rose-600' : 'bg-emerald-500/12 text-emerald-600'}`}>
          {neg ? <ArrowDownRight size={12} /> : <ArrowUpRight size={12} />}
          {Math.abs(val)}%
        </span>
      )
    }
    case 'badge': {
      const tone = TONE[val] || 'slate'
      return (
        <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide ${TONE_CLS[tone]}`}>
          {val}
        </span>
      )
    }
    default:
      return <span className="truncate text-[12.5px] text-slate-600">{val}</span>
  }
}

function Row({ columns, row, index, grid }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.16 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.35), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_18px_45px_rgba(46,54,36,0.14)]"
    >
      <div className="grid items-center gap-3" style={{ gridTemplateColumns: grid }}>
        {columns.map((col) => (
          <div key={col.key} className={`flex min-w-0 items-center ${alignCls(col.align)}`}>
            <Cell col={col} row={row} />
          </div>
        ))}
      </div>
    </motion.div>
  )
}

export default function ReportTable({ report, rows }) {
  const { columns } = report
  const grid = columns.map((c) => WIDTHS[c.type] || '1fr').join(' ')

  // Totals for numeric columns (currency + pax)
  const totals = {}
  columns.forEach((c) => {
    if (c.type === 'currency' || c.type === 'pax') {
      totals[c.key] = rows.reduce((s, r) => s + (Number(r[c.key]) || 0), 0)
    }
  })
  const minW = Math.max(columns.length * 150, 1050)

  return (
    <motion.div
      key={report.id}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.1 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="scroll-area overflow-x-auto">
        <div style={{ minWidth: minW }}>
          {/* Header */}
          <div
            className="sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur"
            style={{ gridTemplateColumns: grid }}
          >
            {columns.map((col) => (
              <span key={col.key} className={alignCls(col.align).includes('end') ? 'text-right' : alignCls(col.align).includes('center') ? 'text-center' : ''}>
                {col.label}
              </span>
            ))}
          </div>

          {/* Rows */}
          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {rows.length > 0 ? (
                rows.map((row, i) => (
                  <Row key={`${report.id}-${row.id}`} columns={columns} row={row} index={i} grid={grid} />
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
                  <p className="text-[15px] font-bold text-slate-600">No records for this filter</p>
                  <p className="text-[13px] text-slate-400">Adjust the filters or reset to see all data.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Totals footer */}
          {rows.length > 0 && (
            <div
              className="grid items-center gap-3 border-t border-white/60 bg-gradient-to-r from-brand-500/8 to-accent-500/8 px-4 py-3.5"
              style={{ gridTemplateColumns: grid }}
            >
              {columns.map((col, ci) => (
                <div key={col.key} className={`flex min-w-0 items-center ${alignCls(col.align)}`}>
                  {ci === 0 ? (
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-brand-700">Total</span>
                  ) : totals[col.key] !== undefined ? (
                    col.type === 'pax' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-600/15 px-2.5 py-1 text-[12px] font-extrabold text-brand-700">
                        <Users size={12} />{totals[col.key]}
                      </span>
                    ) : (
                      <span className={`tnum text-[13px] font-extrabold ${totals[col.key] < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                        {totals[col.key] < 0 ? '-₹' : '₹'}{formatINR(Math.abs(totals[col.key]))}
                      </span>
                    )
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
