// ─────────────────────────────────────────────────────────────────────────────
// TodayTasksPanel.jsx — Dashboard ka "Aaj ka Kaam" panel  [NEW]
//
// Login karte hi pehli screen pe hi aaj ka kaam dikh jaaye — page kholne ka
// intezaar na karna pade.
//
//   EMPLOYEE / ADMIN → apne aaj ke kaam (status ke saath) + seedha submit link.
//   ADMIN / SUPER-ADMIN → uske upar poori team ka aaj ka score aur latest
//                         submissions (kisne kya kiya).
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo } from 'react'
import { motion } from 'motion/react'
import { ListTodo, ArrowUpRight, Clock, CheckCircle2, AlertTriangle, Send } from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useAuth } from '../../context/Auth'
import {
  decorateTask, taskStats, taskState, STATE_META, isSubmitted,
  priorityTone, todayISO, timeLabel,
} from '../../lib/dailyTaskRules'
import { Pill } from '../staff/ui'

const norm = (v) => String(v || '').trim().toLowerCase()

const TEAM_CARDS = [
  { key: 'total',     label: 'Assign Kiya', grad: 'from-indigo-500 to-violet-500' },
  { key: 'submitted', label: 'Submit Hua',  grad: 'from-emerald-500 to-teal-500' },
  { key: 'pending',   label: 'Abhi Baaki',  grad: 'from-amber-500 to-orange-500' },
  { key: 'late',      label: 'Late',        grad: 'from-rose-500 to-pink-500' },
]

export default function TodayTasksPanel({ onNavigate }) {
  const { rows, loading } = useCrmCollection('daily_tasks')
  const { currentUser, roleId } = useAuth()
  const isBoss = roleId === 'admin' || roleId === 'super-admin'
  const today = todayISO()

  const todayRows = useMemo(
    () => (rows || []).map(decorateTask).filter((r) => r.date === today),
    [rows, today],
  )

  const mine = useMemo(() => {
    const myId = String(currentUser?.id || '')
    const myName = norm(currentUser?.name)
    return todayRows
      .filter((r) => (r.assignedToId ? String(r.assignedToId) === myId : norm(r.assignedTo) === myName))
      .sort((a, b) => String(a.dueTime || '').localeCompare(String(b.dueTime || '')))
  }, [todayRows, currentUser])

  const teamStats = useMemo(() => taskStats(todayRows), [todayRows])
  const latest = useMemo(
    () => todayRows.filter(isSubmitted)
      .sort((a, b) => String(b.submittedTime || '').localeCompare(String(a.submittedTime || '')))
      .slice(0, 5),
    [todayRows],
  )

  // Kuch bhi na ho to dashboard pe khaali card mat dikhao
  if (loading || (!isBoss && mine.length === 0)) return null
  if (isBoss && todayRows.length === 0 && mine.length === 0) return null

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen mx-6 rounded-3xl p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
            <ListTodo size={20} strokeWidth={2.1} />
          </div>
          <div>
            <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">Aaj ka Kaam</h2>
            <p className="mt-0.5 text-[12px] font-medium text-slate-500">
              {isBoss
                ? 'Team ko diya gaya roz ka kaam aur shaam ki submissions.'
                : 'Jo kaam aaj ke liye mila hai — shaam ko yahin se submit karo.'}
            </p>
          </div>
        </div>
        <motion.button
          whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.96 }}
          onClick={() => onNavigate?.('daily-tasks')}
          className="glass shine flex items-center gap-2 self-start rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-colors hover:text-brand-600"
        >
          Open Daily Work <ArrowUpRight size={15} />
        </motion.button>
      </div>

      {/* Admin / super-admin: team ka aaj ka score */}
      {isBoss && todayRows.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TEAM_CARDS.map((c, i) => (
            <motion.div
              key={c.key}
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.05 + i * 0.04 }}
              className="glass shine rounded-2xl p-4"
            >
              <div className={`accent-bar mb-3 w-8 bg-gradient-to-r ${c.grad}`} />
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{c.label}</p>
              <p className="tnum mt-1.5 text-[22px] font-extrabold leading-none text-slate-800">{teamStats[c.key] ?? 0}</p>
            </motion.div>
          ))}
        </div>
      )}

      {/* Mera aaj ka kaam */}
      {mine.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            Mera Kaam ({mine.filter(isSubmitted).length}/{mine.length} submit)
          </p>
          <div className="space-y-1.5">
            {mine.slice(0, 5).map((r, i) => {
              const state = taskState(r)
              const meta = STATE_META[state] || STATE_META.open
              const done = isSubmitted(r)
              return (
                <motion.button
                  key={r.id}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.35, delay: 0.04 * i }}
                  onClick={() => onNavigate?.('daily-tasks')}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-white/60"
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                    done ? 'bg-emerald-500/12 text-emerald-600'
                         : state === 'overdue' ? 'bg-rose-500/12 text-rose-600'
                         : 'bg-amber-500/12 text-amber-600'}`}>
                    {done ? <CheckCircle2 size={15} /> : state === 'overdue' ? <AlertTriangle size={15} /> : <Clock size={15} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold text-slate-800">{r.title}</span>
                    <span className="block truncate text-[11px] font-medium text-slate-500">
                      {timeLabel(r.dueTime)} tak · {meta.label}
                    </span>
                  </span>
                  <Pill tone={priorityTone(r.priority)}>{r.priority}</Pill>
                  {!done && (
                    <span className="hidden shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm sm:flex">
                      <Send size={11} /> Submit
                    </span>
                  )}
                </motion.button>
              )
            })}
          </div>
        </div>
      )}

      {/* Admin / super-admin: aaj ki latest submissions */}
      {isBoss && latest.length > 0 && (
        <div className="mt-5 border-t border-white/50 pt-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Aaj ki Submissions</p>
          <div className="space-y-1.5">
            {latest.map((r, i) => (
              <motion.button
                key={r.id}
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, delay: 0.04 * i }}
                onClick={() => onNavigate?.('daily-tasks')}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-white/60"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-accent-400 text-[12px] font-bold text-white">
                  {String(r.assignedTo || '?').charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-slate-800">
                    {r.assignedTo} — {r.title}
                  </span>
                  <span className="block truncate text-[11px] font-medium text-slate-500">
                    {r.workDone || '—'}
                  </span>
                </span>
                <span className="tnum hidden shrink-0 text-[11.5px] font-bold text-slate-500 sm:block">
                  {r.submittedTime || '—'}{r.hoursSpent ? ` · ${r.hoursSpent}h` : ''}
                </span>
                <Pill tone={r.late ? 'amber' : 'emerald'}>{r.lateText}</Pill>
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </motion.section>
  )
}
