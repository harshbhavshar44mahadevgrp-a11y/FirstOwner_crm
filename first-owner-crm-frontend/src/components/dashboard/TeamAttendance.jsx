import { motion } from 'motion/react'
import { CalendarCheck, ArrowUpRight } from 'lucide-react'

const CARDS = [
  { key: 'punchedIn', label: 'Punched In Today', grad: 'from-emerald-500 to-teal-500' },
  { key: 'punchedOut', label: 'Punched Out', grad: 'from-sky-500 to-blue-500' },
  { key: 'late', label: 'Late Today', grad: 'from-amber-500 to-orange-500' },
  { key: 'absent', label: 'Not Punched', grad: 'from-rose-500 to-pink-500' },
  { key: 'pendingLeaves', label: 'Pending Leaves', grad: 'from-violet-500 to-fuchsia-500' },
  { key: 'totalStaff', label: 'Active Staff', grad: 'from-indigo-500 to-violet-500' },
]

/* Admin / super-admin: aaj ka team attendance snapshot */
export default function TeamAttendance({ att, onNavigate }) {
  if (!att) return null
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.14 }}
      className="glass-strong glass-sheen mx-6 rounded-3xl p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white shadow-md">
            <CalendarCheck size={20} strokeWidth={2.1} />
          </div>
          <div>
            <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">Today Attendance</h2>
            <p className="mt-0.5 text-[12px] font-medium text-slate-500">Aaj poori team ka punch-in status.</p>
          </div>
        </div>
        <motion.button
          whileHover={{ y: -2, scale: 1.02 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => onNavigate?.('staff')}
          className="glass shine flex items-center gap-2 self-start rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-colors hover:text-brand-600"
        >
          Open Attendance <ArrowUpRight size={15} />
        </motion.button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {CARDS.map((c, i) => (
          <motion.div
            key={c.key}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 + i * 0.04 }}
            className="glass shine rounded-2xl p-4"
          >
            <div className={`accent-bar mb-3 w-8 bg-gradient-to-r ${c.grad}`} />
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{c.label}</p>
            <p className="tnum mt-1.5 text-[22px] font-extrabold leading-none text-slate-800">{att[c.key] ?? 0}</p>
          </motion.div>
        ))}
      </div>
    </motion.section>
  )
}
