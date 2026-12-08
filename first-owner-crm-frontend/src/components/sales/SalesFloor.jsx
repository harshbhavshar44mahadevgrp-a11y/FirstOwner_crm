import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { PlayCircle, StopCircle, RotateCcw, Coffee, Play } from 'lucide-react'
import { openPause } from '../../context/WorkSession'

/*
 * Sales Portal "sales floor" pieces.
 * Signature: the Day Ring — 9 AM to 9 PM as a clock face. The shift lights it
 * up in marigold, a needle marks now, every lead logged is a tick, every
 * meeting a mint dot.
 */

const RING_START = 9 // 9 AM
const RING_HOURS = 12 // → 9 PM

const hourOf = (ms) => { const d = new Date(ms); return d.getHours() + d.getMinutes() / 60 }
const angleOf = (h) => (Math.min(Math.max(h - RING_START, 0), RING_HOURS) / RING_HOURS) * 360
const polar = (deg, r, c = 100) => {
  const rad = ((deg - 90) * Math.PI) / 180
  return [c + r * Math.cos(rad), c + r * Math.sin(rad)]
}
const meetingHour = (m) => { const [h, mi] = String(m).slice(11, 16).split(':').map(Number); return h + (mi || 0) / 60 }

export const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—')
/* "13:24" (server office time) → "01:24 pm", same look as hhmm. */
export const hm12 = (hm) => {
  const [h, m] = String(hm || '').split(':').map(Number)
  return Number.isFinite(h) ? `${String(h % 12 || 12).padStart(2, '0')}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` : '—'
}
export const shiftLength = (s, now) => {
  if (!s?.startAt) return '0h 00m'
  const m = Math.max(0, Math.round(((s.endAt ? Date.parse(s.endAt) : now) - Date.parse(s.startAt)) / 60000))
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

export function DayRing({ startAt, endAt, now, meetings = [], ticks = [], size = 240, children }) {
  const reduce = useReducedMotion()
  const R = 78
  const C = 2 * Math.PI * R
  const a0 = startAt ? angleOf(hourOf(Date.parse(startAt))) : 0
  const a1 = startAt ? angleOf(hourOf(endAt ? Date.parse(endAt) : now)) : 0
  const arc = Math.max(0, a1 - a0)
  const needle = angleOf(hourOf(now))
  const officeA = angleOf(10), officeB = angleOf(18)
  const [nx, ny] = polar(needle, R - 16)

  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: size }}>
      <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
        {/* office hours band 10–6 */}
        <circle cx="100" cy="100" r={R + 12} fill="none" stroke="var(--color-chai)" strokeOpacity="0.07" strokeWidth="4"
          strokeDasharray={`${((officeB - officeA) / 360) * 2 * Math.PI * (R + 12)} 999`}
          transform={`rotate(${officeA - 90} 100 100)`} strokeLinecap="round" />
        {/* track */}
        <circle cx="100" cy="100" r={R} fill="none" stroke="var(--color-chai)" strokeOpacity="0.1" strokeWidth="10" />
        {/* hour ticks + labels */}
        {Array.from({ length: RING_HOURS + 1 }, (_, i) => {
          const deg = (i / RING_HOURS) * 360
          const [x1, y1] = polar(deg, R - 8)
          const [x2, y2] = polar(deg, R - 4)
          const label = (RING_START + i) % 12 || 12
          const [lx, ly] = polar(deg, R - 18)
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-chai)" strokeOpacity="0.25" strokeWidth="1" />
              {i % 3 === 0 && i < RING_HOURS && (
                <text x={lx} y={ly} fill="var(--color-chai)" fillOpacity="0.45" fontSize="7" textAnchor="middle" dominantBaseline="middle" style={{ fontFamily: 'var(--font-data)' }}>{label}</text>
              )}
            </g>
          )
        })}
        {/* shift arc — lights up on start */}
        {startAt && (
          <motion.circle
            key={startAt}
            cx="100" cy="100" r={R} fill="none" stroke="var(--color-marigold)" strokeWidth="10" strokeLinecap="round"
            transform={`rotate(${a0 - 90} 100 100)`}
            initial={reduce ? false : { strokeDasharray: `0 ${C}` }}
            animate={{ strokeDasharray: `${(arc / 360) * C} ${C}` }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            style={{ filter: 'drop-shadow(0 0 6px rgb(255 176 32 / 0.55))' }}
          />
        )}
        {/* leads logged */}
        {ticks.map((t, i) => {
          const d = angleOf(hourOf(t))
          const [x1, y1] = polar(d, R + 7)
          const [x2, y2] = polar(d, R + 13)
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--color-marigold)" strokeWidth="1.6" strokeLinecap="round" />
        })}
        {/* meetings */}
        {meetings.map((m, i) => {
          const [x, y] = polar(angleOf(meetingHour(m)), R)
          return <circle key={i} cx={x} cy={y} r="4.2" fill="var(--color-mint)" stroke="var(--color-floor)" strokeWidth="1.5" />
        })}
        {/* needle */}
        <line x1="100" y1="100" x2={nx} y2={ny} stroke="var(--color-chai)" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="2 3" />
        <circle cx={nx} cy={ny} r="2.6" fill="var(--color-chai)" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

/* Confetti burst — re-fires whenever `fire` changes to a new truthy value. */
export function Confetti({ fire }) {
  const reduce = useReducedMotion()
  const [burst, setBurst] = useState(0)
  useEffect(() => { if (fire && !reduce) setBurst(fire) }, [fire, reduce])
  const bits = useMemo(() => Array.from({ length: 34 }, (_, i) => ({
    x: (Math.random() - 0.5) * 520,
    y: -120 - Math.random() * 260,
    r: Math.random() * 540 - 270,
    c: ['var(--color-marigold)', 'var(--color-mint)', 'var(--color-coral)', 'var(--color-chai)'][i % 4],
    w: 6 + Math.random() * 6,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [burst])
  if (!burst) return null
  return (
    <div key={burst} className="pointer-events-none fixed inset-x-0 top-1/3 z-[80] flex justify-center" aria-hidden="true">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute block rounded-[2px]"
          style={{ width: b.w, height: b.w * 0.45, background: b.c }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 420], rotate: b.r, opacity: [1, 1, 0] }}
          transition={{ duration: 1.9, ease: 'easeOut', times: [0, 0.35, 1] }}
        />
      ))}
    </div>
  )
}

const STATUS_DOT = {
  Online: 'bg-mint', Paused: 'bg-[#6f9dff]', Inactive: 'bg-marigold', Offline: 'bg-coral', Ended: 'bg-chai/40', 'Not started': 'bg-chai/20',
}
const STATUS_LINE = {
  Online: 'On shift', Paused: 'On a pause', Inactive: 'No CRM activity for 2.5 hours', Offline: 'CRM closed', Ended: 'Shift ended', 'Not started': 'Not on shift yet',
}

export function StatusDot({ status }) {
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      {status === 'Online' &&<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-60 motion-reduce:hidden" />}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${STATUS_DOT[status]}`} />
    </span>
  )
}

const greeting = (now) => { const h = new Date(now).getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }

/* Salesperson hero: ring + shift controls + today's assigned tasks. */
export function ShiftHero({ name, session, status, now, tasks = [], onOpenTasks, meetings, ticks, onStart, onEnd, onPause, onResume, busy }) {
  const paused = openPause(session)
  const pauseUsed = (session?.pauses || []).length > 0
  const done = tasks.filter((x) => ['Submitted', 'Approved'].includes(x.status)).length
  const first = String(name || '').split(' ')[0]
  const date = new Date(now).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-floor p-5 text-chai shadow-[0_30px_60px_-30px_rgb(26_11_18/0.8)] sm:p-7">
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-marigold/15 blur-3xl" />
      <div className="relative grid items-center gap-6 md:grid-cols-[minmax(0,260px)_1fr]">
        <DayRing startAt={session?.startAt} endAt={session?.endAt} now={now} meetings={meetings} ticks={ticks}>
          <div>
            <p className="font-data text-[30px] font-medium leading-none tracking-tight">{shiftLength(session, now)}</p>
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-chai/50">on shift today</p>
          </div>
        </DayRing>

        <div className="min-w-0">
          <p className="font-data text-[12px] text-chai/50">{date}</p>
          <h2 className="mt-1 font-display text-[30px] font-extrabold leading-[1.05] tracking-tight sm:text-[38px]">
            {greeting(now)}, {first || 'there'}
          </h2>
          <p className="mt-2 flex items-center gap-2 text-[14px] font-semibold text-chai/80">
            <StatusDot status={status} /> {STATUS_LINE[status]}{paused && ` · back by ${hhmm(paused.until)}`}
            {session && <span className="font-data text-[12.5px] text-chai/50">· checked in {session.inTime ? hm12(session.inTime) : hhmm(session.startAt)}</span>}
            {session?.late && <span className="rounded-full bg-coral/20 px-2 py-0.5 text-[11px] font-bold text-coral">LATE · half day</span>}
            {session?.remote && <span className="rounded-full bg-sky-400/20 px-2 py-0.5 text-[11px] font-bold text-sky-300">WFH</span>}
          </p>

          <div className="mt-6">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-chai/50">Today's tasks</p>
              <button onClick={onOpenTasks} className="font-data text-[14px] hover:underline">
                <span className="text-marigold">{done}</span><span className="text-chai/40"> / {tasks.length} done</span>
              </button>
            </div>
            {tasks.length === 0 ? (
              <p className="mt-2 text-[13px] text-chai/50">No tasks assigned for today. Your admin assigns them from Daily Work Tasks.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {tasks.slice(0, 4).map((x) => {
                  const ok = ['Submitted', 'Approved'].includes(x.status)
                  return (
                    <li key={x.id} className="flex items-center gap-2 text-[13.5px]">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${ok ? 'bg-mint' : x.status === 'Rework' ? 'bg-coral' : 'bg-chai/25'}`} />
                      <span className={`min-w-0 flex-1 truncate ${ok ? 'text-chai/50 line-through' : 'text-chai/90'}`}>{x.title || 'Task'}</span>
                      <span className="shrink-0 font-data text-[11.5px] text-chai/50">{x.status || 'Pending'}</span>
                    </li>
                  )
                })}
                {tasks.length > 4 && <li><button onClick={onOpenTasks} className="text-[12.5px] font-semibold text-marigold hover:underline">+{tasks.length - 4} more · open my tasks</button></li>}
              </ul>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!session && (
              <button disabled={busy} onClick={onStart}
                className="group flex items-center gap-2.5 rounded-full bg-marigold px-6 py-3 font-display text-[16px] font-bold text-floor shadow-[0_10px_30px_-8px_rgb(255_107_26/0.7)] transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-marigold/40 disabled:opacity-60">
                <PlayCircle size={20} /> Start shift
              </button>
            )}
            {session && !session.endAt && paused && onResume && (
              <button disabled={busy} onClick={onResume}
                className="flex items-center gap-2.5 rounded-full bg-mint px-5 py-2.5 text-[14px] font-bold text-floor transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mint/40 disabled:opacity-60">
                <Play size={17} /> Resume now
              </button>
            )}
            {session && !session.endAt && !paused && !pauseUsed && onPause && (
              <button disabled={busy} onClick={onPause} title="One paid break a day, up to 1 hour — no salary deduction. Your admin is notified."
                className="flex items-center gap-2.5 rounded-full border border-chai/20 px-5 py-2.5 text-[14px] font-bold text-chai/80 transition hover:border-sky-400 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400/30 disabled:opacity-60">
                <Coffee size={17} /> Pause 1 hour
              </button>
            )}
            {session && !session.endAt && (
              <button disabled={busy} onClick={onEnd}
                className="flex items-center gap-2.5 rounded-full border border-chai/20 px-5 py-2.5 text-[14px] font-bold text-chai/80 transition hover:border-coral hover:text-coral focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-coral/30 disabled:opacity-60">
                <StopCircle size={18} /> End shift
              </button>
            )}
            {session?.endAt && <p className="text-[13px] font-semibold text-chai/60">Shift ended at {hhmm(session.endAt)}{session.endedBy === 'auto-18:00' ? ' (closed automatically)' : ''}. See you tomorrow.</p>}
            {!session && <p className="text-[12.5px] text-chai/50">Starting the shift is your attendance check-in. After 10:10 it counts as a half day. It closes itself at 6:00 PM.</p>}
          </div>
        </div>
      </div>
    </section>
  )
}

/* Meetings + follow-ups that need attention, as one horizontal strip. */
export function NextUp({ items, onOpen }) {
  return (
    <section>
      <h3 className="mb-2 px-1 font-display text-[17px] font-bold tracking-tight text-slate-800">Next up</h3>
      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-slate-300/80 bg-white/40 px-5 py-6 text-[13.5px] font-semibold text-slate-500">
          Nothing booked. Set a meeting time or follow-up date on any lead and it shows up here.
        </p>
      ) : (
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
          {items.map((it) => (
            <button key={it.key} onClick={() => onOpen(it.row)}
              className="group w-[200px] shrink-0 snap-start rounded-3xl bg-white/70 p-4 text-left shadow-sm ring-1 ring-white/60 transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300">
              <span className={`inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide ${it.tone}`}>{it.kind}</span>
              <p className="mt-2 font-data text-[22px] font-medium leading-none text-slate-800">{it.when}</p>
              <p className="mt-2 truncate text-[14px] font-bold text-slate-800">{it.title}</p>
              <p className="truncate text-[12px] font-medium text-slate-500">{it.sub || ' '}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/* Pipeline stages in order, with counts — click to filter the list. */
export function PipelineRail({ stages, rows, active, onPick }) {
  const counts = useMemo(() => {
    const m = Object.fromEntries(stages.map((s) => [s, 0]))
    rows.forEach((r) => { const s = r.status || 'Interested'; if (s in m) m[s] += 1 })
    return m
  }, [stages, rows])
  return (
    <section>
      <div className="mb-2 flex items-center justify-between px-1">
        <h3 className="font-display text-[17px] font-bold tracking-tight text-slate-800">Pipeline</h3>
        {active && <button onClick={() => onPick('')} className="text-[12.5px] font-bold text-brand-600 hover:underline">Show all stages</button>}
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2">
        {stages.map((s) => {
          const on = active === s
          const lost = s === 'Not Interested' || s === 'No Response'
          const won = s === 'Converted'
          return (
            <button key={s} onClick={() => onPick(on ? '' : s)}
              className={`min-w-[112px] shrink-0 rounded-2xl px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300 ${
                on ? 'bg-floor text-chai shadow-lg' : 'bg-white/60 text-slate-700 hover:bg-white'}`}>
              <p className={`font-data text-[22px] font-medium leading-none ${on ? 'text-marigold' : won ? 'text-emerald-600' : lost ? 'text-slate-400' : 'text-slate-800'}`}>{counts[s]}</p>
              <p className="mt-1.5 text-[11.5px] font-bold leading-tight">{s}</p>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/* Boss view: the live sales floor — one pod per salesperson. */
export function FloorBoard({ people, now, onRestart }) {
  const on = people.filter((p) => ['Online', 'Paused', 'Inactive'].includes(p.status)).length
  const order = ['Online', 'Paused', 'Inactive', 'Offline', 'Ended', 'Not started']
  const sorted = [...people].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status))
  const count = (s) => people.filter((p) => p.status === s).length
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-floor p-5 text-chai shadow-[0_30px_60px_-30px_rgb(26_11_18/0.8)] sm:p-7">
      <div className="pointer-events-none absolute -left-24 -top-28 h-72 w-72 rounded-full bg-mint/10 blur-3xl" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-data text-[12px] text-chai/50">Sales floor · live · {hhmm(new Date(now).toISOString())}</p>
          <h2 className="mt-1 font-display text-[30px] font-extrabold leading-[1.05] tracking-tight sm:text-[38px]">
            {on} of {people.length} on the floor
          </h2>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {order.map((s) => (
            <span key={s} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-chai/70">
              <StatusDot status={s} /> <span className="font-data text-chai">{count(s)}</span> {s}
            </span>
          ))}
        </div>
      </div>

      {people.length === 0 ? (
        <p className="relative mt-6 text-[13.5px] font-semibold text-chai/60">No sales staff yet. Set a staff member's role to BDE, Sales Executive or Telecaller.</p>
      ) : (
        <div className="relative mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((p, i) => (
            <motion.div key={p.userId || p.name}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className={`flex items-center gap-4 rounded-3xl bg-floor-2 p-4 ${p.missing ? 'opacity-55' : ''}`}>
              <div className="w-[92px] shrink-0">
                <DayRing startAt={p.startAt} endAt={p.endAt} now={now} meetings={p.meetingTimes || []} ticks={p.ticks || []} size={92}>
                  <span className="font-display text-[22px] font-extrabold">{String(p.name || '?').charAt(0).toUpperCase()}</span>
                </DayRing>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-[17px] font-bold">{p.name || '—'}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-chai/70">
                  <StatusDot status={p.status} /> {p.status}{p.remote && <span className="rounded-full bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">WFH</span>}{p.status === 'Paused' && openPause(p) && <span className="font-data text-chai/50"> · back by {hhmm(openPause(p).until)}</span>}
                </p>
                {p.missing ? (
                  <p className="mt-2 text-[12px] text-chai/50">Not on shift yet</p>
                ) : (
                  <p className="mt-2 font-data text-[12px] leading-relaxed text-chai/60">
                    <span className="whitespace-nowrap">{hhmm(p.startAt)} → {p.endAt ? hhmm(p.endAt) : 'now'}</span> · <span className="whitespace-nowrap">{shiftLength(p, now)}</span><br />
                    <span className="whitespace-nowrap text-marigold">{p.leads} {p.leads === 1 ? 'lead' : 'leads'}</span> · <span className="whitespace-nowrap text-mint">{p.meetings} {p.meetings === 1 ? 'meeting' : 'meetings'}</span>{p.late && <> · <span className="whitespace-nowrap text-coral">late</span></>}{(p.pauses || []).some((x) => x.to) && <> · <span className="whitespace-nowrap text-sky-300">paused {(p.pauses || []).filter((x) => x.to).reduce((m, x) => m + Math.round((Date.parse(x.to) - Date.parse(x.from)) / 60000), 0)}m</span></>}
                  </p>
                )}
                {onRestart && p.status === 'Ended' && !p.missing && (
                  <button type="button" onClick={() => onRestart(p)}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-chai/10 px-3 py-1.5 text-[12px] font-semibold text-chai transition hover:bg-chai/20">
                    <RotateCcw size={13} /> Restart shift
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  )
}

/* Fires once when a value crosses a threshold (e.g. target reached). */
export function useCrossing(value, threshold, ready = true) {
  const prev = useRef(null)
  const [fired, setFired] = useState(0)
  useEffect(() => {
    // Not ready (data still loading) → ignore. The first ready value is only
    // remembered, so a page load with the goal already met does not celebrate.
    if (!ready) return
    if (prev.current !== null && prev.current < threshold && value >= threshold) setFired(Date.now())
    prev.current = value
  }, [value, threshold, ready])
  return fired
}
