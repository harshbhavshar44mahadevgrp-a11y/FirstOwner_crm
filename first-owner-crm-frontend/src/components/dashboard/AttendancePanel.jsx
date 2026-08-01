import { motion } from 'motion/react'
import { CalendarCheck, LogIn, LogOut, ArrowUpRight, Clock3 } from 'lucide-react'

const STATUS_TONE = {
  present: 'bg-emerald-500/12 text-emerald-700',
  late: 'bg-amber-500/12 text-amber-700',
  half: 'bg-sky-500/12 text-sky-700',
  absent: 'bg-rose-500/12 text-rose-700',
}
const toneFor = (s) => {
  const v = String(s || '').toLowerCase()
  if (/late/.test(v)) return STATUS_TONE.late
  if (/half/.test(v)) return STATUS_TONE.half
  if (/present/.test(v)) return STATUS_TONE.present
  if (/absent/.test(v)) return STATUS_TONE.absent
  return 'bg-slate-400/12 text-slate-500'
}

function Cell({ label, value, icon: Icon }) {
  return (
    <div className="glass rounded-2xl px-4 py-3">
      <div className="flex items-center gap-1.5">
        {Icon && <Icon size={12} className="text-slate-400" />}
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      </div>
      <p className="tnum mt-1 text-[18px] font-extrabold leading-none text-slate-800">{value}</p>
    </div>
  )
}

/* Employee ka apna attendance card */
export default function AttendancePanel({ att, onNavigate, page = 'staff' }) {
  if (!att) return null
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.16 }}
      className="glass-strong glass-sheen rounded-3xl p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md">
            <CalendarCheck size={20} strokeWidth={2.1} />
          </div>
          <div>
            <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">My Attendance</h2>
            <p className="mt-0.5 text-[12px] font-medium text-slate-500">Aaj ka punch aur is mahine ka summary.</p>
          </div>
        </div>
        <button
          onClick={() => onNavigate?.(page)}
          className="glass shine flex shrink-0 items-center gap-1.5 rounded-2xl px-3 py-2 text-[12.5px] font-bold text-slate-600 transition-colors hover:text-brand-600"
        >
          Open <ArrowUpRight size={14} />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-extrabold ${toneFor(att.status)}`}>
          <Clock3 size={13} /> {att.status}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-400/10 px-3 py-1.5 text-[12px] font-bold text-slate-600">
          <LogIn size={13} /> In {att.inTime}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-400/10 px-3 py-1.5 text-[12px] font-bold text-slate-600">
          <LogOut size={13} /> Out {att.outTime}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cell label="Present Days" value={att.presentDays} />
        <Cell label="Late Days" value={att.lateDays} />
        <Cell label="Total Hours" value={att.totalHours} />
        <Cell label="Overtime Hrs" value={att.overtimeHours} />
      </div>

      {att.pendingLeaves > 0 && (
        <p className="mt-3 rounded-2xl bg-amber-500/10 px-4 py-2.5 text-[12.5px] font-bold text-amber-700">
          {att.pendingLeaves} leave request abhi approval me pending hai.
        </p>
      )}
    </motion.section>
  )
}
