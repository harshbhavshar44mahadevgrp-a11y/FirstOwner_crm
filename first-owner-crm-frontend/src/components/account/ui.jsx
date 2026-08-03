import { motion } from 'motion/react'
import { Search, Info, Plus, Download, RefreshCw } from 'lucide-react'
import CountUp from '../CountUp'

export { Pill, Avatar, gradFor, ActionBtn } from '../staff/ui'

/* ---- Page heading with optional action buttons ---- */
export function PageHead({ icon: Icon, title, accent, subtitle, onRefresh, onExport, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
      className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <Icon size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            {title} {accent && <span className="text-gradient">{accent}</span>}
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">{subtitle}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {children}
        {onRefresh && (
          <motion.button whileTap={{ scale: 0.94 }} onClick={onRefresh}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <RefreshCw size={15} /> Refresh
          </motion.button>
        )}
        {onExport && (
          <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.94 }} onClick={onExport}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 28px rgba(44,98,65,0.4)' }}>
            <Download size={15} /> Export CSV
          </motion.button>
        )}
      </div>
    </motion.div>
  )
}

/* ---- Animated count-up stat cards ---- */
export function StatStrip({ cards }) {
  return (
    <div className="scene grid grid-cols-2 gap-4 md:grid-cols-4">
      {cards.map((c, i) => {
        const Icon = c.icon
        return (
          <motion.div
            key={c.label}
            initial={{ opacity: 0, y: 20, rotateX: -10 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.5, delay: i * 0.06 }} whileHover={{ y: -5, z: 28 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="glass shine glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-4"
          >
            <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl" style={{ background: c.glow }} />
            <div className="flex items-start justify-between">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-slate-400">{c.label}</p>
              <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}>
                <Icon size={15} strokeWidth={2.2} />
              </div>
            </div>
            <div className={`mt-2.5 text-[21px] font-extrabold leading-none tracking-tight ${c.tint || 'text-slate-800'}`}>
              {c.raw ? c.raw : <CountUp value={c.value} prefix={c.prefix || ''} decimals={c.decimals || 0} />}
            </div>
            {c.sub && <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{c.sub}</p>}
          </motion.div>
        )
      })}
    </div>
  )
}

/* ---- Toolbar: title + note + search + add + extra filters ---- */
export function Toolbar({ title, note, search, setSearch, placeholder = 'Search…', addLabel = 'Add', onAdd, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.06 }}
      className="glass-strong glass-sheen depth-1 rounded-3xl p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          {title && <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">{title}</h3>}
          {note && (
            <p className="mt-1 flex max-w-2xl items-start gap-1.5 text-[12.5px] font-medium text-slate-500">
              <Info size={14} className="mt-0.5 shrink-0 text-brand-500" /> {note}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {children}
          {setSearch && (
            <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
              <Search size={17} className="text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={placeholder}
                className="w-44 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-56" />
            </div>
          )}
          {onAdd && (
            <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={onAdd}
              className="shine flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
              <Plus size={17} strokeWidth={2.6} /> {addLabel}
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  )
}

/* ---- Generic 3D data table ----
   columns: [{ key, label, align?: 'left'|'right'|'center', render?: (row) => node, cell?: string }] */
export function DataTable({ columns, rows, empty = 'Koi record nahi mila', onRowClick }) {
  const alignCls = (a) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left')

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="scroll-area overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr className="border-b border-white/60 bg-white/40">
              {columns.map((c) => (
                <th key={c.key} className={`px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-slate-400 ${alignCls(c.align)}`}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <motion.tr
                key={row.id ?? i}
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, delay: Math.min(i * 0.03, 0.35) }}
                onClick={(e) => {
                  if (e.target.closest('button, select, input, a')) return
                  onRowClick?.(row)
                }}
                className={`row-accent border-b border-white/40 transition-colors last:border-0 hover:bg-white/60 ${onRowClick ? 'cursor-pointer' : ''}`}
              >
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-3 text-[13px] font-semibold text-slate-700 ${alignCls(c.align)} ${c.cell || ''}`}>
                    {c.render ? c.render(row) : row[c.key]}
                  </td>
                ))}
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && (
        <div className="px-6 py-16 text-center">
          <p className="text-[14px] font-bold text-slate-500">{empty}</p>
          <p className="mt-1 text-[12.5px] text-slate-400">Search / filter change karo ya naya record add karo.</p>
        </div>
      )}
    </motion.div>
  )
}

/* ---- Filter chip row ---- */
export function Chips({ options, value, onChange, counts }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {options.map((o) => {
        const active = value === o.id
        return (
          <motion.button key={o.id} whileTap={{ scale: 0.95 }} onClick={() => onChange(o.id)}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-all ${
              active ? 'bg-gradient-to-r from-brand-600 to-accent-500 text-white shadow-md' : 'glass text-slate-600 hover:text-brand-600'
            }`}>
            {o.label}
            {counts && (
              <span className={`rounded-full px-1.5 text-[11px] font-extrabold ${active ? 'bg-white/25 text-white' : 'bg-brand-500/12 text-brand-700'}`}>
                {counts[o.id] ?? 0}
              </span>
            )}
          </motion.button>
        )
      })}
    </div>
  )
}
