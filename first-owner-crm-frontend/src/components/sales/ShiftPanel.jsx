import { useMemo, useState } from 'react'
import { ClipboardList, CalendarDays, StickyNote, Building2 } from 'lucide-react'
import FormModal from '../ui/FormModal'
import { ShiftHero, hhmm } from './SalesFloor'
import { useWorkSession, sessionStatus, localDay, officeMinutes } from '../../context/WorkSession'
import { useAuth } from '../../context/Auth'
import { useCrmUI } from '../../context/CrmUI'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useRequests } from '../../context/Requests'

/*
 * Start / Pause / End day for employees who are NOT in the sales team (they
 * have the same controls inside the Sales Portal). Shown on the employee
 * dashboard. Starting a day here is the attendance check-in from home; the
 * office kiosk stays the way to check in at the office.
 *
 * Who may start from here: work mode "Work from home" / "Hybrid" on their staff
 * card, or an approved Work From Home request for today. The server enforces
 * the same rule.
 */
const TASK_DONE = ['Submitted', 'Approved']
const WRAP_FIELDS = [
  { key: 'did', label: 'What I did today', type: 'textarea', full: true, rows: 5, icon: ClipboardList, placeholder: 'Tasks finished, what moved forward, what is pending…', dictate: true },
  { key: 'plan', label: "Tomorrow's plan", type: 'textarea', full: true, icon: CalendarDays, dictate: true },
  { key: 'blockers', label: 'Blockers / help needed (optional)', type: 'textarea', full: true, icon: StickyNote, dictate: true },
]
const REMOTE_MODES = ['work from home', 'hybrid']

function Banner({ text, action, onClick, tone = 'amber' }) {
  const cls = tone === 'rose' ? 'bg-rose-500/10 text-rose-700' : 'bg-amber-500/12 text-amber-800'
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-[13px] font-semibold ${cls}`}>
      <span>{text}</span>
      {action && <button type="button" onClick={onClick} className="rounded-full bg-[#1a0b12] px-4 py-1.5 text-[12.5px] font-bold text-[#fff6ea]">{action}</button>}
    </div>
  )
}

export default function ShiftPanel({ onNavigate }) {
  const { currentUser } = useAuth()
  const { toast, confirm } = useCrmUI()
  const work = useWorkSession()
  const { rows: staff } = useCrmCollection('staff')
  const { rows: tasks } = useCrmCollection('daily_tasks')
  const { leaves } = useRequests()
  const [busy, setBusy] = useState(false)
  const [wrapFor, setWrapFor] = useState(null)
  const t = localDay()
  const now = Date.now()

  const me = String(currentUser?.id || '')
  const myName = String(currentUser?.name || '').trim().toLowerCase()
  const card = useMemo(() => (staff || []).find((s) => String(s.id) === me || String(s.name || '').trim().toLowerCase() === myName) || null, [staff, me, myName])
  const mode = String(card?.workMode || 'Office')
  const wfhToday = useMemo(() => (leaves || []).some((l) => l.type === 'Work From Home' && l.status === 'Approved'
    && String(l.emp || '').trim().toLowerCase() === myName && l.from <= t && (l.to || l.from) >= t), [leaves, myName, t])
  const allowed = REMOTE_MODES.includes(mode.toLowerCase()) || wfhToday

  const myTasks = useMemo(() => (tasks || []).filter((x) => String(x.assignedToId) === me
    && (x.date === t || (x.date < t && !TASK_DONE.includes(x.status)))), [tasks, me, t])
  const status = sessionStatus(work.session, now)

  const run = async (fn, msg) => {
    setBusy(true)
    try { await fn(); toast(msg, 'success') } catch (e) { toast(e.message, 'error') }
    setBusy(false)
  }
  const pause = async () => {
    const ok = await confirm({
      title: 'Pause your day for 1 hour?',
      message: 'One break a day, up to an hour, with no salary deduction. Your admin is told when you pause and when you are back. It resumes by itself after an hour, or press Resume now.',
      confirmLabel: 'Pause 1 hour', tone: 'amber',
    })
    if (ok) await run(work.pause, 'Paused · back within the hour')
  }
  const handleWrap = async (v) => {
    if (!String(v.did || '').trim()) return toast('Write what you did today', 'error')
    try {
      if (wrapFor?.mode === 'wrap') await work.saveWrap(wrapFor.id, v)
      else await work.end(v)
      setWrapFor(null)
      toast(wrapFor?.mode === 'wrap' ? 'Wrap-up sent' : 'Day ended. Wrap-up sent to your admin.', 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const early = wrapFor?.mode === 'end' && officeMinutes() < 18 * 60

  // Not allowed to start from here and nothing open today → explain, don't show the buttons.
  if (!allowed && !work.session) {
    return (
      <div className="mx-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/70 px-5 py-4 text-[13px] font-semibold text-slate-600 ring-1 ring-slate-200/70">
        <span className="flex items-center gap-2"><Building2 size={16} className="text-brand-500" />
          Attendance for office days is marked at the office Attendance Portal. Working from home? Send a Work From Home request a day ahead.</span>
        <button type="button" onClick={() => onNavigate?.('staff')} className="rounded-full bg-[#1a0b12] px-4 py-1.5 text-[12.5px] font-bold text-[#fff6ea]">Request Work From Home</button>
      </div>
    )
  }

  return (
    <div className="mx-6 space-y-4">
      {work.pendingWrap && (
        <Banner tone="rose" text={`Your day on ${work.pendingWrap.date} closed without a wrap-up.`}
          action="Fill wrap-up" onClick={() => setWrapFor({ mode: 'wrap', id: work.pendingWrap.id, date: work.pendingWrap.date })} />
      )}
      {work.remind && work.session && !work.session.endAt && (
        <Banner text="Your day closes automatically at 6:00 PM. Fill your wrap-up and end the day now." action="End day" onClick={() => setWrapFor({ mode: 'end' })} />
      )}
      <ShiftHero
        name={currentUser?.name} session={work.session} status={status} now={now}
        tasks={myTasks} onOpenTasks={() => onNavigate?.('daily-tasks')} meetings={[]} ticks={[]}
        busy={busy}
        onStart={() => run(work.start, wfhToday || mode !== 'Office' ? 'Day started · working from home' : 'Day started')}
        onEnd={() => setWrapFor({ mode: 'end' })}
        onPause={pause} onResume={() => run(work.resume, 'Welcome back')}
      />
      <FormModal
        open={!!wrapFor}
        title={wrapFor?.mode === 'wrap' ? `Wrap-up · ${wrapFor.date}` : 'End day · wrap-up'}
        subtitle={`Tasks ${myTasks.filter((x) => TASK_DONE.includes(x.status)).length}/${myTasks.length} done${early ? ' · Before 6:00 PM this is an early check-out (salary cut).' : ''}`}
        fields={WRAP_FIELDS}
        initial={{}}
        saveLabel={wrapFor?.mode === 'wrap' ? 'Send wrap-up' : 'End day'}
        onSave={handleWrap}
        onClose={() => setWrapFor(null)}
      />
      {work.session?.endAt && <p className="text-[12px] font-semibold text-slate-500">Ended at {hhmm(work.session.endAt)}.</p>}
    </div>
  )
}
