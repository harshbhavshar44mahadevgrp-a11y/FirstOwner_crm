import { motion } from 'motion/react'
import { Target, Trophy } from 'lucide-react'
import { formatINR } from '../../lib/format'

/* Employee ka monthly target vs achieved + incentive */
export default function TargetProgress({ inc }) {
  if (!inc) return null
  const pct = Math.max(0, Math.min(100, inc.pct))
  const eligible = /eligible/i.test(String(inc.status)) && !/not/i.test(String(inc.status))

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.16 }}
      className="glass-strong glass-sheen rounded-3xl p-5"
    >
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md">
          <Target size={20} strokeWidth={2.1} />
        </div>
        <div>
          <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">My Target & Incentive</h2>
          <p className="mt-0.5 text-[12px] font-medium text-slate-500">Is mahine ka target aur achievement.</p>
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Achieved</p>
          <p className="tnum mt-1 text-[26px] font-extrabold leading-none text-slate-800">₹{formatINR(inc.achieved)}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Target</p>
          <p className="tnum mt-1 text-[18px] font-extrabold leading-none text-slate-500">
            {inc.target > 0 ? `₹${formatINR(inc.target)}` : 'Set nahi hai'}
          </p>
        </div>
      </div>

      <div className="mt-3.5 h-3 overflow-hidden rounded-full bg-slate-400/15">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
        />
      </div>
      <p className="mt-2 text-[12px] font-bold text-slate-500">{pct}% target complete</p>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="glass rounded-2xl px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Incentive Earned</p>
          <p className="tnum mt-1 text-[18px] font-extrabold leading-none text-emerald-600">₹{formatINR(inc.earned)}</p>
        </div>
        <div className="glass rounded-2xl px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Status</p>
          <span className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold ${
            eligible ? 'bg-emerald-500/12 text-emerald-700' : 'bg-slate-400/12 text-slate-500'
          }`}>
            <Trophy size={12} /> {inc.status}
          </span>
        </div>
      </div>
    </motion.section>
  )
}
