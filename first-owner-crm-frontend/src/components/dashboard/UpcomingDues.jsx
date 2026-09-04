import { motion } from 'motion/react'
import { CalendarClock, CalendarPlus } from 'lucide-react'
import { formatINR } from '../../lib/format'

/*
 * AGLE 3 WAADE — client ne jis date ka payment ka bola hai, wo teen sabse
 * paas wali dates. Receive Master ke "Agla Payment Kab" field se aata hai.
 */
const DAY = 86400000
const label = (iso) => {
  const diff = Math.round((new Date(iso) - new Date(new Date().toISOString().slice(0, 10))) / DAY)
  if (diff < 0) return { text: `${Math.abs(diff)} din late`, tone: 'bg-rose-500/12 text-rose-700' }
  if (diff === 0) return { text: 'Aaj', tone: 'bg-amber-500/15 text-amber-700' }
  if (diff === 1) return { text: 'Kal', tone: 'bg-amber-500/12 text-amber-700' }
  return { text: `${diff} din baad`, tone: 'bg-emerald-500/12 text-emerald-700' }
}

export default function UpcomingDues({ rows = [], onOpen }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.08 }}
      className="glass-strong glass-sheen mx-6 overflow-hidden rounded-3xl"
    >
      <div className="flex items-center gap-3 border-b border-white/50 px-5 py-3.5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm">
          <CalendarClock size={17} strokeWidth={2.2} />
        </div>
        <div>
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Agle 3 Waade</h3>
          <p className="text-[12px] font-medium text-slate-400">Kis date ko client payment karega</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="flex items-center gap-2 px-5 py-5 text-[12.5px] font-medium text-slate-400">
          <CalendarPlus size={15} />
          Abhi kisi client ki waada-date nahi bhari. Client Baaki Add / Update me
          "Agla Payment Kab" bharoge to yahan dikhega.
        </p>
      ) : (
        <div className="grid gap-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r, i) => {
            const l = label(r.nextDate)
            return (
              <motion.button
                key={r.receiptId || r.id || i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.05 * i }}
                onClick={() => onOpen?.(r)}
                className="rounded-2xl bg-white/70 px-4 py-3 text-left shadow-sm transition hover:bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13.5px] font-extrabold text-slate-800">{r.customer}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${l.tone}`}>{l.text}</span>
                </div>
                <p className="mt-1 text-[12px] font-semibold text-slate-400">{r.nextDate} · {r.regNo || 'Direct'}</p>
                <p className="mt-2 text-[18px] font-extrabold tracking-tight text-rose-600">₹{formatINR(r.pending)}</p>
              </motion.button>
            )
          })}
        </div>
      )}
    </motion.section>
  )
}
