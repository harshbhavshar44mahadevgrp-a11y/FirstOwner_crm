import { motion } from 'motion/react'
import { Gauge, ArrowUpRight, CalendarDays } from 'lucide-react'
import { accentMap } from '../../lib/format'

const TONE = {
  emerald: 'bg-emerald-500/12 text-emerald-700',
  sky: 'bg-sky-500/12 text-sky-700',
  amber: 'bg-amber-500/12 text-amber-700',
  rose: 'bg-rose-500/12 text-rose-700',
}

function Stat({ label, value, suffix = '' }) {
  return (
    <div className="glass rounded-2xl px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="tnum mt-1 text-[20px] font-extrabold leading-none text-slate-800">
        {value}{suffix}
      </p>
    </div>
  )
}

function Bar({ row, max, index }) {
  const a = accentMap[row.accent] || accentMap.indigo
  const width = max > 0 ? Math.max(2, (row.value / max) * 100) : 0
  return (
    <div className="grid grid-cols-[minmax(130px,1.1fr)_auto_3fr] items-center gap-3">
      <span className="truncate text-[12.5px] font-bold text-slate-600">{row.label}</span>
      <span className="tnum w-16 text-right text-[12px] font-bold text-slate-400">{row.value} {row.unit || 'calls'}</span>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-400/15">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${width}%` }}
          transition={{ duration: 0.8, delay: 0.15 + index * 0.07, ease: [0.16, 1, 0.3, 1] }}
          className={`h-full rounded-full bg-gradient-to-r ${a.grad}`}
        />
      </div>
    </div>
  )
}

export default function DailyPerformance({ perf, onNavigate, subtitle, page = 'staff' }) {
  if (!perf) return null
  const max = Math.max(1, ...perf.breakdown.map((b) => b.value))

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.08 }}
      className="glass-strong glass-sheen depth-2 mx-6 rounded-3xl p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
            <Gauge size={20} strokeWidth={2.1} />
          </div>
          <div>
            <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">
              {perf.title || <>Daily Reporting <span className="text-gradient">Performance</span></>}
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-slate-500">
              {subtitle || perf.subtitleText || (perf.submitted
                ? <>Report date · <span className="font-bold text-brand-600">{perf.isToday ? 'Today' : perf.date}</span></>
                : "Today's daily report has not been submitted yet.")}
            </p>
          </div>
        </div>
        <motion.button
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => onNavigate?.(perf.page || page)}
          className="glass shine flex items-center gap-2 self-start rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-colors hover:text-brand-600"
        >
          {perf.cta || 'Open Daily Reporting'} <ArrowUpRight size={15} />
        </motion.button>
      </div>

      {/* Din ke total */}
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {perf.stats ? perf.stats.map((x) => <Stat key={x.label} label={x.label} value={x.value} suffix={x.suffix} />) : <>
        <Stat label="Total Calls" value={perf.totals.calls} />
        <Stat label="Leads" value={perf.totals.leads} />
        <Stat label="Orders" value={perf.totals.orders} />
        <Stat label="Closing" value={perf.totals.closing} suffix="%" />
        </>}
      </div>

      {/* Conversion ratios */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {perf.ratios.map((r, i) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 + i * 0.07 }}
            className="glass shine relative overflow-hidden rounded-2xl p-4"
          >
            <div className="accent-bar mb-3 w-8 bg-gradient-to-r from-brand-500 to-accent-400" />
            <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{r.label}</p>
            <p className="tnum mt-1.5 text-[26px] font-extrabold leading-none text-slate-800">{r.value}%</p>
            <span className={`mt-2.5 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${TONE[r.tone] || TONE.rose}`}>
              {r.ratingLabel}
            </span>
          </motion.div>
        ))}
      </div>

      {/* Target line */}
      <p className="mt-4 rounded-2xl border border-dashed border-brand-400/40 bg-brand-500/5 px-4 py-2.5 text-center text-[11.5px] font-bold text-brand-700">
        {perf.target}
      </p>

      {/* Call breakdown bars */}
      <div className="mt-5 space-y-3">
        {perf.breakdown.map((row, i) => (
          <Bar key={row.label} row={row} max={max} index={i} />
        ))}
      </div>

      {!perf.submitted && (
        <p className="mt-5 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300/60 bg-slate-500/5 px-6 py-6 text-[13px] font-semibold text-slate-400">
          <CalendarDays size={16} /> Today's daily report has not been submitted yet — numbers will appear here once it is
        </p>
      )}
    </motion.section>
  )
}
