import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  User, Phone, Mail, Building2, MapPin, StickyNote, CalendarClock, Link2, MessageSquare, History,
  CalendarDays, ArrowRight, ArrowUpRight, Plus, Search, Download, LogOut, LayoutGrid, PlayCircle, StopCircle,
} from 'lucide-react'
import FormModal from '../components/ui/FormModal'
import Select from '../components/ui/Select'
import { LogoMark } from '../components/Logo'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useAuth } from '../context/Auth'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'
import { useWorkSession, sessionStatus, localDay } from '../context/WorkSession'
import { isSalesRole } from '../data/roles'
import { ShiftHero, NextUp, FloorBoard, Confetti, useCrossing, StatusDot, hhmm } from '../components/sales/SalesFloor'

/*
 * Sales Portal — its own full-screen app for BDE / BDM / sales staff.
 * Sections: Today · Leads · Meetings · Follow-ups · Team (admins only).
 * Data: `bde_leads` (one row per lead) + `work_sessions` (shift tracking).
 * Styled on the First Owner Media website: pill nav, ink CTAs, pastel canvas per section.
 */

const STATUS = ['Connection Sent', 'Message Sent', 'Active Conversation', 'No Response', 'Interested', 'Follow-up', 'Meeting Fixed', 'Converted', 'Not Interested']
const INDUSTRIES = ['Real Estate', 'Construction', 'Education', 'Healthcare', 'Hospitality', 'Travel & Tourism', 'Retail', 'E-commerce', 'Manufacturing', 'IT / Software', 'Finance & Insurance', 'Automobile', 'Food & Restaurant', 'Logistics', 'Media & Marketing', 'Other']
const SOURCES = ['Cold Call', 'WhatsApp', 'Reference', 'LinkedIn', 'Instagram', 'Website', 'Walk-in', 'Other']
const DONE = ['Converted', 'Not Interested']
const DAILY_TARGET = 20 // ponytail: one target for everyone; move to the staff record when targets differ per person

/* The board groups the 9 statuses into 5 lanes, in the order a deal moves. */
const LANES = [
  { id: 'new', label: 'New contact', statuses: ['Connection Sent', 'Message Sent'], dot: 'bg-brand-400' },
  { id: 'talk', label: 'Talking', statuses: ['Active Conversation', 'Interested', 'Follow-up'], dot: 'bg-accent-500' },
  { id: 'meet', label: 'Meeting', statuses: ['Meeting Fixed'], dot: 'bg-logo-teal' },
  { id: 'won', label: 'Won', statuses: ['Converted'], dot: 'bg-emerald-500' },
  { id: 'lost', label: 'Lost', statuses: ['No Response', 'Not Interested'], dot: 'bg-slate-400' },
]
const laneOf = (s) => LANES.find((l) => l.statuses.includes(s || 'Interested')) || LANES[1]
const NEXT_STATUS = { new: 'Active Conversation', talk: 'Meeting Fixed', meet: 'Converted' }

const FIELDS = [
  { key: 'clientName', label: 'Lead / Client Name', icon: User },
  { key: 'mobile', label: 'Mobile', type: 'tel', icon: Phone },
  { key: 'email', label: 'Email', type: 'email', icon: Mail },
  { key: 'company', label: 'Company / Business', icon: Building2 },
  { key: 'position', label: 'Position / Designation', icon: User },
  { key: 'industry', label: 'Industry', type: 'select', options: INDUSTRIES },
  { key: 'city', label: 'Location', icon: MapPin },
  { key: 'linkedin', label: 'LinkedIn Profile Link', full: true, icon: Link2 },
  { key: 'source', label: 'Source', type: 'select', options: SOURCES },
  { key: 'requirement', label: 'Client concern / Requirement', full: true },
  { key: 'status', label: 'Status', type: 'select', options: STATUS },
  { key: 'talkedOn', label: 'Contacted on', type: 'date', icon: CalendarClock },
  { key: 'nextFollowUp', label: 'Next follow-up', type: 'date', icon: CalendarClock },
  { key: 'meetingAt', label: 'Meeting date & time', type: 'datetime-local', icon: CalendarDays },
  { key: 'notes', label: 'Response / Conversation summary', type: 'textarea', full: true, icon: StickyNote },
]
const LOG_FIELDS = [
  { key: 'newUpdate', label: "New update — today's conversation with the client", type: 'textarea', full: true, icon: MessageSquare,
    placeholder: 'e.g. accepted connection, asked for pricing…' },
  { key: 'talkLog', label: 'Conversation history', type: 'textarea', full: true, rows: 6, readOnly: true, icon: History },
]
const EDIT_FIELDS = [...FIELDS, ...LOG_FIELDS]
const ADMIN_ACTIONS = ['Pending', 'Reviewed', 'Sent back to BDE', 'Assigned to team', 'Closed']
const adminFields = (staffNames) => [
  ...EDIT_FIELDS,
  { key: 'adminAction', label: 'Admin action', type: 'select', options: ADMIN_ACTIONS },
  { key: 'assignedTo', label: 'Assign to', type: 'select', options: ['— none —', ...staffNames] },
  { key: 'adminRemark', label: 'Admin remark / instruction (visible to BDE)', type: 'textarea', full: true, icon: StickyNote },
]
const EXPORT_COLS = [
  ['bdeName', 'BDE'], ['clientName', 'Lead'], ['mobile', 'Mobile'], ['email', 'Email'], ['company', 'Company'],
  ['position', 'Position'], ['industry', 'Industry'], ['city', 'Location'], ['linkedin', 'LinkedIn'], ['source', 'Source'],
  ['requirement', 'Requirement'], ['status', 'Status'], ['talkedOn', 'Talked On'], ['nextFollowUp', 'Next Follow-up'],
  ['meetingAt', 'Meeting'], ['notes', 'Response'], ['talkLog', 'Conversation history'],
].map(([key, label]) => ({ key, label }))

const today = () => localDay()
const addDays = (n) => localDay(new Date(Date.now() + n * 86400000))
const digits = (m) => String(m || '').replace(/\D/g, '').slice(-10)
const entryDay = (r) => String(r.lastUpdateAt || r.talkedOn || r.createdAt || '').slice(0, 10)
const meetingDay = (r) => String(r.meetingAt || '').slice(0, 10)
const shortDate = (d) => (d ? new Date(`${d}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '')
const stampNow = () => new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

/* New update goes on top of the history — old entries are never removed. */
const appendLog = (v, who) => {
  const txt = String(v.newUpdate || '').trim()
  if (!txt) return { ...v, newUpdate: '' }
  return { ...v, newUpdate: '', talkLog: `[${stampNow()} • ${who}] ${txt}\n${v.talkLog || ''}`.trim() }
}

function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

/* Section canvas = website-style pastel, one per section. */
const SECTIONS = [
  { id: 'today', label: 'Today', tint: '#ffd2b8' },
  { id: 'leads', label: 'Leads', tint: '#d9ccff' },
  { id: 'meetings', label: 'Meetings', tint: '#cfe9e4' },
  { id: 'followups', label: 'Follow-ups', tint: '#fbe2ae' },
  { id: 'team', label: 'Team', tint: '#f7c6d2', boss: true },
]

/* Big two-tone uppercase headline, the website's signature. */
function Headline({ a, b, sub, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[clamp(36px,5.2vw,68px)] font-medium uppercase leading-[0.92] tracking-[-0.035em] text-ink">
          {a} {b && <span className="text-orange-ink">{b}</span>}
        </h1>
        {sub && <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-500">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

const InkBtn = ({ icon: Icon = Plus, children, ...p }) => (
  <button {...p} className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-semibold text-cream shadow-[0_14px_30px_-14px_rgba(26,11,18,0.7)] transition hover:bg-[#2b1c23] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300">
    <Icon size={16} /> {children}
  </button>
)
const PillBtn = ({ icon: Icon, children, ...p }) => (
  <button {...p} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13.5px] font-semibold text-ink shadow-sm transition hover:bg-cream focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300">
    {Icon && <Icon size={15} />} {children}
  </button>
)
function QuickContact({ r }) {
  if (!digits(r.mobile)) return null
  return (
    <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
      <a href={`tel:${r.mobile}`} className="rounded-full bg-cream px-2.5 py-1 text-[11.5px] font-semibold text-ink hover:bg-cream-2">Call</a>
      <a href={`https://wa.me/91${digits(r.mobile)}?text=${encodeURIComponent(`Hello ${r.clientName || ''}, this is First Owner Media reaching out.`)}`}
        target="_blank" rel="noreferrer" className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-700 hover:bg-emerald-100">WhatsApp</a>
    </span>
  )
}

/* ── Leads board ───────────────────────────────────────────────────────── */
function LeadCard({ r, showBde, onOpen, onAdvance }) {
  const lane = laneOf(r.status)
  const next = NEXT_STATUS[lane.id]
  return (
    <motion.div layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      role="button" tabIndex={0} onClick={() => onOpen(r)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r)}
      className="group cursor-pointer rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-ink/5 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[14.5px] font-semibold text-ink">{r.clientName || '—'}</p>
        {r.adminSeen === false && showBde && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent-500" title="New update" />}
      </div>
      <p className="truncate text-[12.5px] text-ink-500">{[r.company, r.industry].filter(Boolean).join(' · ') || ' '}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-ink-500">{r.status || 'Interested'}</span>
        {r.meetingAt && !DONE.includes(r.status) && <span className="rounded-full bg-[#cfe9e4] px-2 py-0.5 text-[11px] font-semibold text-logo-teal">Meet {shortDate(meetingDay(r))} {String(r.meetingAt).slice(11, 16)}</span>}
        {r.nextFollowUp && !DONE.includes(r.status) && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.nextFollowUp < today() ? 'bg-rose-100 text-rose-700' : 'bg-sand text-[#8a5a00]'}`}>Follow-up {shortDate(r.nextFollowUp)}</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        {showBde ? <span className="truncate text-[11.5px] font-semibold text-ink-400">{r.bdeName}</span> : <QuickContact r={r} />}
        {next && (
          <button onClick={(e) => { e.stopPropagation(); onAdvance(r, next) }}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-cream opacity-80 transition hover:opacity-100"
            title={`Move to ${next}`}>
            {next === 'Converted' ? 'Won' : laneOf(next).label} <ArrowRight size={12} />
          </button>
        )}
      </div>
    </motion.div>
  )
}

function LeadsBoard({ rows, showBde, onOpen, onAdvance }) {
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
      {LANES.map((l) => {
        const list = rows.filter((r) => laneOf(r.status).id === l.id)
        return (
          <section key={l.id} className="w-[280px] shrink-0 snap-start rounded-[24px] bg-white/45 p-3 ring-1 ring-white/60 backdrop-blur-sm lg:w-auto lg:flex-1 lg:basis-0">
            <header className="mb-3 flex items-center justify-between px-1">
              <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink">
                <span className={`h-2 w-2 rounded-full ${l.dot}`} /> {l.label}
              </p>
              <span className="rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold text-ink-500">{list.length}</span>
            </header>
            <div className="space-y-2.5">
              {list.length === 0 && <p className="rounded-2xl border border-dashed border-ink/10 px-3 py-6 text-center text-[12.5px] text-ink-400">Nothing here</p>}
              {list.map((r) => <LeadCard key={r.id} r={r} showBde={showBde} onOpen={onOpen} onAdvance={onAdvance} />)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/* ── Agenda list (meetings / follow-ups) ───────────────────────────────── */
function AgendaGroup({ title, tone, items, showBde, onOpen, when, empty }) {
  if (!items.length && !empty) return null
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink">
        <span className={`h-2 w-2 rounded-full ${tone}`} /> {title} <span className="text-ink-400">· {items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-ink/10 bg-white/40 px-4 py-5 text-[13px] text-ink-400">{empty}</p>
      ) : (
        <div className="overflow-hidden rounded-[22px] bg-white shadow-sm ring-1 ring-ink/5">
          {items.map((r) => (
            <div key={r.id} role="button" tabIndex={0} onClick={() => onOpen(r)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r)}
              className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 border-b border-ink/5 px-4 py-3.5 last:border-0 hover:bg-cream/60">
              <p className="w-[92px] shrink-0 text-[20px] font-medium tabular-nums leading-none text-ink">{when(r)}</p>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-semibold text-ink">{r.clientName || '—'}</p>
                <p className="truncate text-[12.5px] text-ink-500">{[r.company, r.industry, r.requirement].filter(Boolean).join(' · ') || ' '}</p>
              </div>
              {showBde && <span className="truncate text-[12px] font-semibold text-ink-400">{r.bdeName}</span>}
              <QuickContact r={r} />
              <ArrowUpRight size={16} className="text-ink-400" />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/* ── Team table (admins) ───────────────────────────────────────────────── */
function TeamTable({ rows, people, onPick }) {
  const t = today()
  const week = addDays(-6)
  const stats = useMemo(() => {
    const map = new Map()
    people.forEach((p) => map.set(String(p.userId || p.name), { key: String(p.userId || p.name), name: p.name, status: p.status, total: 0, week: 0, meet: 0, won: 0, overdue: 0 }))
    rows.forEach((r) => {
      const key = String(r.bdeId || r.bdeName)
      const s = map.get(key) || { key, name: r.bdeName || 'Unknown', status: 'Not started', total: 0, week: 0, meet: 0, won: 0, overdue: 0 }
      s.total += 1
      if (entryDay(r) >= week) s.week += 1
      if (r.meetingAt && meetingDay(r) >= t && !DONE.includes(r.status)) s.meet += 1
      if (r.status === 'Converted') s.won += 1
      if (r.nextFollowUp && r.nextFollowUp < t && !DONE.includes(r.status)) s.overdue += 1
      map.set(key, s)
    })
    return [...map.values()].sort((a, b) => b.week - a.week)
  }, [rows, people, t, week])
  return (
    <div className="overflow-x-auto rounded-[24px] bg-white shadow-sm ring-1 ring-ink/5">
      <table className="w-full min-w-[720px] text-left">
        <thead>
          <tr className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-400">
            {['Salesperson', 'Now', 'Leads (7 days)', 'All leads', 'Upcoming meetings', 'Won', 'Overdue follow-ups', ''].map((h) => <th key={h} className="px-5 py-3.5 font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.key} onClick={() => onPick(s)} className="cursor-pointer border-t border-ink/5 text-[14px] text-ink hover:bg-cream/60">
              <td className="px-5 py-3.5 font-semibold">{s.name}</td>
              <td className="px-5 py-3.5"><span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-500"><StatusDot status={s.status} /> {s.status}</span></td>
              <td className="px-5 py-3.5 tabular-nums">{s.week}</td>
              <td className="px-5 py-3.5 tabular-nums">{s.total}</td>
              <td className="px-5 py-3.5 tabular-nums">{s.meet}</td>
              <td className="px-5 py-3.5 tabular-nums text-emerald-700">{s.won}</td>
              <td className={`px-5 py-3.5 tabular-nums ${s.overdue ? 'font-semibold text-rose-600' : ''}`}>{s.overdue}</td>
              <td className="px-5 py-3.5 text-right"><span className="text-[12.5px] font-semibold text-brand-600">See leads →</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* Boss board: today's sessions + sales staff who haven't started. */
function buildPeople(sessions, staff, rows, t, now) {
  const todays = [...new Map(sessions.filter((s) => s.date === t).map((s) => [String(s.userId), s])).values()]
  const started = new Set(todays.map((s) => String(s.name || '').trim().toLowerCase()))
  const own = (s) => rows.filter((r) => String(r.bdeId) === String(s.userId))
  return [
    ...todays.map((s) => {
      const mine = own(s)
      return {
        ...s,
        status: sessionStatus(s, now),
        leads: mine.filter((r) => entryDay(r) === t).length,
        meetings: mine.filter((r) => meetingDay(r) === t).length,
        ticks: mine.filter((r) => entryDay(r) === t).map((r) => Date.parse(r.lastUpdateAt || r.createdAt)).filter(Number.isFinite),
        meetingTimes: mine.filter((r) => meetingDay(r) === t && !DONE.includes(r.status)).map((r) => r.meetingAt),
      }
    }),
    ...(staff || [])
      .filter((s) => isSalesRole(s.role) && s.status !== 'Inactive' && !started.has(String(s.name || '').trim().toLowerCase()))
      .map((s) => ({ name: s.name, missing: true, status: 'Not started' })),
  ]
}

/* ══════════════════════════════════════════════════════════════════════ */
export default function SalesPortal({ onExit }) {
  const { toast } = useCrmUI()
  const { currentUser, subRole, logout } = useAuth()
  const work = useWorkSession() || {}
  const { rows: staff } = useCrmCollection('staff')
  const { rows, loading, add, update, remove } = useCrmCollection('bde_leads')
  const now = useNow()
  const t = today()

  const role = String(currentUser?.role || '').toLowerCase()
  const isBoss = role === 'admin' || role === 'super-admin'
  const isSeller = isSalesRole(subRole)
  const who = currentUser?.name || currentUser?.username || (isBoss ? 'Admin' : 'BDE')

  const [section, setSection] = useState('today')
  const [addOpen, setAddOpen] = useState(false)
  const [meetOpen, setMeetOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [search, setSearch] = useState('')
  const [industry, setIndustry] = useState('')
  const [person, setPerson] = useState('') // boss: filter by salesperson key
  const [busy, setBusy] = useState(false)
  const [converted, setConverted] = useState(0)

  const mine = useMemo(() => rows.filter((r) => String(r.bdeId) === String(currentUser?.id)), [rows, currentUser])
  const scope = isBoss ? rows : mine
  const leadsToday = mine.filter((r) => entryDay(r) === t).length
  const targetHit = useCrossing(leadsToday, DAILY_TARGET, !loading)
  const people = useMemo(() => buildPeople(work.sessions || [], staff, rows, t, now), [work.sessions, staff, rows, t, now])
  const staffNames = useMemo(() => [...new Set((staff || []).map((s) => s.name).filter(Boolean))], [staff])
  const sellers = useMemo(() => [...new Map(rows.map((r) => [String(r.bdeId || r.bdeName), r.bdeName || 'Unknown'])).entries()], [rows])

  useEffect(() => {
    if (!isBoss) return
    const id = setInterval(() => work.reload?.(), 60000)
    return () => clearInterval(id)
  }, [isBoss, work.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return scope.filter((r) =>
      (!industry || r.industry === industry) &&
      (!person || String(r.bdeId || r.bdeName) === person) &&
      (!q || `${r.clientName} ${r.mobile} ${r.company} ${r.city} ${r.requirement} ${r.status} ${r.bdeName}`.toLowerCase().includes(q)))
  }, [scope, search, industry, person])

  const live = (r) => !DONE.includes(r.status)
  const meetings = useMemo(() => {
    const list = filtered.filter((r) => r.meetingAt && live(r)).sort((a, b) => (a.meetingAt < b.meetingAt ? -1 : 1))
    const tm = addDays(1), wk = addDays(7)
    return {
      past: list.filter((r) => meetingDay(r) < t && meetingDay(r) >= addDays(-14) && r.status === 'Meeting Fixed').reverse(),
      today: list.filter((r) => meetingDay(r) === t),
      tomorrow: list.filter((r) => meetingDay(r) === tm),
      week: list.filter((r) => meetingDay(r) > tm && meetingDay(r) <= wk),
      later: list.filter((r) => meetingDay(r) > wk),
    }
  }, [filtered, t])
  const follow = useMemo(() => {
    const list = filtered.filter((r) => r.nextFollowUp && live(r)).sort((a, b) => (a.nextFollowUp < b.nextFollowUp ? -1 : 1))
    return {
      overdue: list.filter((r) => r.nextFollowUp < t),
      today: list.filter((r) => r.nextFollowUp === t),
      upcoming: list.filter((r) => r.nextFollowUp > t && r.nextFollowUp <= addDays(7)),
    }
  }, [filtered, t])

  /* Next up (Today section): meetings first, then due follow-ups. */
  const nextUp = useMemo(() => [
    ...scope.filter((r) => r.meetingAt && meetingDay(r) >= t && live(r)).sort((a, b) => (a.meetingAt < b.meetingAt ? -1 : 1)).map((r) => ({
      key: `m${r.id}`, row: r, kind: 'Meeting', tone: 'bg-[#cfe9e4] text-logo-teal',
      when: meetingDay(r) === t ? String(r.meetingAt).slice(11, 16) : shortDate(meetingDay(r)),
      title: r.clientName || '—', sub: [r.industry, isBoss && r.bdeName].filter(Boolean).join(' · '),
    })),
    ...scope.filter((r) => r.nextFollowUp && r.nextFollowUp <= t && live(r)).sort((a, b) => (a.nextFollowUp < b.nextFollowUp ? -1 : 1)).map((r) => ({
      key: `f${r.id}`, row: r, kind: r.nextFollowUp < t ? 'Overdue follow-up' : 'Follow-up',
      tone: r.nextFollowUp < t ? 'bg-rose-100 text-rose-700' : 'bg-sand text-[#8a5a00]',
      when: r.nextFollowUp < t ? shortDate(r.nextFollowUp) : 'Today',
      title: r.clientName || '—', sub: [r.company, isBoss && r.bdeName].filter(Boolean).join(' · '),
    })),
  ].slice(0, 30), [scope, t, isBoss])

  /* ── actions ── */
  const openDetail = (r) => {
    setDetail(r)
    if (isBoss && r.adminSeen === false) update(r.id, { adminSeen: true }).catch(() => {})
  }
  const shift = async (fn, msg) => {
    setBusy(true)
    try { await fn(); toast(msg, 'success') } catch (e) { toast(e.message, 'error') }
    setBusy(false)
  }
  const handleAdd = async (v) => {
    if (!String(v.clientName || '').trim()) return toast('Enter the lead name', 'error')
    const dup = digits(v.mobile) && rows.find((r) => digits(r.mobile) === digits(v.mobile))
    if (dup) return toast(`This number is already with ${dup.bdeName || 'another BDE'} (${dup.clientName})`, 'error')
    try {
      await add({
        ...v,
        status: v.meetingAt && (!v.status || v.status === 'Interested') ? 'Meeting Fixed' : (v.status || 'Interested'),
        talkedOn: v.talkedOn || t,
        bdeId: currentUser?.id,
        bdeName: who,
        talkLog: v.notes ? `[${stampNow()} • ${who}] ${v.notes}` : '',
        adminSeen: false,
      })
      setAddOpen(false)
      toast('Lead added', 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const sellerPatch = () => ({ lastUpdateAt: new Date().toISOString(), lastUpdateBy: who, adminSeen: false })
  const handleSave = async (v) => {
    try {
      const base = appendLog(v, who)
      const patch = isBoss
        ? { ...base, assignedTo: base.assignedTo === '— none —' ? '' : base.assignedTo, handledBy: who, handledAt: new Date().toISOString(), adminSeen: true }
        : { ...base, ...sellerPatch() }
      await update(detail.id, patch)
      if (patch.status === 'Converted' && detail.status !== 'Converted') setConverted(Date.now())
      setDetail(null)
      toast('Lead saved', 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const handleAdvance = async (r, status) => {
    try {
      await update(r.id, {
        status,
        talkLog: `[${stampNow()} • ${who}] Moved to ${status}\n${r.talkLog || ''}`.trim(),
        ...(isBoss ? {} : sellerPatch()),
      })
      if (status === 'Converted') setConverted(Date.now())
      toast(`${r.clientName || 'Lead'} → ${status}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const handleDelete = async () => {
    try { await remove(detail.id); setDetail(null); toast('Lead deleted', 'success') } catch (e) { toast(e.message, 'error') }
  }

  /* Schedule meeting: pick one of your open leads + time. */
  const leadOptions = useMemo(() => scope.filter(live).map((r) => `${r.clientName || '—'} · ${r.mobile || r.company || r.id}`), [scope])
  const MEET_FIELDS = [
    { key: 'lead', label: 'Lead', type: 'select', options: leadOptions, full: true },
    { key: 'meetingAt', label: 'Date & time', type: 'datetime-local', icon: CalendarDays },
    { key: 'note', label: 'Agenda / note (optional)', type: 'textarea', full: true, icon: StickyNote },
  ]
  const handleMeet = async (v) => {
    const r = scope.filter(live).find((x) => `${x.clientName || '—'} · ${x.mobile || x.company || x.id}` === v.lead)
    if (!r) return toast('Pick a lead', 'error')
    if (!v.meetingAt) return toast('Pick the meeting date and time', 'error')
    try {
      await update(r.id, {
        meetingAt: v.meetingAt,
        status: r.status === 'Converted' ? r.status : 'Meeting Fixed',
        talkLog: `[${stampNow()} • ${who}] Meeting set for ${String(v.meetingAt).replace('T', ' ')}${v.note ? ` — ${v.note}` : ''}\n${r.talkLog || ''}`.trim(),
        ...(isBoss ? {} : sellerPatch()),
      })
      setMeetOpen(false)
      toast('Meeting scheduled', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const sections = SECTIONS.filter((s) => !s.boss || isBoss)
  const tint = SECTIONS.find((s) => s.id === section)?.tint || '#ffd2b8'
  const status = sessionStatus(work.session, now)
  const counts = {
    leads: scope.length,
    meetings: meetings.today.length + meetings.tomorrow.length + meetings.week.length + meetings.later.length,
    followups: follow.overdue.length + follow.today.length,
  }

  const Filters = (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-full bg-white px-4 py-2.5 shadow-sm ring-1 ring-ink/5 focus-within:ring-4 focus-within:ring-accent-300">
        <Search size={16} className="text-ink-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search lead, mobile, company…" className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-400" />
      </label>
      <div className="w-[190px]">
        <Select value={industry} onChange={(e) => setIndustry(e.target.value)} ariaLabel="Filter by industry" className="rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300">
          <option value="">All industries</option>
          {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
        </Select>
      </div>
      {isBoss && (
        <div className="w-[190px]">
          <Select value={person} onChange={(e) => setPerson(e.target.value)} ariaLabel="Filter by salesperson" className="rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300">
            <option value="">All salespeople</option>
            {sellers.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </Select>
        </div>
      )}
    </div>
  )

  return (
    <div className="relative h-[100dvh] overflow-y-auto font-sans text-ink" style={{ background: `linear-gradient(172deg, ${tint} 0%, #fff6ea 62%)`, transition: 'background .6s' }}>
      <Confetti fire={Math.max(targetHit, converted)} />

      {/* Top bar — website nav: wordmark, white pills, ink active pill */}
      <header className="sticky top-0 z-30 border-b border-ink/5 bg-white/55 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#393a3c] shadow"><LogoMark variant="light" style={{ width: 24 }} /></div>
            <div className="leading-none">
              <p className="font-brand text-[15px] font-extrabold tracking-tight">FIRST OWNER <span className="text-logo-teal">MEDIA</span></p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-ink-400">Sales Portal</p>
            </div>
          </div>

          <nav className="order-3 -mx-1 flex w-full gap-1.5 overflow-x-auto px-1 pb-1 md:order-none md:mx-auto md:w-auto md:pb-0" aria-label="Sales Portal sections">
            {sections.map((s) => {
              const on = section === s.id
              const n = counts[s.id]
              return (
                <button key={s.id} onClick={() => setSection(s.id)} aria-current={on ? 'page' : undefined}
                  className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300 ${on ? 'bg-ink text-cream' : 'bg-white text-ink shadow-sm hover:bg-cream'}`}>
                  {s.label}{n ? <span className={`ml-1.5 text-[12px] ${on ? 'text-cream/60' : 'text-ink-400'}`}>{n}</span> : null}
                </button>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {isSeller && !isBoss && (section !== 'today' || work.session) && (
              !work.session ? (
                <button disabled={busy} onClick={() => shift(work.start, 'Shift started')} className="inline-flex items-center gap-1.5 rounded-full bg-accent-500 px-4 py-2 text-[13.5px] font-semibold text-white shadow hover:bg-accent-600 disabled:opacity-60">
                  <PlayCircle size={16} /> Start shift
                </button>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold shadow-sm">
                  <StatusDot status={status} /> {status === 'Ended' ? `Ended ${hhmm(work.session.endAt)}` : `${status} · since ${hhmm(work.session.startAt)}`}
                  {!work.session.endAt && (
                    <button disabled={busy} onClick={() => shift(work.end, 'Shift ended')} className="ml-1 inline-flex items-center gap-1 text-ink-400 hover:text-rose-600" title="End shift">
                      <StopCircle size={15} />
                    </button>
                  )}
                </span>
              )
            )}
            <PillBtn icon={LayoutGrid} onClick={onExit} title="Open the full CRM">CRM</PillBtn>
            <button onClick={logout} title="Log out" className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink-500 shadow-sm hover:text-rose-600"><LogOut size={16} /></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 pb-16 pt-8 sm:px-8">
        <AnimatePresence mode="wait">
          <motion.div key={section} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="space-y-7">

            {section === 'today' && (
              <>
                {isBoss ? (
                  <FloorBoard people={people} now={now} />
                ) : (
                  <ShiftHero
                    name={who} session={work.session} status={status} now={now}
                    leadsToday={leadsToday} target={DAILY_TARGET}
                    meetings={mine.filter((r) => meetingDay(r) === t && live(r)).map((r) => r.meetingAt)}
                    ticks={mine.filter((r) => entryDay(r) === t).map((r) => Date.parse(r.lastUpdateAt || r.createdAt)).filter(Number.isFinite)}
                    busy={busy} onStart={() => shift(work.start, 'Shift started')} onEnd={() => shift(work.end, 'Shift ended')}
                  />
                )}
                <NextUp items={nextUp} onOpen={openDetail} />
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ['Leads this week', scope.filter((r) => entryDay(r) >= addDays(-6)).length, 'leads'],
                    ['Meetings ahead', counts.meetings, 'meetings'],
                    ['Follow-ups due', counts.followups, 'followups'],
                  ].map(([label, n, go]) => (
                    <button key={label} onClick={() => setSection(go)} className="group rounded-[24px] bg-white p-5 text-left shadow-sm ring-1 ring-ink/5 transition hover:-translate-y-0.5 hover:shadow-md">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-400">{label}</p>
                      <p className="mt-2 text-[44px] font-medium leading-none tabular-nums tracking-tight">{n}</p>
                      <p className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-600">Open <ArrowRight size={14} className="transition group-hover:translate-x-0.5" /></p>
                    </button>
                  ))}
                </div>
              </>
            )}

            {section === 'leads' && (
              <>
                <Headline a="Every lead." b="One board." sub="Click a card to open it. The small black button moves a lead to the next stage.">
                  {isBoss && <PillBtn icon={Download} onClick={() => exportCSV(filtered, EXPORT_COLS, 'sales-leads')}>Export</PillBtn>}
                  {isSeller && !isBoss && <InkBtn onClick={() => setAddOpen(true)}>Add lead</InkBtn>}
                </Headline>
                {Filters}
                {loading ? <p className="text-[14px] text-ink-400">Loading leads…</p> : <LeadsBoard rows={filtered} showBde={isBoss} onOpen={openDetail} onAdvance={handleAdvance} />}
              </>
            )}

            {section === 'meetings' && (
              <>
                <Headline a="Meetings" b="booked." sub="Every meeting with a date and time, soonest first.">
                  <InkBtn icon={CalendarDays} onClick={() => setMeetOpen(true)}>Schedule meeting</InkBtn>
                </Headline>
                {Filters}
                <AgendaGroup title="Needs an outcome" tone="bg-rose-500" items={meetings.past} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(meetingDay(r))} />
                <AgendaGroup title="Today" tone="bg-logo-teal" items={meetings.today} showBde={isBoss} onOpen={openDetail} when={(r) => String(r.meetingAt).slice(11, 16)} empty="No meetings today. Schedule one from any open lead." />
                <AgendaGroup title="Tomorrow" tone="bg-brand-500" items={meetings.tomorrow} showBde={isBoss} onOpen={openDetail} when={(r) => String(r.meetingAt).slice(11, 16)} />
                <AgendaGroup title="This week" tone="bg-accent-500" items={meetings.week} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(meetingDay(r))} />
                <AgendaGroup title="Later" tone="bg-slate-400" items={meetings.later} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(meetingDay(r))} />
              </>
            )}

            {section === 'followups' && (
              <>
                <Headline a="Follow-ups" b="due." sub="Call or WhatsApp straight from the list. Open a lead to log what happened and set the next date." />
                {Filters}
                <AgendaGroup title="Overdue" tone="bg-rose-500" items={follow.overdue} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(r.nextFollowUp)} />
                <AgendaGroup title="Today" tone="bg-accent-500" items={follow.today} showBde={isBoss} onOpen={openDetail} when={() => 'Today'} empty="Nothing due today." />
                <AgendaGroup title="Next 7 days" tone="bg-brand-500" items={follow.upcoming} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(r.nextFollowUp)} />
              </>
            )}

            {section === 'team' && isBoss && (
              <>
                <Headline a="The team," b="today." sub="Who is on shift, and what each salesperson has done. Click a row to see their leads." />
                <FloorBoard people={people} now={now} />
                <TeamTable rows={rows} people={people} onPick={(s) => { setPerson(s.key); setSection('leads') }} />
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile quick add */}
      {isSeller && !isBoss && section !== 'leads' && (
        <button onClick={() => setAddOpen(true)} className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3.5 text-[14px] font-semibold text-cream shadow-xl md:hidden">
          <Plus size={16} /> Add lead
        </button>
      )}

      <FormModal
        open={!!detail}
        title={detail?.clientName || 'Lead'}
        subtitle={isBoss ? `${detail?.bdeName || 'BDE'} added this lead` : (detail?.adminRemark ? `Admin remark: ${detail.adminRemark}` : 'Update this lead')}
        fields={isBoss ? adminFields(staffNames) : EDIT_FIELDS}
        initial={detail || {}}
        saveLabel="Save lead"
        onSave={handleSave}
        onDelete={isBoss ? handleDelete : undefined}
        onClose={() => setDetail(null)}
      />
      <FormModal
        open={addOpen}
        title="Add lead"
        subtitle="Who you spoke with and what they need"
        fields={FIELDS}
        initial={{ status: 'Interested', source: 'Cold Call', talkedOn: t }}
        saveLabel="Add lead"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />
      <FormModal
        open={meetOpen}
        title="Schedule meeting"
        subtitle={leadOptions.length ? 'Pick the lead and the time' : 'Add a lead first — meetings are booked on a lead'}
        fields={MEET_FIELDS}
        initial={{}}
        saveLabel="Schedule meeting"
        onSave={handleMeet}
        onClose={() => setMeetOpen(false)}
      />
    </div>
  )
}
