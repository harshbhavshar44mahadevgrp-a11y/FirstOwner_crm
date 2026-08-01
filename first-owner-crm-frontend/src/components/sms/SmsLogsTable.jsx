import { motion, AnimatePresence } from 'motion/react'
import { ScrollText, Phone, MailX } from 'lucide-react'

const COLS = 'grid-cols-[1.3fr_1fr_1.1fr_1fr_0.9fr_1.6fr]'

const statusStyle = {
  Sent:    'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  Success: 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  Failed:  'bg-rose-500/12 text-rose-600 ring-rose-500/30',
  Error:   'bg-rose-500/12 text-rose-600 ring-rose-500/30',
  Skipped: 'bg-slate-400/15 text-slate-500 ring-slate-400/30',
  Pending: 'bg-amber-500/12 text-amber-600 ring-amber-500/30',
}

const dotColor = {
  Sent: 'bg-emerald-500', Success: 'bg-emerald-500',
  Failed: 'bg-rose-500', Error: 'bg-rose-500',
  Skipped: 'bg-slate-400', Pending: 'bg-amber-500',
}

function Row({ log, index }) {
  const style = statusStyle[log.status] || statusStyle.Pending
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.03, 0.3), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_16px_40px_rgba(46,54,36,0.13)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        <span className="tnum text-[12px] font-semibold text-slate-500">{log.time}</span>
        <span className="truncate text-[12.5px] font-bold text-slate-700" title={log.event}>{log.event}</span>
        <span className="truncate text-[12.5px] font-semibold text-slate-600" title={log.name}>{log.name}</span>
        <span className="flex items-center gap-1.5 text-slate-600">
          <Phone size={12} className="text-slate-400" />
          <span className="tnum text-[12px] font-semibold">{log.mobile}</span>
        </span>
        <span>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 ${style}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${dotColor[log.status] || 'bg-amber-500'}`} />
            {log.status}
          </span>
        </span>
        <span className="truncate text-[11.5px] font-medium text-slate-500" title={log.response}>{log.response}</span>
      </div>
    </motion.div>
  )
}

export default function SmsLogsTable({ logs }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.1 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="flex items-center gap-3 border-b border-white/50 px-6 py-4">
        <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <ScrollText size={19} strokeWidth={2.1} />
        </div>
        <div>
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">SMS Logs</h3>
          <p className="text-[12px] font-medium text-slate-500">Latest paid SMS gateway responses</p>
        </div>
      </div>

      <div className="scroll-area overflow-x-auto">
        <div className="min-w-[860px]">
          <div className={`${COLS} grid items-center gap-3 border-b border-white/40 bg-white/40 px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500`}>
            <span>Time</span>
            <span>Event</span>
            <span>Name</span>
            <span>Mobile</span>
            <span>Status</span>
            <span>Response / Error</span>
          </div>

          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {logs.length > 0 ? (
                logs.map((log, i) => <Row key={log.id} log={log} index={i} />)
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-3 py-14 text-center"
                >
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                    <MailX size={28} />
                  </div>
                  <p className="text-[15px] font-bold text-slate-600">No SMS logs found</p>
                  <p className="text-[13px] text-slate-400">Send a test SMS to see gateway responses here.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
