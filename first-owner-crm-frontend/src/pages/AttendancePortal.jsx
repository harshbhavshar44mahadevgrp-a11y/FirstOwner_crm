// ─────────────────────────────────────────────────────────────────────────────
// AttendancePortal.jsx — office ki attendance machine jaisa alag portal.
//
// Login screen pe "Attendance Portal" chuno aur PORTAL ka ek hi username /
// password daalo (CRM accounts se alag — backend .env: CRM_PORTAL_USER /
// CRM_PORTAL_PASS). Andar har employee apna naam chun ke Check-In / Check-Out
// karta hai aur apna mahine ka hisaab dekhta hai.
//
// Rule (office 10:00 AM – 6:00 PM) — SERVER lagata hai (/api/crm/punch):
//   10:10 ke baad check-in      → Half Day, aadhe din ki salary cut
//   6:00 PM se pehle check-out  → jitne minute pehle gaye utne ki salary cut
// ─────────────────────────────────────────────────────────────────────────────
import { useCallback, useEffect, useState } from 'react'
import { LogIn, LogOut, CalendarCheck2, Clock, IndianRupee, AlarmClock, Power, User } from 'lucide-react'
import { portalGet, portalPunch, clearPortal } from '../lib/crmApi'
import { timeLabel } from '../lib/employeeRules'
import Select from '../components/ui/Select'

const LATE = 'For Late Attendance'
const EARLY = 'For Early Check-Out'
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`
const thisMonth = () => new Date().toISOString().slice(0, 7)

export default function AttendancePortal({ onExit }) {
  const [employees, setEmployees] = useState([])
  const [userId, setUserId] = useState('')
  const [data, setData] = useState(null)       // { person, rows, cuts, today }
  const [month, setMonth] = useState(thisMonth())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)         // { text, tone }
  const [now, setNow] = useState(new Date())

  const exit = useCallback(() => { clearPortal(); onExit?.() }, [onExit])

  const load = useCallback(async () => {
    try {
      const d = await portalGet(userId, month)
      setEmployees(d.employees || [])
      setData(d)
    } catch (e) {
      // Token expire → wapas login
      if (/expire|login/i.test(e.message)) exit()
      else setMsg({ text: e.message, tone: 'bad' })
    }
  }, [userId, month, exit])

  useEffect(() => { load() }, [load])
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t) }, [])
  useEffect(() => { setMsg(null) }, [userId])

  const today = data?.today
  const rows = [...(data?.rows || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const cuts = data?.cuts || []
  const cutOn = (d, reason) => cuts.filter((c) => c.date === d && c.reason === reason).reduce((s, c) => s + (Number(c.amount) || 0), 0)
  const myToday = rows.find((r) => r.date === today)
  const base = data?.person?.base || 0
  // The selected person's own timing (super admin sets it on the staff card).
  const sh = data?.person?.shift || { start: '10:00', end: '18:00', lateAfter: '10:10' }
  const totalCut = cuts.reduce((s, c) => s + (Number(c.amount) || 0), 0)

  const punch = async (op) => {
    setBusy(true); setMsg(null)
    try {
      const r = await portalPunch(op, userId)
      const who = data?.person?.name || ''
      if (op === 'in') {
        setMsg(r.status === 'Half Day'
          ? { text: `${who} — Check-In ${timeLabel(r.inTime)}. After ${timeLabel(sh.lateAfter)}, so Half Day · ${inr(r.salaryCut)} cut.`, tone: 'bad' }
          : { text: `${who} — Check-In ${timeLabel(r.inTime)} · Full Day ✓`, tone: 'good' })
      } else {
        setMsg(r.earlyCut > 0
          ? { text: `${who} — Check-Out ${timeLabel(r.outTime)}. Before ${timeLabel(sh.end)} · ${inr(r.earlyCut)} cut (${r.hours} hrs).`, tone: 'bad' }
          : { text: `${who} — Check-Out ${timeLabel(r.outTime)} · ${r.hours} ghante ✓`, tone: 'good' })
      }
      await load()
    } catch (e) {
      setMsg({ text: e.message, tone: 'bad' })
    }
    setBusy(false)
  }

  const clock = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  const stats = [
    { label: 'Full Day', value: rows.filter((r) => r.status === 'Present').length, icon: CalendarCheck2 },
    { label: 'Half Day', value: rows.filter((r) => r.status === 'Half Day').length, icon: AlarmClock },
    { label: 'Salary', value: inr(base), icon: IndianRupee },
    { label: 'Kul Cut', value: inr(totalCut), icon: Clock, bad: true },
    { label: 'Net Salary', value: inr(Math.max(0, base - totalCut)), icon: IndianRupee },
  ]

  return (
    <div className="h-[100dvh] overflow-y-auto">
      <div className="app-bg" />
      <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
        {/* Header */}
        <div className="glass-strong flex items-center gap-3 rounded-3xl p-5">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white">
            <CalendarCheck2 size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[18px] font-extrabold text-slate-800">Attendance Portal</h1>
            <p className="text-[12px] font-medium text-slate-500">
              {data?.person
                ? `${data.person.name}: ${timeLabel(sh.start)} – ${timeLabel(sh.end)} · After ${timeLabel(sh.lateAfter)} = Half Day · leaving before ${timeLabel(sh.end)} is cut per minute`
                : 'Each person has their own timing · 10 minutes late = Half Day · leaving early is cut per minute'}
            </p>
          </div>
          <button onClick={exit} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-rose-600 ring-1 ring-rose-300 hover:bg-rose-50">
            <Power size={14} /> Logout
          </button>
        </div>

        {/* Naam chuno + punch */}
        <div className="glass-strong rounded-3xl p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-[240px] flex-1">
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <User size={13} /> Select your name
              </label>
              <Select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                options={employees.map((e) => ({ value: e.id, label: e.name, icon: User, badge: 'from-brand-500 to-accent-500' }))}
                placeholder="Select name"
                ariaLabel="Select your name"
                className="field w-full rounded-xl px-3.5 py-3 text-[14px] font-bold text-slate-800"
              />
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Aaj · {today || ''}</div>
              <div className="text-[34px] font-extrabold leading-none text-slate-800">{clock}</div>
            </div>
          </div>

          {userId && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
              <div className="text-[13.5px] font-semibold text-slate-600">
                {!myToday && 'Not checked in today'}
                {myToday && `In ${timeLabel(myToday.inTime)}${myToday.outTime ? ` · Out ${timeLabel(myToday.outTime)} · ${myToday.hours} ghante` : ''} · ${myToday.status === 'Present' ? 'Full Day' : myToday.status}`}
              </div>
              <div className="flex gap-3">
                <button disabled={busy || !!myToday} onClick={() => punch('in')}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-6 py-3.5 text-[14px] font-extrabold text-white shadow-md disabled:opacity-40">
                  <LogIn size={18} /> Check In
                </button>
                <button disabled={busy || !myToday || !!myToday?.outTime} onClick={() => punch('out')}
                  className="flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-[14px] font-extrabold text-brand-700 ring-1 ring-brand-300 shadow-md disabled:opacity-40">
                  <LogOut size={18} /> Check Out
                </button>
              </div>
            </div>
          )}
          {msg && (
            <div className={`mt-4 rounded-xl px-4 py-2.5 text-[13px] font-semibold ${msg.tone === 'good' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-rose-500/10 text-rose-600'}`}>
              {msg.text}
            </div>
          )}
        </div>

        {userId && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-extrabold text-slate-800">{data?.person?.name} — monthly summary</h2>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
                className="field rounded-xl px-3 py-2 text-[13px] font-semibold" />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {stats.map((c) => (
                <div key={c.label} className="glass-strong rounded-2xl p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <c.icon size={13} /> {c.label}
                  </div>
                  <div className={`mt-1.5 text-[20px] font-extrabold ${c.bad ? 'text-rose-600' : 'text-slate-800'}`}>{c.value}</div>
                </div>
              ))}
            </div>

            <div className="glass-strong overflow-x-auto rounded-3xl p-2">
              <table className="w-full min-w-[640px] text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>{['Date', 'In', 'Out', 'Ghante', 'Din', 'Late Cut', 'Early Cut'].map((h) => <th key={h} className="px-3 py-2.5">{h}</th>)}</tr>
                </thead>
                <tbody className="font-semibold text-slate-700">
                  {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-500">No attendance this month</td></tr>}
                  {rows.map((r) => {
                    const lc = cutOn(r.date, LATE); const ec = cutOn(r.date, EARLY)
                    return (
                      <tr key={r.id} className="border-t border-slate-200">
                        <td className="px-3 py-2.5">{r.date}</td>
                        <td className="px-3 py-2.5">{timeLabel(r.inTime)}</td>
                        <td className="px-3 py-2.5">{r.outTime ? timeLabel(r.outTime) : '—'}</td>
                        <td className="px-3 py-2.5">{r.hours || 0}</td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${r.status === 'Half Day' ? 'bg-amber-500/15 text-amber-700' : 'bg-emerald-500/15 text-emerald-700'}`}>
                            {r.status === 'Present' ? 'Full Day' : r.status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-rose-600">{lc ? inr(lc) : '—'}</td>
                        <td className="px-3 py-2.5 text-rose-600">{ec ? inr(ec) : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
