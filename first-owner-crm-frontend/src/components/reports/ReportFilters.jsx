import { motion } from 'motion/react'
import { SlidersHorizontal, Filter, FileDown, FileText, RotateCcw } from 'lucide-react'
import Tilt3D from '../Tilt3D'
import Select from '../ui/Select'

const inputCls =
  'w-full bg-transparent text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none'

function Field({ field, value, onChange }) {
  const Icon = field.icon
  return (
    <div className="min-w-0">
      <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
        <Icon size={13} className="text-brand-500" />
        {field.label}
      </label>
      <div className="field flex items-center rounded-xl px-3 py-2.5">
        {field.type === 'select' ? (
          <Select value={value} onChange={(e) => onChange(field.key, e.target.value)} className={inputCls}>
            <option value="">All</option>
            {field.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </Select>
        ) : (
          <input
            type="date"
            value={value}
            onChange={(e) => onChange(field.key, e.target.value)}
            className={inputCls}
          />
        )}
      </div>
      {field.hint && (
        <p className="mt-1 truncate text-[10.5px] font-medium text-slate-400">{field.hint}</p>
      )}
    </div>
  )
}

export default function ReportFilters({ report, filters, setFilters, shown, total, onExport, onPdf, onApply, onReset }) {
  const update = (key, val) => setFilters((f) => ({ ...f, [key]: val }))
  const clear = () => { setFilters({}); onReset?.() }

  return (
    <Tilt3D max={4} lift={8} className="scene rounded-3xl">
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5"
      >
        {/* header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
              <SlidersHorizontal size={16} strokeWidth={2.3} />
            </div>
            <div>
              <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">{report.title}</h3>
              <p className="text-[11.5px] font-medium text-slate-500">{report.desc}</p>
            </div>
          </div>
          <motion.span
            key={shown}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-full bg-gradient-to-r from-brand-500/12 to-accent-500/12 px-3.5 py-1.5 text-[12px] font-bold text-brand-700"
          >
            Showing <span className="tnum">{shown}</span> of <span className="tnum">{total}</span>
          </motion.span>
        </div>

        {/* filter fields */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {report.filters.map((field) => (
            <Field key={field.key} field={field} value={filters[field.key] || ''} onChange={update} />
          ))}
        </div>

        {/* actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/50 pt-4">
          <motion.button
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            onClick={onApply}
            className="shine flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 24px rgba(44,98,65,0.38)' }}
          >
            <Filter size={15} />
            Apply Filter
          </motion.button>

          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={clear}
            className="flex items-center gap-2 rounded-xl border border-slate-300/70 bg-white/50 px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/80 transition-colors"
          >
            <RotateCcw size={15} />
            Reset
          </motion.button>

          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={onExport}
              className="flex items-center gap-2 rounded-xl border border-slate-300/70 bg-white/50 px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-white/80 transition-colors"
            >
              <FileDown size={15} className="text-emerald-600" />
              Export CSV
            </motion.button>
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={onPdf}
              className="shine flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 24px rgba(53,148,99,0.35)' }}
            >
              <FileText size={16} />
              Download PDF
            </motion.button>
          </div>
        </div>
      </motion.div>
    </Tilt3D>
  )
}
