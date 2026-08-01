import { motion } from 'motion/react'
import { Users, ArrowUpRight, Medal } from 'lucide-react'
import { formatINR } from '../../lib/format'

const COLS = 'grid-cols-[2fr_0.9fr_0.9fr_0.9fr_1fr_1.3fr]'
const MEDAL = ['from-amber-400 to-yellow-500', 'from-slate-300 to-slate-400', 'from-orange-400 to-amber-600']
const AVATAR = [
  'from-indigo-500 to-violet-500', 'from-cyan-500 to-sky-500', 'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500', 'from-fuchsia-500 to-purple-500', 'from-rose-500 to-pink-500',
]

const initials = (name) =>
  String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

/* Team ka month-to-date performance leaderboard (staff_reports se) */
export default function TeamPerformance({ team, totals, onNavigate }) {
  const rows = team || []
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.1 }}
      className="glass-strong glass-sheen depth-2 mx-6 rounded-3xl p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
            <Users size={20} strokeWidth={2.1} />
          </div>
          <div>
            <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">
              Team <span className="text-gradient">Performance</span>
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-slate-500">
              Is mahine ki daily reporting ka employee-wise summary — calls, leads, orders, business.
            </p>
          </div>
        </div>
        <motion.button
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => onNavigate?.('staff')}
          className="glass shine flex items-center gap-2 self-start rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-colors hover:text-brand-600"
        >
          Open Staff <ArrowUpRight size={15} />
        </motion.button>
      </div>

      {/* Team totals */}
      {totals && (
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Team Calls', value: totals.calls },
            { label: 'Team Leads', value: totals.leads },
            { label: 'Team Orders', value: totals.orders },
            { label: 'Team Business', value: `₹${formatINR(totals.business)}` },
          ].map((c) => (
            <div key={c.label} className="glass rounded-2xl px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{c.label}</p>
              <p className="tnum mt-1 text-[20px] font-extrabold leading-none text-slate-800">{c.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 overflow-x-auto">
        <div className="min-w-[820px]">
          <div className={`${COLS} grid items-center gap-3 border-b border-white/50 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wide text-slate-400`}>
            <span>Employee</span>
            <span className="text-center">Calls</span>
            <span className="text-center">Leads</span>
            <span className="text-center">Orders</span>
            <span className="text-center">Call → Lead</span>
            <span className="text-right">Business</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {rows.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300/60 bg-slate-500/5 px-6 py-8 text-center text-[13px] font-semibold text-slate-400">
                Is mahine ki koi daily reporting nahi mili
              </p>
            ) : rows.map((r, i) => (
              <motion.div
                key={r.emp}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.08 + i * 0.05 }}
                whileHover={{ y: -2 }}
                className="row-glow rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70"
              >
                <div className={`${COLS} grid items-center gap-3`}>
                  <div className="flex items-center gap-2.5">
                    <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${
                      i < 3 ? MEDAL[i] : AVATAR[i % AVATAR.length]
                    } text-[11px] font-extrabold text-white shadow-sm`}>
                      {i < 3 ? <Medal size={15} /> : initials(r.emp)}
                    </div>
                    <span className="truncate text-[13px] font-bold text-slate-800">{r.emp}</span>
                  </div>
                  <span className="tnum text-center text-[13px] font-bold text-slate-600">{r.calls}</span>
                  <span className="tnum text-center text-[13px] font-bold text-slate-600">{r.leads}</span>
                  <span className="tnum text-center">
                    <span className="inline-flex min-w-8 justify-center rounded-full bg-brand-500/12 px-2.5 py-1 text-[12.5px] font-extrabold text-brand-700">
                      {r.orders}
                    </span>
                  </span>
                  <span className="tnum text-center text-[12.5px] font-bold text-slate-500">{r.callToLead}%</span>
                  <span className="tnum text-right text-[13px] font-extrabold text-slate-800">₹{formatINR(r.business)}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </motion.section>
  )
}
