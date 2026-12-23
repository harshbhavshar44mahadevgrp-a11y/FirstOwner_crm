import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  User, Phone, Mail, Building2, MapPin, StickyNote, CalendarClock, Link2, MessageSquare, History,
  CalendarDays, ArrowRight, ArrowUpRight, Plus, Search, Download, LogOut, LayoutGrid, PlayCircle, StopCircle,
  ClipboardList, BellRing, ChevronDown, ChevronLeft, ChevronRight, IndianRupee, Target, GripVertical,
  FileText, RefreshCw,
} from 'lucide-react'
import FormModal from '../components/ui/FormModal'
import Select from '../components/ui/Select'
import { LogoMark } from '../components/Logo'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useAuth } from '../context/Auth'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'
import { useWorkSession, sessionStatus, localDay, officeMinutes } from '../context/WorkSession'
import { isSalesRole } from '../data/roles'
import { LeadImportPanel, useImportQueue, readLeadFile } from '../components/sales/LeadImport'
import { ShiftHero, NextUp, FloorBoard, Confetti, useCrossing, StatusDot, hhmm, hm12 } from '../components/sales/SalesFloor'
import MetaLeadsList from '../components/sales/MetaLeads'
import DeletedLeads from '../components/sales/DeletedLeads'
import QuotationModal from '../components/leads/QuotationModal'
import { quotationRow, quoteForLead } from '../data/quotation'
import { fetchNewMetaLeads } from '../lib/metaLeads'

/*
 * Sales Portal — its own full-screen app for BDE / BDM / sales staff.
 * Sections: Today · Leads · Meetings · Follow-ups · Team (admins only).
 * Data: `bde_leads` (one row per lead) + `work_sessions` (shift tracking).
 * Styled on the First Owner Media website: pill nav, ink CTAs, pastel canvas per section.
 */

const STATUS = ['Connection Sent', 'Message Sent', 'Active Conversation', 'No Response', 'Interested', 'Follow-up', 'Meeting Fixed', 'Converted', 'Not Interested']
const INDUSTRIES = ['Real Estate', 'Construction', 'Education', 'Healthcare', 'Hospitality', 'Travel & Tourism', 'Retail', 'E-commerce', 'Manufacturing', 'IT / Software', 'Finance & Insurance', 'Automobile', 'Food & Restaurant', 'Logistics', 'Media & Marketing', 'Other']
const SOURCES = ['Cold Call', 'WhatsApp', 'Reference', 'LinkedIn', 'Instagram', 'Website', 'Walk-in', 'Meta Ads', 'Other']
const DONE = ['Converted', 'Not Interested']
const TASK_DONE = ['Submitted', 'Approved']
const WRAP_FIELDS = [
  { key: 'did', label: 'What I did today', type: 'textarea', full: true, rows: 5, icon: ClipboardList, placeholder: 'Calls, meetings, proposals, who is close to closing…', dictate: true },
  { key: 'plan', label: "Tomorrow's plan", type: 'textarea', full: true, icon: CalendarDays, dictate: true },
  { key: 'blockers', label: 'Blockers / help needed (optional)', type: 'textarea', full: true, icon: StickyNote, dictate: true },
]

/* The board groups the 9 statuses into 5 lanes, in the order a deal moves.
 * Dropping a card on a lane sets the lane's `drop` status (stored in the DB). */
const LANES = [
  { id: 'new', label: 'New contact', statuses: ['Connection Sent', 'Message Sent'], drop: 'Connection Sent', dot: 'bg-brand-400' },
  { id: 'talk', label: 'Talking', statuses: ['Active Conversation', 'Interested', 'Follow-up'], drop: 'Active Conversation', dot: 'bg-accent-500' },
  { id: 'meet', label: 'Meeting', statuses: ['Meeting Fixed'], drop: 'Meeting Fixed', dot: 'bg-logo-teal' },
  { id: 'won', label: 'Client Converted', statuses: ['Converted'], drop: 'Converted', dot: 'bg-emerald-500' },
  { id: 'lost', label: 'Rejected Clients', statuses: ['No Response', 'Not Interested'], drop: 'Not Interested', dot: 'bg-slate-400' },
]
const laneOf = (s) => LANES.find((l) => l.statuses.includes(s || 'Interested')) || LANES[1]
/* Target counts a lead from the moment it first becomes Converted.
 *   - already Converted (incl. old rows without a date): nothing changes
 *   - converted now: convertedAt = the FIRST conversion date, so moving a lead
 *     out and back in never counts it again in a later month
 *   - moved out of Converted: no longer counts */
const conversionPatch = (prev, status) => {
  if (status === 'Converted') {
    if (prev?.status === 'Converted') return {}
    const first = prev?.firstConvertedAt || new Date().toISOString()
    return { convertedAt: first, firstConvertedAt: first }
  }
  return { convertedAt: '' }
}
const money = (n) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`
// Only a recorded conversion counts; old Converted leads without convertedAt are not guessed.
const monthOf = (r) => (r.convertedAt ? localDay(new Date(r.convertedAt)).slice(0, 7) : '')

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
  { key: 'dealValue', label: 'Estimated project value (₹)', type: 'number', icon: IndianRupee, placeholder: 'e.g. 50000 (counts toward your target once the client converts)' },
  { key: 'status', label: 'Status', type: 'select', options: STATUS },
  { key: 'talkedOn', label: 'Contacted on', type: 'date', icon: CalendarClock },
  { key: 'nextFollowUp', label: 'Next follow-up', type: 'date', icon: CalendarClock },
  { key: 'meetingAt', label: 'Meeting date & time', type: 'datetime-local', icon: CalendarDays },
  { key: 'notes', label: 'Response / Conversation summary', type: 'textarea', full: true, icon: StickyNote, dictate: true },
]
const LOG_FIELDS = [
  { key: 'newUpdate', label: "New update — today's conversation with the client", type: 'textarea', full: true, icon: MessageSquare, dictate: true,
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
  ['requirement', 'Requirement'], ['dealValue', 'Project value (₹)'], ['status', 'Status'], ['convertedAt', 'Converted on'], ['talkedOn', 'Talked On'], ['nextFollowUp', 'Next Follow-up'],
  ['meetingAt', 'Meeting'], ['notes', 'Response'], ['talkLog', 'Conversation history'],
].map(([key, label]) => ({ key, label }))

// The import template = the export columns a BDE can fill in.
const TEMPLATE_COLS = EXPORT_COLS.filter((c) => !['bdeName', 'convertedAt', 'talkLog'].includes(c.key))

const today = () => localDay()
const addDays = (n) => localDay(new Date(Date.now() + n * 86400000))
const digits = (m) => String(m || '').replace(/\D/g, '').slice(-10)
// Office-day of a lead's last touch (timestamps are UTC; the office is IST).
const entryDay = (r) => {
  const v = String(r.lastUpdateAt || r.talkedOn || r.createdAt || '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const t = Date.parse(v)
  return Number.isFinite(t) ? localDay(new Date(t)) : v.slice(0, 10)
}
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
  // Facebook / Instagram form leads waiting for the super admin to assign them
  { id: 'meta', label: 'Meta Leads', tint: '#dbe6ff', superOnly: true },
  { id: 'meetings', label: 'Meetings', tint: '#cfe9e4' },
  { id: 'followups', label: 'Follow-ups', tint: '#fbe2ae' },
  { id: 'team', label: 'Team', tint: '#f7c6d2', boss: true },
  { id: 'targets', label: 'Targets', tint: '#fde4c8', boss: true },
  { id: 'wrapups', label: 'Wrap-ups', tint: '#e4f1d4' },
  { id: 'history', label: 'History', tint: '#dfe7ff' },
  // Recycle Bin for Sales Portal leads (last 30 days)
  { id: 'deleted', label: 'Deleted', tint: '#ece8e1', superOnly: true },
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
function Banner({ tone = 'sand', text, action, onClick }) {
  const c = tone === 'rose' ? 'bg-rose-50 text-rose-800 ring-rose-200' : 'bg-[#fbe2ae] text-[#5c3b00] ring-[#f0c870]'
  return (
    <div role="status" className={`flex flex-wrap items-center gap-3 rounded-[20px] px-5 py-3.5 ring-1 ${c}`}>
      <BellRing size={18} className="shrink-0" />
      <p className="min-w-0 flex-1 text-[14px] font-semibold">{text}</p>
      {action && <button onClick={onClick} className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-cream hover:bg-[#2b1c23]">{action}</button>}
    </div>
  )
}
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

/* ── Leads board: drag a card to another lane to change its stage ─────── */
// Plain div (not motion.div): motion's own onDragStart would clash with HTML5 drag.
function LeadCard({ r, showBde, onOpen, dragging, onDragStart, onDragEnd }) {
  return (
    <div
      draggable
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(r.id)); e.dataTransfer.effectAllowed = 'move'; onDragStart(r.id) }}
      onDragEnd={onDragEnd}
      role="button" tabIndex={0} onClick={() => onOpen(r)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r)}
      className={`group cursor-grab rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-ink/5 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300 active:cursor-grabbing ${dragging ? 'opacity-40' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[14.5px] font-semibold text-ink">{r.clientName || '—'}</p>
        <span className="flex shrink-0 items-center gap-1">
          {r.adminSeen === false && showBde && <span className="h-2 w-2 rounded-full bg-accent-500" title="New update" />}
          <GripVertical size={15} className="text-ink-400 opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
        </span>
      </div>
      <p className="truncate text-[12.5px] text-ink-500">{[r.company, r.industry].filter(Boolean).join(' · ') || ' '}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-ink-500">{r.status || 'Interested'}</span>
        {Number(r.dealValue) > 0 && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{money(r.dealValue)}</span>}
        {r.meetingAt && !DONE.includes(r.status) && <span className="rounded-full bg-[#cfe9e4] px-2 py-0.5 text-[11px] font-semibold text-logo-teal">Meet {shortDate(meetingDay(r))} {String(r.meetingAt).slice(11, 16)}</span>}
        {r.nextFollowUp && !DONE.includes(r.status) && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${r.nextFollowUp < today() ? 'bg-rose-100 text-rose-700' : 'bg-sand text-[#8a5a00]'}`}>Follow-up {shortDate(r.nextFollowUp)}</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        {showBde ? <span className="truncate text-[11.5px] font-semibold text-ink-400">{r.bdeName}</span> : <QuickContact r={r} />}
      </div>
    </div>
  )
}

function LeadsBoard({ rows, showBde, onOpen, onMove }) {
  const [dragId, setDragId] = useState('')
  const [over, setOver] = useState('')
  const drop = (e, lane) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain') || dragId
    const r = rows.find((x) => String(x.id) === String(id))
    setOver(''); setDragId('')
    if (r && laneOf(r.status).id !== lane.id) onMove(r, lane.drop)
  }
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
      {LANES.map((l) => {
        const list = rows.filter((r) => laneOf(r.status).id === l.id)
        const sum = list.reduce((s, r) => s + (Number(r.dealValue) || 0), 0)
        const hot = over === l.id
        return (
          <section key={l.id}
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== l.id) setOver(l.id) }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver('') }}
            onDrop={(e) => drop(e, l)}
            className={`w-[280px] shrink-0 snap-start rounded-[24px] p-3 ring-1 backdrop-blur-sm transition lg:w-auto lg:flex-1 lg:basis-0 ${hot ? 'bg-white/80 ring-2 ring-ink/30' : 'bg-white/45 ring-white/60'}`}>
            <header className="mb-3 px-1">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink">
                  <span className={`h-2 w-2 rounded-full ${l.dot}`} /> {l.label}
                </p>
                <span className="rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold text-ink-500">{list.length}</span>
              </div>
              {sum > 0 && <p className="mt-1 pl-4 text-[12px] font-semibold text-ink-400">{money(sum)}</p>}
            </header>
            <div className="min-h-[90px] space-y-2.5">
              {list.length === 0 && <p className={`rounded-2xl border border-dashed px-3 py-6 text-center text-[12.5px] ${hot ? 'border-ink/30 text-ink-500' : 'border-ink/10 text-ink-400'}`}>{dragId ? 'Drop here' : 'Nothing here'}</p>}
              {list.map((r) => (
                <LeadCard key={r.id} r={r} showBde={showBde} onOpen={onOpen}
                  dragging={String(dragId) === String(r.id)} onDragStart={setDragId} onDragEnd={() => { setDragId(''); setOver('') }} />
              ))}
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
            {['Salesperson', 'Now', 'Leads (7 days)', 'All leads', 'Upcoming meetings', 'Converted', 'Overdue follow-ups', ''].map((h) => <th key={h} className="px-5 py-3.5 font-semibold">{h}</th>)}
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

/* ── Wrap-ups: every end-of-day report, grouped by day ─────────────────── */
const WRAP_COLS = [
  ['date', 'Date'], ['name', 'Salesperson'], ['in', 'Check-in'], ['out', 'Check-out'], ['did', 'What I did'], ['plan', "Tomorrow's plan"],
  ['blockers', 'Blockers'], ['leadsAdded', 'Leads added'], ['leadsUpdated', 'Leads updated'], ['meetings', 'Meetings'], ['won', 'Converted'], ['tasks', 'Tasks done'],
].map(([key, label]) => ({ key, label }))
const dayLabel = (d, t) => {
  const long = new Date(`${d}T00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
  return d === t ? `Today · ${long}` : d === addDays(-1) ? `Yesterday · ${long}` : long
}
const timeSpan = (s) => `${s.inTime ? hm12(s.inTime) : hhmm(s.startAt)} → ${s.endAt ? hhmm(s.endAt) : 'on shift'}${s.endedBy === 'auto-18:00' ? ' (auto)' : ''}`

function WrapCard({ s, showName }) {
  const w = s.wrap
  return (
    <article className="flex flex-col rounded-[22px] bg-white p-5 shadow-sm ring-1 ring-ink/5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[16px] font-semibold text-ink">{showName ? s.name : 'My wrap-up'}</p>
        <p className="text-[12.5px] text-ink-400">{timeSpan(s)}{s.late && <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10.5px] font-bold text-rose-700">LATE</span>}</p>
      </div>
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-400">Did today</p>
      <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed text-ink">{w.did}</p>
      {w.plan && (<>
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-400">Tomorrow</p>
        <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed text-ink-500">{w.plan}</p>
      </>)}
      {w.blockers && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[13.5px] text-rose-700"><b>Blocker:</b> {w.blockers}</p>}
      <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {[[w.leadsAdded, 'leads added'], [w.leadsUpdated, 'updated'], [w.meetings, 'meetings'], [w.won, 'converted'], [`${w.tasksDone}/${w.tasksTotal}`, 'tasks']].map(([n, l]) => (
          <span key={l} className="rounded-full bg-cream px-2.5 py-1 text-[12px] text-ink-500"><b className="font-semibold text-ink">{n ?? 0}</b> {l}</span>
        ))}
      </div>
    </article>
  )
}

function WrapUpsView({ sessions, isBoss, me, t }) {
  // One day at a time: today by default, older days only when a date is picked.
  const [day, setDay] = useState(t)
  const [who, setWho] = useState('')
  const [onlyBlockers, setOnlyBlockers] = useState(false)
  const shift = (n) => {
    const d = new Date(`${day}T12:00:00`); d.setDate(d.getDate() + n)
    const next = localDay(d)
    if (next <= t) setDay(next)
  }
  const names = useMemo(() => [...new Map(sessions.filter((s) => s.wrap).map((s) => [String(s.userId), s.name])).entries()], [sessions])

  const ofDay = sessions.filter((s) => s.date === day && (isBoss ? (!who || String(s.userId) === who) : String(s.userId) === String(me)))
  const sent = ofDay.filter((s) => s.wrap && (!onlyBlockers || s.wrap.blockers)).sort((a, b) => String(a.name).localeCompare(String(b.name)))
  const missing = [...new Set(ofDay.filter((s) => s.endAt && !s.wrap).map((s) => s.name))]
  const onShift = [...new Set(ofDay.filter((s) => !s.endAt).map((s) => s.name))]

  const exportRows = sent.map((s) => ({
    date: s.date, name: s.name, in: s.inTime ? hm12(s.inTime) : hhmm(s.startAt), out: s.endAt ? hhmm(s.endAt) : '',
    did: s.wrap.did, plan: s.wrap.plan, blockers: s.wrap.blockers, leadsAdded: s.wrap.leadsAdded, leadsUpdated: s.wrap.leadsUpdated,
    meetings: s.wrap.meetings, won: s.wrap.won, tasks: `${s.wrap.tasksDone}/${s.wrap.tasksTotal}`,
  }))
  const navBtn = 'grid h-11 w-11 place-items-center rounded-full bg-white text-ink shadow-sm ring-1 ring-ink/5 hover:bg-cream disabled:opacity-35'

  return (
    <>
      <Headline a="Wrap-ups." b={day === t ? 'Today.' : shortDate(day)} sub={isBoss
        ? 'The report each salesperson writes when they end the shift. Pick a date to read an older day.'
        : 'Your end-of-day reports. Pick a date to read an older day.'}>
        {sent.length > 0 && <PillBtn icon={Download} onClick={() => exportCSV(`wrap-ups-${day}`, exportRows, WRAP_COLS)}>Export</PillBtn>}
      </Headline>

      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => shift(-1)} className={navBtn} aria-label="Previous day"><ChevronLeft size={18} /></button>
        <label className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 shadow-sm ring-1 ring-ink/5 focus-within:ring-4 focus-within:ring-brand-300">
          <input type="date" value={day} max={t} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Wrap-up date"
            className="bg-transparent text-[14px] font-semibold text-ink outline-none" />
        </label>
        <button onClick={() => shift(1)} disabled={day >= t} className={navBtn} aria-label="Next day"><ChevronRight size={18} /></button>
        {day !== t && <button onClick={() => setDay(t)} className="rounded-full bg-ink px-4 py-2.5 text-[13.5px] font-semibold text-cream hover:bg-[#2b1c23]">Back to today</button>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {isBoss && (
            <div className="w-[200px]">
              <Select value={who} onChange={(e) => setWho(e.target.value)} ariaLabel="Salesperson" className="rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/5">
                <option value="">All salespeople</option>
                {names.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </Select>
            </div>
          )}
          <button onClick={() => setOnlyBlockers((v) => !v)} aria-pressed={onlyBlockers}
            className={`rounded-full px-4 py-2.5 text-[13.5px] font-semibold shadow-sm ring-1 transition ${onlyBlockers ? 'bg-rose-600 text-white ring-rose-600' : 'bg-white text-ink ring-ink/5 hover:bg-cream'}`}>
            Only with blockers
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white/70 px-4 py-3 backdrop-blur">
        <h2 className="text-[17px] font-semibold text-ink">{dayLabel(day, t)}</h2>
        <p className="mt-0.5 text-[13px] text-ink-500">
          {sent.length} {sent.length === 1 ? 'wrap-up' : 'wrap-ups'} sent
          {sent.some((s) => s.wrap.blockers) && <span className="font-semibold text-rose-600"> · {sent.filter((s) => s.wrap.blockers).length} with blockers</span>}
          {missing.length > 0 && <span className="font-semibold text-rose-600"> · no wrap-up from {missing.join(', ')}</span>}
          {onShift.length > 0 && <span> · still on shift: {onShift.join(', ')}</span>}
        </p>
      </div>

      {sent.length === 0 ? (
        <p className="rounded-[22px] border border-dashed border-ink/10 bg-white/40 px-5 py-10 text-center text-[14px] text-ink-400">
          {day === t ? 'No wrap-ups yet today. They appear here when someone ends their shift.' : 'No wrap-ups on this day.'}
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sent.map((s) => <WrapCard key={s.id} s={s} showName={isBoss} />)}
        </div>
      )}
    </>
  )
}

/* Boss board: today's sessions + sales staff who haven't started. */
function buildPeople(sessions, staff, rows, t, now) {
  const todays = [...new Map(sessions.filter((s) => s.date === t).map((s) => [String(s.userId), s])).values()]
  const started = new Set(todays.map((s) => String(s.name || '').trim().toLowerCase()))
  const startedIds = new Set(todays.map((s) => String(s.userId)))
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
    ...[...new Set((staff || [])
      .filter((s) => isSalesRole(s.role) && s.status !== 'Inactive' && !s.exEmployee && !started.has(String(s.name || '').trim().toLowerCase()) && !startedIds.has(String(s.id)))
      .map((s) => String(s.name || '').trim()))]
      .map((name) => ({ name, missing: true, status: 'Not started' })),
  ]
}

/* ── History (shift = attendance + wrap-up, per person per day) ───────── */
const dayOf = (iso) => (iso && Number.isFinite(Date.parse(iso)) ? localDay(new Date(iso)) : '')
const pauseMinOf = (s, now) => { const end = s.endAt ? Date.parse(s.endAt) : now; return (s.pauses || []).reduce((m, p) => m + Math.max(0, (Math.min(Date.parse(p.to || p.until), end) - Date.parse(p.from)) / 60000), 0) }
// The 1-hour pause is a paid break: it is shown, but not taken off the hours.
const hoursOf = (s, now) => (s.startAt ? Math.max(0, ((s.endAt ? Date.parse(s.endAt) : now) - Date.parse(s.startAt)) / 3600000) : 0)
const HISTORY_COLS = [
  ['date', 'Date'], ['name', 'Salesperson'], ['in', 'Check-in'], ['out', 'Check-out'], ['hours', 'Hours'], ['pauseTxt', 'Pause'], ['lateTxt', 'Late'],
  ['leadsAdded', 'Leads added'], ['meetings', 'Meetings'], ['won', 'Converted'], ['did', 'What I did'], ['plan', "Tomorrow's plan"], ['blockers', 'Blockers'],
].map(([key, label]) => ({ key, label }))

function HistoryView({ sessions, rows, isBoss, me, now }) {
  const [days, setDays] = useState('7')
  const [who, setWho] = useState('')
  const [open, setOpen] = useState('')
  const from = addDays(-(Number(days) - 1))
  const names = useMemo(() => [...new Map(sessions.map((s) => [String(s.userId), s.name])).entries()], [sessions])

  const list = useMemo(() => sessions
    .filter((s) => s.date >= from && (isBoss ? (!who || String(s.userId) === who) : String(s.userId) === String(me)))
    .sort((a, b) => (a.date === b.date ? String(a.name).localeCompare(String(b.name)) : a.date < b.date ? 1 : -1))
    .map((s) => {
      const mine = rows.filter((r) => String(r.bdeId) === String(s.userId))
      const w = s.wrap || {}
      return {
        ...s,
        in: s.inTime ? hm12(s.inTime) : hhmm(s.startAt),
        out: s.endAt ? `${hhmm(s.endAt)}${s.endedBy === 'auto-18:00' ? ' (auto)' : ''}` : 'open',
        hours: Math.round(hoursOf(s, now) * 10) / 10,
        lateTxt: s.late ? 'Yes' : '',
        pauseTxt: (s.pauses || []).map((p) => `${hhmm(p.from)}–${p.to ? hhmm(p.to) : 'now'} (${Math.round(pauseMinOf({ pauses: [p] }, now))}m)`).join(', '),
        leadsAdded: w.leadsAdded ?? mine.filter((r) => dayOf(r.createdAt) === s.date).length,
        meetings: w.meetings ?? mine.filter((r) => meetingDay(r) === s.date).length,
        won: w.won ?? 0,
        did: w.did || '', plan: w.plan || '', blockers: w.blockers || '',
      }
    }), [sessions, rows, from, who, isBoss, me, now])

  const totals = useMemo(() => {
    const m = new Map()
    list.forEach((r) => {
      const k = String(r.userId)
      const t = m.get(k) || { name: r.name, days: 0, hours: 0, late: 0, leads: 0, meetings: 0, won: 0, noWrap: 0 }
      t.days += 1; t.hours += r.hours; t.late += r.late ? 1 : 0; t.leads += r.leadsAdded; t.meetings += r.meetings; t.won += r.won
      t.noWrap += r.endAt && !r.wrap ? 1 : 0
      m.set(k, t)
    })
    return [...m.values()].sort((a, b) => b.hours - a.hours)
  }, [list])

  return (
    <>
      <Headline a="Shift" b="history." sub="Every shift is the attendance record: check-in, check-out, hours, and the wrap-up written at the end of the day.">
        <PillBtn icon={Download} onClick={() => exportCSV(`shift-history-${days}d`, list, HISTORY_COLS)}>Export</PillBtn>
      </Headline>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-[170px]">
          <Select value={days} onChange={(e) => setDays(e.target.value)} ariaLabel="Period" className="rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/5">
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </Select>
        </div>
        {isBoss && (
          <div className="w-[200px]">
            <Select value={who} onChange={(e) => setWho(e.target.value)} ariaLabel="Salesperson" className="rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/5">
              <option value="">All salespeople</option>
              {names.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
            </Select>
          </div>
        )}
      </div>

      {totals.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {totals.map((t) => (
            <div key={t.name} className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-ink/5">
              <p className="text-[16px] font-semibold text-ink">{t.name}</p>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[['Days', t.days], ['Hours', Math.round(t.hours)], ['Late', t.late], ['Leads', t.leads], ['Meetings', t.meetings], ['Converted', t.won], ['No wrap-up', t.noWrap]].map(([l, n]) => (
                  <div key={l} className="rounded-2xl bg-cream/70 px-1 py-2">
                    <p className={`text-[20px] font-medium leading-none tabular-nums ${(l === 'Late' || l === 'No wrap-up') && n ? 'text-rose-600' : 'text-ink'}`}>{n}</p>
                    <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-wide text-ink-400">{l}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded-[24px] bg-white shadow-sm ring-1 ring-ink/5">
        {list.length === 0 ? <p className="px-5 py-8 text-[14px] text-ink-400">No shifts in this period.</p> : (
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-400">
                {['Date', isBoss && 'Salesperson', 'In', 'Out', 'Hours', 'Leads', 'Meetings', 'Converted', 'Wrap-up'].filter(Boolean).map((h) => <th key={h} className="px-4 py-3.5 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <FragmentRow key={r.id} r={r} isBoss={isBoss} open={open === r.id} onToggle={() => setOpen(open === r.id ? '' : r.id)} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

function FragmentRow({ r, isBoss, open, onToggle }) {
  return (
    <>
      <tr onClick={onToggle} className="cursor-pointer border-t border-ink/5 text-[14px] text-ink hover:bg-cream/60">
        <td className="px-4 py-3 tabular-nums">{shortDate(r.date)}</td>
        {isBoss && <td className="px-4 py-3 font-semibold">{r.name}</td>}
        <td className="px-4 py-3 tabular-nums">{r.in}{r.late && <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10.5px] font-bold text-rose-700">LATE</span>}</td>
        <td className="px-4 py-3 tabular-nums">{r.out}</td>
        <td className="px-4 py-3 tabular-nums">{r.hours}{r.pauseTxt && <span className="block text-[11px] font-semibold text-sky-700" title="Paid break (included in hours)">break {r.pauseTxt}</span>}</td>
        <td className="px-4 py-3 tabular-nums">{r.leadsAdded}</td>
        <td className="px-4 py-3 tabular-nums">{r.meetings}</td>
        <td className="px-4 py-3 tabular-nums text-emerald-700">{r.won}</td>
        <td className="px-4 py-3">
          {r.wrap ? <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-600">Read <ChevronDown size={14} className={open ? 'rotate-180' : ''} /></span>
            : r.endAt ? <span className="text-[12.5px] font-semibold text-rose-600">Missing</span> : <span className="text-[12.5px] text-ink-400">On shift</span>}
        </td>
      </tr>
      {open && r.wrap && (
        <tr className="bg-cream/40">
          <td colSpan={isBoss ? 9 : 8} className="px-5 py-4 text-[13.5px] leading-relaxed text-ink">
            <p><b>Did:</b> {r.did}</p>
            {r.plan && <p className="mt-1"><b>Tomorrow:</b> {r.plan}</p>}
            {r.blockers && <p className="mt-1 text-rose-700"><b>Blockers:</b> {r.blockers}</p>}
            <p className="mt-2 text-[12px] text-ink-400">Leads updated {r.wrap.leadsUpdated ?? 0} · tasks {r.wrap.tasksDone ?? 0}/{r.wrap.tasksTotal ?? 0} done</p>
          </td>
        </tr>
      )}
    </>
  )
}

/* ── Monthly targets (₹ of converted projects) ───────────────────────── */
const monthName = (m) => new Date(`${m}-01T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
const daysLeftIn = (m, t) => {
  const end = new Date(`${m}-01T12:00:00`); end.setMonth(end.getMonth() + 1); end.setDate(0)
  return t.slice(0, 7) === m ? Math.max(0, end.getDate() - Number(t.slice(8, 10))) : 0
}
/* Sum of converted project values for one person in one month. */
const achievedOf = (leads, uid, m) => {
  const won = leads.filter((r) => String(r.bdeId) === String(uid) && r.status === 'Converted' && monthOf(r) === m)
  return { value: won.reduce((s, r) => s + (Number(r.dealValue) || 0), 0), count: won.length }
}
const targetOf = (rows, uid, m) => rows.find((x) => x.kind === 'sales-month' && String(x.userId) === String(uid) && x.month === m)

function TargetBar({ value, target }) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-accent-500'}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
    </div>
  )
}

/* Salesperson, Today tab: this month's target and how far along it is. */
function TargetCard({ target, achieved, month, t }) {
  const goal = Number(target?.amount) || 0
  const pct = goal ? Math.round((achieved.value / goal) * 100) : 0
  return (
    <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-ink/5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-400"><Target size={15} /> Target · {monthName(month)}</p>
        {goal > 0 && <p className="text-[13px] font-semibold text-ink-500">{daysLeftIn(month, t)} days left</p>}
      </div>
      {goal > 0 ? (
        <>
          <p className="mt-3 text-[clamp(28px,4vw,40px)] font-medium leading-none tabular-nums tracking-tight text-ink">
            {money(achieved.value)} <span className="text-ink-400">/ {money(goal)}</span>
          </p>
          <div className="mt-4"><TargetBar value={achieved.value} target={goal} /></div>
          <p className="mt-3 text-[13.5px] text-ink-500">
            <b className={pct >= 100 ? 'text-emerald-700' : 'text-ink'}>{pct}%</b> · {achieved.count} {achieved.count === 1 ? 'client' : 'clients'} converted
            {achieved.value < goal ? <> · <b className="text-ink">{money(goal - achieved.value)}</b> to go</> : <> · <b className="text-emerald-700">target reached</b></>}
          </p>
          <p className="mt-1 text-[12px] text-ink-400">Only leads moved to Client Converted count, using their estimated project value.</p>
        </>
      ) : (
        <p className="mt-3 text-[14px] text-ink-500">No target set for this month yet. Your super admin sets it. Converted so far: <b className="text-ink">{money(achieved.value)}</b> ({achieved.count}).</p>
      )}
    </section>
  )
}

/* Admins: every salesperson's target for a month. Only the super admin can edit. */
function TargetsView({ people, leads, targets, canEdit, t, onSave }) {
  const [month, setMonth] = useState(t.slice(0, 7))
  const [draft, setDraft] = useState({})
  const [saving, setSaving] = useState('')
  const list = people.map((u) => {
    const tg = targetOf(targets, u.id, month)
    return { u, tg, goal: Number(tg?.amount) || 0, ...achievedOf(leads, u.id, month) }
  })
  const totalGoal = list.reduce((s, x) => s + x.goal, 0)
  const totalDone = list.reduce((s, x) => s + x.value, 0)
  const save = async (x) => {
    const v = Number(draft[x.u.id])
    if (!Number.isFinite(v) || v < 0) return
    setSaving(x.u.id)
    try { await onSave(x.u, month, v, x.tg); setDraft((d) => { const n = { ...d }; delete n[x.u.id]; return n }) } finally { setSaving('') }
  }
  return (
    <>
      <Headline a="Targets." b={monthName(month)} sub={canEdit
        ? 'Set each salesperson’s target for the month in ₹. It fills up only when a lead is moved to Client Converted, using the lead’s estimated project value.'
        : 'Each salesperson’s target for the month. Only the super admin can change targets.'}>
        <label className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 shadow-sm ring-1 ring-ink/5">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Target month" className="bg-transparent text-[14px] font-semibold text-ink outline-none" />
        </label>
      </Headline>

      <section className="rounded-[24px] bg-white p-5 shadow-sm ring-1 ring-ink/5 sm:p-6">
        <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-400">Whole team</p>
        <p className="mt-2 text-[34px] font-medium leading-none tabular-nums tracking-tight text-ink">{money(totalDone)} <span className="text-ink-400">/ {money(totalGoal)}</span></p>
        <div className="mt-4"><TargetBar value={totalDone} target={totalGoal} /></div>
      </section>

      <div className="overflow-x-auto rounded-[24px] bg-white shadow-sm ring-1 ring-ink/5">
        {list.length === 0 ? <p className="px-5 py-8 text-[14px] text-ink-400">No sales users yet. In User Management, give an employee the BDE, Sales Executive or Telecaller role.</p> : (
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-400">
                {['Salesperson', 'Target (₹)', 'Converted', 'Clients', 'Progress'].map((h) => <th key={h} className="px-5 py-3.5 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.map((x) => {
                const editing = draft[x.u.id] !== undefined
                const pct = x.goal ? Math.round((x.value / x.goal) * 100) : 0
                return (
                  <tr key={x.u.id} className="border-t border-ink/5 text-[14px] text-ink">
                    <td className="px-5 py-3.5 font-semibold">{x.u.name}</td>
                    <td className="px-5 py-3.5">
                      {canEdit ? (
                        <span className="flex items-center gap-2">
                          <input type="number" min="0" step="1000" inputMode="numeric" aria-label={`Target for ${x.u.name}`}
                            value={editing ? draft[x.u.id] : (x.goal || '')} placeholder="Set target"
                            onChange={(e) => setDraft((d) => ({ ...d, [x.u.id]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && save(x)}
                            className="w-[140px] rounded-full bg-cream px-3.5 py-2 tabular-nums outline-none ring-1 ring-ink/10 focus:ring-4 focus:ring-brand-300" />
                          {editing && (
                            <button onClick={() => save(x)} disabled={saving === x.u.id} className="rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-semibold text-cream disabled:opacity-60">
                              {saving === x.u.id ? 'Saving…' : 'Save'}
                            </button>
                          )}
                        </span>
                      ) : <span className="tabular-nums">{x.goal ? money(x.goal) : '—'}</span>}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-emerald-700">{money(x.value)}</td>
                    <td className="px-5 py-3.5 tabular-nums">{x.count}</td>
                    <td className="px-5 py-3.5">
                      {x.goal ? (
                        <span className="flex items-center gap-3"><span className="w-[160px]"><TargetBar value={x.value} target={x.goal} /></span><span className="tabular-nums text-[13px] text-ink-500">{pct}%</span></span>
                      ) : <span className="text-[13px] text-ink-400">No target</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}

/* ══════════════════════════════════════════════════════════════════════ */
export default function SalesPortal({ onExit, onNavigate }) {
  const { toast, confirm } = useCrmUI()
  const { currentUser, subRole, logout, users, teamOf } = useAuth()
  const work = useWorkSession() || {}
  const { rows: staff } = useCrmCollection('staff')
  const { rows: allRows, setRows: setLeadRows, loading, add, update, remove, reload: reloadLeads } = useCrmCollection('bde_leads')
  // Meta leads not yet assigned (metaPool) are nobody's: kept off every board and count.
  const rows = useMemo(() => allRows.filter((r) => !r.metaPool), [allRows])
  const pool = useMemo(() => allRows.filter((r) => r.metaPool)
    .sort((a, b) => String(b.metaAt || b.createdAt).localeCompare(String(a.metaAt || a.createdAt))), [allRows])
  const { rows: quoteRows, add: addQuote, update: updateQuote } = useCrmCollection('quotations')
  const [quoteFor, setQuoteFor] = useState(null) // lead the quotation form is open for
  const { rows: targetRows, add: addTarget, update: updateTarget } = useCrmCollection('targets')
  const { rows: taskRows, loading: tasksLoading } = useCrmCollection('daily_tasks')
  const now = useNow()
  const t = today()

  const role = String(currentUser?.role || '').toLowerCase()
  const isBoss = role === 'admin' || role === 'super-admin'
  const isSeller = isSalesRole(subRole)
  const who = currentUser?.name || currentUser?.username || (isBoss ? 'Admin' : 'BDE')

  // A "wrap-up sent" notification opens straight on Wrap-ups (Topbar sets this).
  const [section, setSection] = useState(() => {
    const go = sessionStorage.getItem('fo-portal-section')
    return SECTIONS.some((x) => x.id === go) ? go : 'today'
  })
  useEffect(() => { sessionStorage.removeItem('fo-portal-section') }, [])
  const [addOpen, setAddOpen] = useState(false)
  const [draft, setDraft] = useState(null) // an imported row being added
  const importQ = useImportQueue(currentUser?.id)
  const [meetOpen, setMeetOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [search, setSearch] = useState('')
  const [industry, setIndustry] = useState('')
  const [person, setPerson] = useState('') // boss: filter by salesperson key
  const [busy, setBusy] = useState(false)
  const [converted, setConverted] = useState(0)
  const [wrapFor, setWrapFor] = useState(null) // { mode: 'end' } | { mode: 'wrap', id, date }

  const mine = useMemo(() => rows.filter((r) => String(r.bdeId) === String(currentUser?.id)), [rows, currentUser])
  // Boss with a salesperson picked: every section (Today, Leads, Meetings,
  // Follow-ups) shows only that person's leads.
  const scope = useMemo(() => (isBoss ? (person ? rows.filter((r) => String(r.bdeId || r.bdeName) === person) : rows) : mine), [isBoss, person, rows, mine])
  // Today's tasks the admin assigned (plus older ones still open) replace the fixed daily target.
  const myTasks = useMemo(() => taskRows.filter((x) => String(x.assignedToId) === String(currentUser?.id)
    && (x.date === t || (x.date < t && !TASK_DONE.includes(x.status)))), [taskRows, currentUser, t])
  const allTasksDone = myTasks.length > 0 && myTasks.every((x) => TASK_DONE.includes(x.status))
  const targetHit = useCrossing(allTasksDone ? 1 : 0, 1, !tasksLoading)
  // Monthly ₹ target: set by the super admin, filled only by Converted leads.
  const month = t.slice(0, 7)
  const isSuper = role === 'super-admin'
  const myTarget = targetOf(targetRows, currentUser?.id, month)
  const myAchieved = useMemo(() => achievedOf(rows, currentUser?.id, month), [rows, currentUser, month])
  const goalHit = useCrossing(myTarget?.amount && myAchieved.value >= Number(myTarget.amount) ? 1 : 0, 1, !loading)
  const salesUsers = useMemo(() => (users || []).filter((u) => u.role === 'employee' && u.status !== 'Inactive' && teamOf(u) === 'BDM'), [users, teamOf])
  const saveTarget = async (u, m, amount, existing) => {
    const stamp = { amount, setBy: who, setAt: new Date().toISOString() }
    try {
      if (existing) await updateTarget(existing.id, stamp)
      else await addTarget({ kind: 'sales-month', userId: String(u.id), name: u.name, month: m, ...stamp })
      toast(`Target saved for ${u.name}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }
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
  const pauseShift = async () => {
    const ok = await confirm({
      title: 'Pause your shift for 1 hour?',
      message: 'One paid break a day, up to an hour — no salary deduction. The super admin is notified now and when you come back. The shift resumes by itself after an hour, or press Resume now.',
      confirmLabel: 'Pause 1 hour', tone: 'amber',
    })
    if (ok) await shift(work.pause, 'Shift paused · back within the hour')
  }
  // Super admin: restart a shift that was ended by mistake (today, before 6 PM).
  const restartShift = async (p) => {
    const ok = await confirm({
      title: `Restart ${p.name}'s shift?`,
      message: 'The shift continues from now as if it never ended. Their check-out and any early check-out salary cut for today are undone. They will need to end the shift again with a wrap-up.',
      confirmLabel: 'Restart shift',
    })
    if (ok) await shift(() => work.reopen(p.id), `${p.name}'s shift restarted`)
  }
  const handleWrap = async (v) => {
    if (!String(v.did || '').trim()) return toast('Write what you did today', 'error')
    try {
      if (wrapFor?.mode === 'wrap') await work.saveWrap(wrapFor.id, v)
      else await work.end(v)
      setWrapFor(null)
      toast(wrapFor?.mode === 'wrap' ? 'Wrap-up sent' : 'Shift ended. Wrap-up sent to your admin.', 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const counts0 = useMemo(() => {
    const d = wrapFor?.date || t
    return {
      added: mine.filter((r) => dayOf(r.createdAt) === d).length,
      updated: mine.filter((r) => dayOf(r.lastUpdateAt) === d).length,
      meetings: mine.filter((r) => meetingDay(r) === d).length,
    }
  }, [mine, wrapFor, t])
  const early = wrapFor?.mode === 'end' && officeMinutes() < 18 * 60
  // Form values → the lead row that is saved (Add lead and Save all use the same rules).
  const newLead = (v) => {
    const status = v.meetingAt && (!v.status || v.status === 'Interested') ? 'Meeting Fixed' : (v.status || 'Interested')
    return {
      ...v,
      status,
      ...conversionPatch(null, status),
      dealValue: Number(v.dealValue) || 0,
      talkedOn: v.talkedOn || t,
      bdeId: currentUser?.id,
      bdeName: who,
      talkLog: v.notes ? `[${stampNow()} • ${who}] ${v.notes}` : '',
      adminSeen: false,
    }
  }
  const handleAdd = async (v) => {
    if (!String(v.clientName || '').trim()) return toast('Enter the lead name', 'error')
    const dup = digits(v.mobile) && allRows.find((r) => digits(r.mobile) === digits(v.mobile))
    if (dup) return toast(isBoss ? `This number is already with ${dup.bdeName || 'another BDE'} (${dup.clientName})` : 'This number already exists with another salesperson', 'error')
    try {
      const row = await add(newLead(v))
      setAddOpen(false)
      if (draft) {
        setDraft(null)
        importQ.markSaved([{ ...draft, leadId: row?.id, savedAt: new Date().toISOString() }])
          .catch(() => toast('Lead added, but the imported row could not be cleared. Remove it from the panel.', 'error'))
      }
      toast('Lead added', 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  // Import: rows wait in the side panel (stored on the server for 7 days); nothing
  // reaches the board until the BDE opens and saves each one.
  const importFile = async (file) => {
    try {
      const res = await readLeadFile(file, { existing: rows, STATUS, INDUSTRIES, SOURCES })
      const skipped = [
        res.skippedBoard && `${res.skippedBoard} already on the board`,
        res.skippedRepeat && `${res.skippedRepeat} repeated in the file`,
        res.skippedEmpty && `${res.skippedEmpty} without name or mobile`,
        res.cut && `${res.cut} over the 500-row limit`,
      ].filter(Boolean).join(', ')
      if (!res.rows.length) return toast(`Nothing new to import${skipped ? ` (${skipped})` : ''}`, 'error')
      if (importQ.queue.length) {
        const ok = await confirm({
          title: 'Replace the rows waiting in the panel?',
          message: `${importQ.queue.length} imported rows are still waiting. Importing this file replaces them (leads you already saved stay on the board).`,
          confirmLabel: 'Replace', tone: 'amber',
        })
        if (!ok) return
      }
      await importQ.replace(file.name, res.rows)
      toast(`${res.rows.length} rows ready, 15 shown at a time${skipped ? ` · skipped: ${skipped}` : ''}`, 'success')
    } catch (e) { toast(e.message || 'Could not read the file', 'error') }
  }
  const openDraft = (q) => { setDraft(q); setAddOpen(true) }
  // Save the whole visible batch as-is. Rows without a name or with a number already
  // on the board stay in the panel so the BDE can fix them by hand.
  const saveAllDrafts = async (items) => {
    const ok = await confirm({
      title: `Save all ${items.length} rows to the board?`,
      message: 'Each row is saved with the details and stage from the sheet. Rows without a name, or with a mobile number already on the board, stay in the panel for you to fix.',
      confirmLabel: 'Save all', tone: 'emerald',
    })
    if (!ok) return
    const taken = new Set(rows.map((r) => digits(r.mobile)).filter(Boolean))
    const saved = []
    let noName = 0, dupes = 0, failed = 0
    for (const q of items) {
      const v = q.values
      const d = digits(v.mobile)
      if (!String(v.clientName || '').trim()) { noName++; continue }
      if (d && taken.has(d)) { dupes++; continue }
      try {
        const row = await add(newLead(v))
        saved.push({ ...q, leadId: row?.id, savedAt: new Date().toISOString() })
        if (d) taken.add(d)
      } catch { failed++ }
    }
    if (saved.length) await importQ.markSaved(saved).catch(() => toast('Leads saved, but the panel could not be updated. Refresh the page.', 'error'))
    const left = [noName && `${noName} without a name`, dupes && `${dupes} already on the board`, failed && `${failed} failed`].filter(Boolean).join(', ')
    toast(`${saved.length} lead${saved.length === 1 ? '' : 's'} added to the board${left ? ` · left in the panel: ${left}` : ''}`, saved.length ? 'success' : 'error')
  }
  // Undo: delete the lead(s) that came from the import and put the rows back in the panel.
  const undoSaved = async (items) => {
    const ok = await confirm({
      title: items.length === 1 ? `Undo "${items[0].values.clientName}"?` : `Undo ${items.length} leads?`,
      message: 'The lead is removed from the board and the row goes back to the import panel, where you can fix it or remove it.',
      confirmLabel: 'Undo', tone: 'rose',
    })
    if (!ok) return
    const done = []
    let failed = 0
    for (const x of items) {
      try { await remove(x.leadId); done.push(x) } catch { failed++ }
    }
    if (done.length) await importQ.restore(done).catch(() => toast('Leads removed, but the rows could not be put back. Refresh the page.', 'error'))
    toast(`${done.length} lead${done.length === 1 ? '' : 's'} removed from the board and back in the panel${failed ? ` · ${failed} could not be removed` : ''}`, done.length ? 'success' : 'error')
  }
  const dropDraft = (q) => importQ.drop(q.key).catch((e) => toast(e.message, 'error'))
  const exportLeads = () => exportCSV(isBoss ? 'sales-leads' : 'my-leads', filtered, EXPORT_COLS, { allowEmpty: true })
  const sellerPatch = () => ({ lastUpdateAt: new Date().toISOString(), lastUpdateBy: who, adminSeen: false })
  const handleSave = async (v) => {
    try {
      const base = { ...appendLog(v, who), ...conversionPatch(detail, v.status || detail.status), dealValue: Number(v.dealValue) || 0 }
      // "Assign to" hands the lead to that salesperson: it becomes theirs (bdeId) everywhere.
      const assignee = isBoss && base.assignedTo && base.assignedTo !== '— none —'
        ? (users || []).find((u) => String(u.name || '').trim().toLowerCase() === String(base.assignedTo).trim().toLowerCase()) : null
      const patch = isBoss
        ? { ...base, assignedTo: base.assignedTo === '— none —' ? '' : base.assignedTo, handledBy: who, handledAt: new Date().toISOString(), adminSeen: true,
            ...(assignee && String(assignee.id) !== String(detail.bdeId) ? { bdeId: String(assignee.id), bdeName: assignee.name, assignedAt: new Date().toISOString() } : {}) }
        : { ...base, ...sellerPatch() }
      await update(detail.id, patch)
      if (patch.status === 'Converted' && detail.status !== 'Converted') setConverted(Date.now())
      setDetail(null)
      toast('Lead saved', 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  /* Drag & drop: the card moves instantly, then the DB is updated; a failed save puts it back. */
  const handleMove = async (r, status) => {
    const patch = {
      status,
      ...conversionPatch(r, status),
      talkLog: `[${stampNow()} • ${who}] Moved to ${laneOf(status).label} (${status})\n${r.talkLog || ''}`.trim(),
      ...(isBoss ? {} : sellerPatch()),
    }
    setLeadRows((list) => list.map((x) => (x.id === r.id ? { ...x, ...patch } : x)))
    try {
      await update(r.id, patch)
      if (status === 'Converted') setConverted(Date.now())
      toast(`${r.clientName || 'Lead'} → ${laneOf(status).label}`, 'success')
    } catch (e) {
      setLeadRows((list) => list.map((x) => (x.id === r.id ? r : x)))
      toast(e.message, 'error')
    }
  }
  // One quotation per lead, kept in the quotations store. First save creates it; later saves update it.
  const savedQuote = quoteFor ? quoteForLead(quoteRows, quoteFor.id) : null
  const saveQuote = async (form) => {
    const r = quoteFor
    const old = quoteForLead(quoteRows, r.id)
    try {
      const body = { ...form, email: form.email || r.email || '' }
      const q = old
        ? await updateQuote(old.id, quotationRow(body, { updatedBy: who }))
        : await addQuote(quotationRow(body, { leadId: r.id, leadStore: 'bde_leads', bdeId: r.bdeId || '', bdeName: r.bdeName || '', createdBy: who }))
      await update(r.id, {
        lastQuotationNo: q?.quotationNo || '', lastQuotationTotal: Number(q?.finalAmount) || 0,
        talkLog: `[${stampNow()} • ${who}] Quotation ${q?.quotationNo || ''} ${old ? 'updated' : 'made'} · ${money(q?.finalAmount)}\n${r.talkLog || ''}`.trim(),
        ...(isBoss ? {} : sellerPatch()),
      })
      setQuoteFor(null)
      toast(`Quotation ${q?.quotationNo || ''} ${old ? 'updated' : 'saved'} · ${money(q?.finalAmount)}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  /* Meta leads (super admin): fetch new form leads into the pool, then assign each to a salesperson. */
  const [metaBusy, setMetaBusy] = useState(false)
  const fetchMeta = async () => {
    if (metaBusy) return
    setMetaBusy(true)
    try {
      const res = await fetchNewMetaLeads(allRows)
      for (const row of res.rows) await add(row)
      toast(res.rows.length ? `${res.rows.length} new Meta lead${res.rows.length === 1 ? '' : 's'} added` : `No new Meta leads (${res.campaigns} campaigns checked)`,
        res.rows.length ? 'success' : 'info')
      if (res.failed) toast(`${res.failed} campaign${res.failed === 1 ? '' : 's'} could not be read from Meta`, 'error')
    } catch (e) { toast(e.message || 'Could not reach Meta', 'error') }
    setMetaBusy(false)
  }
  const assignMeta = async (r, u) => {
    try {
      await update(r.id, {
        metaPool: false, bdeId: String(u.id), bdeName: u.name, assignedTo: u.name, assignedAt: new Date().toISOString(),
        nextFollowUp: t, adminSeen: true, handledBy: who,
        talkLog: `[${stampNow()} • ${who}] Meta lead${r.campaign ? ` (${r.campaign})` : ''} assigned to ${u.name}\n${r.talkLog || ''}`.trim(),
      })
      toast(`${r.clientName || 'Lead'} → ${u.name}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const deleteMeta = async (r) => {
    if (!(await confirm({ title: `Delete ${r.clientName || 'this lead'}?`, message: 'Use this for spam or test leads. It goes to the trash.', confirmLabel: 'Delete', tone: 'rose' }))) return
    try { await remove(r.id); toast('Meta lead deleted', 'success') } catch (e) { toast(e.message, 'error') }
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

  const sections = SECTIONS.filter((s) => (!s.boss || isBoss) && (!s.superOnly || isSuper))
  const tint = SECTIONS.find((s) => s.id === section)?.tint || '#ffd2b8'
  const status = sessionStatus(work.session, now)
  const counts = {
    leads: scope.length,
    meetings: meetings.today.length + meetings.tomorrow.length + meetings.week.length + meetings.later.length,
    followups: follow.overdue.length + follow.today.length,
    wrapups: isBoss ? (work.sessions || []).filter((s) => s.date === t && s.wrap).length : 0,
    meta: pool.length,
  }

  /* Super admin: pick one BDE to see their work. Everyone on the sales team is
   * listed (even with no leads yet), plus anyone else who still owns leads. */
  const bdeChoices = useMemo(() => {
    const count = new Map()
    for (const r of rows) { const k = String(r.bdeId || r.bdeName); count.set(k, (count.get(k) || 0) + 1) }
    const list = salesUsers.map((u) => ({ key: String(u.id), name: u.name, n: count.get(String(u.id)) || 0 }))
    for (const [k, n] of sellers) if (!list.some((x) => x.key === k)) list.push({ key: k, name: n, n: count.get(k) || 0 })
    return list.sort((a, b) => a.name.localeCompare(b.name))
  }, [rows, salesUsers, sellers])
  const pickedName = bdeChoices.find((b) => b.key === person)?.name
  const needsPick = isSuper && !person && ['leads', 'meetings', 'followups'].includes(section)
  const BdePicker = isSuper && ['today', 'leads', 'meetings', 'followups'].includes(section) && (
    <div className="mb-6 rounded-[24px] bg-white p-4 shadow-sm ring-1 ring-ink/5">
      <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-400">
        {person ? <>Showing <span className="text-ink">{pickedName || 'one BDE'}</span>'s work</> : 'Select a BDE to see their leads and work'}
      </p>
      <div className="flex flex-wrap gap-2">
        {bdeChoices.map((b) => (
          <button key={b.key} onClick={() => setPerson(b.key === person ? '' : b.key)} aria-pressed={b.key === person}
            className={`rounded-full px-4 py-2 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300 ${b.key === person ? 'bg-ink text-cream' : 'bg-cream text-ink hover:bg-sand'}`}>
            {b.name}<span className={`ml-1.5 text-[12px] tabular-nums ${b.key === person ? 'text-cream/60' : 'text-ink-400'}`}>{b.n}</span>
          </button>
        ))}
        {person && <button onClick={() => setPerson('')} className="rounded-full px-4 py-2 text-[14px] font-semibold text-ink-400 hover:text-ink">Clear · all BDEs</button>}
      </div>
    </div>
  )
  const PickFirst = (
    <div className="rounded-[24px] bg-white px-6 py-12 text-center shadow-sm ring-1 ring-ink/5">
      <p className="text-[16px] font-semibold">Select a BDE above</p>
      <p className="mt-1 text-[14px] text-ink-400">Their leads, meetings and follow-ups show here.</p>
    </div>
  )

  const Filters = (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-full bg-white px-4 py-2.5 shadow-sm ring-1 ring-ink/5 focus-within:ring-4 focus-within:ring-brand-300">
        <Search size={16} className="text-ink-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search lead, mobile, company…" className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-400" />
      </label>
      <div className="w-[190px]">
        <Select value={industry} onChange={(e) => setIndustry(e.target.value)} ariaLabel="Filter by industry" className="rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300">
          <option value="">All industries</option>
          {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
        </Select>
      </div>
      {isBoss && !isSuper && (
        <div className="w-[190px]">
          <Select value={person} onChange={(e) => setPerson(e.target.value)} ariaLabel="Filter by salesperson" className="rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-ink shadow-sm ring-1 ring-ink/5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300">
            <option value="">All salespeople</option>
            {sellers.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </Select>
        </div>
      )}
    </div>
  )

  return (
    <div className="relative h-[100dvh] overflow-y-auto font-sans text-ink" style={{ background: `linear-gradient(172deg, ${tint} 0%, #fff6ea 62%)`, transition: 'background .6s' }}>
      <Confetti fire={Math.max(targetHit, goalHit, converted)} />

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
                    <button disabled={busy} onClick={() => setWrapFor({ mode: 'end' })} className="ml-1 inline-flex items-center gap-1 text-ink-400 hover:text-rose-600" title="End shift">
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
        {!isBoss && work.remind && work.session && !work.session.endAt && (
          <div className="mb-6">
            <Banner text="Your shift closes automatically at 6:00 PM. Fill your wrap-up and end the shift now." action="End shift" onClick={() => setWrapFor({ mode: 'end' })} />
          </div>
        )}
        {BdePicker}
        <AnimatePresence mode="wait">
          <motion.div key={section} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="space-y-7">

            {section === 'today' && (
              <>
                {!isBoss && work.pendingWrap && (
                  <Banner tone="rose" text={`Your shift on ${shortDate(work.pendingWrap.date)} closed at 6:00 PM without a wrap-up.`}
                    action="Fill wrap-up" onClick={() => setWrapFor({ mode: 'wrap', id: work.pendingWrap.id, date: work.pendingWrap.date })} />
                )}
                {isBoss ? (
                  <FloorBoard people={people} now={now} onRestart={isSuper ? restartShift : undefined} />
                ) : (
                  <ShiftHero
                    name={who} session={work.session} status={status} now={now}
                    tasks={myTasks} onOpenTasks={() => onNavigate?.('daily-tasks')}
                    meetings={mine.filter((r) => meetingDay(r) === t && live(r)).map((r) => r.meetingAt)}
                    ticks={mine.filter((r) => entryDay(r) === t).map((r) => Date.parse(r.lastUpdateAt || r.createdAt)).filter(Number.isFinite)}
                    busy={busy} onStart={() => shift(work.start, 'Shift started · checked in')} onEnd={() => setWrapFor({ mode: 'end' })}
                    onPause={pauseShift} onResume={() => shift(work.resume, 'Welcome back · shift resumed')}
                  />
                )}
                {!isBoss && <TargetCard target={myTarget} achieved={myAchieved} month={month} t={t} />}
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
                <Headline a="Every lead." b="One board." sub="Drag a card to another column to change its stage. Click a card to open it.">
                  {isBoss && <PillBtn icon={Download} onClick={exportLeads}>Export</PillBtn>}
                  {isSeller && !isBoss && <InkBtn onClick={() => setAddOpen(true)}>Add lead</InkBtn>}
                </Headline>
                {needsPick ? PickFirst : Filters}
                {needsPick ? null : loading ? <p className="text-[14px] text-ink-400">Loading leads…</p> : <LeadsBoard rows={filtered} showBde={isBoss} onOpen={openDetail} onMove={handleMove} />}
                {isSeller && !isBoss && (
                  <LeadImportPanel
                    queue={importQ.queue}
                    saved={importQ.saved}
                    fileName={importQ.fileName}
                    expiresAt={importQ.expiresAt}
                    existing={rows}
                    onImportFile={importFile}
                    onOpen={openDraft}
                    onDrop={dropDraft}
                    onSaveAll={saveAllDrafts}
                    onUndo={undoSaved}
                    onClear={async () => {
                      if (await confirm({ title: 'Clear all imported rows?', message: 'Rows not yet saved are removed. Leads already on the board are not touched.', confirmLabel: 'Clear all', tone: 'rose' })) {
                        importQ.clear().catch((e) => toast(e.message, 'error'))
                      }
                    }}
                    onExport={exportLeads}
                    onTemplate={() => exportCSV('leads-import-template', [], TEMPLATE_COLS, { allowEmpty: true })}
                  />
                )}
              </>
            )}

            {section === 'meta' && isSuper && (
              <>
                <Headline a="Meta leads," b="to assign." sub="Facebook / Instagram form leads. Pick a salesperson for each one and it moves onto their board with today's follow-up.">
                  <PillBtn icon={RefreshCw} onClick={fetchMeta}>{metaBusy ? 'Fetching…' : 'Fetch from Meta'}</PillBtn>
                </Headline>
                <MetaLeadsList rows={pool} people={salesUsers} onAssign={assignMeta} onDelete={deleteMeta} />
              </>
            )}

            {section === 'deleted' && isSuper && (
              <>
                <Headline a="Deleted" b="leads." sub="Sales Portal leads deleted in the last 30 days. Restore puts a lead back on its BDE's board exactly as it was." />
                <DeletedLeads toast={toast} onRestored={() => reloadLeads?.()} />
              </>
            )}

            {section === 'meetings' && (
              <>
                <Headline a="Meetings" b="booked." sub="Every meeting with a date and time, soonest first.">
                  <InkBtn icon={CalendarDays} onClick={() => setMeetOpen(true)}>Schedule meeting</InkBtn>
                </Headline>
                {needsPick ? PickFirst : Filters}
                {!needsPick && (<>
                <AgendaGroup title="Needs an outcome" tone="bg-rose-500" items={meetings.past} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(meetingDay(r))} />
                <AgendaGroup title="Today" tone="bg-logo-teal" items={meetings.today} showBde={isBoss} onOpen={openDetail} when={(r) => String(r.meetingAt).slice(11, 16)} empty="No meetings today. Schedule one from any open lead." />
                <AgendaGroup title="Tomorrow" tone="bg-brand-500" items={meetings.tomorrow} showBde={isBoss} onOpen={openDetail} when={(r) => String(r.meetingAt).slice(11, 16)} />
                <AgendaGroup title="This week" tone="bg-accent-500" items={meetings.week} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(meetingDay(r))} />
                <AgendaGroup title="Later" tone="bg-slate-400" items={meetings.later} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(meetingDay(r))} />
                </>)}
              </>
            )}

            {section === 'followups' && (
              <>
                <Headline a="Follow-ups" b="due." sub="Call or WhatsApp straight from the list. Open a lead to log what happened and set the next date." />
                {needsPick ? PickFirst : Filters}
                {!needsPick && (<>
                <AgendaGroup title="Overdue" tone="bg-rose-500" items={follow.overdue} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(r.nextFollowUp)} />
                <AgendaGroup title="Today" tone="bg-accent-500" items={follow.today} showBde={isBoss} onOpen={openDetail} when={() => 'Today'} empty="Nothing due today." />
                <AgendaGroup title="Next 7 days" tone="bg-brand-500" items={follow.upcoming} showBde={isBoss} onOpen={openDetail} when={(r) => shortDate(r.nextFollowUp)} />
                </>)}
              </>
            )}

            {section === 'team' && isBoss && (
              <>
                <Headline a="The team," b="today." sub="Who is on shift, and what each salesperson has done. Click a row to see their leads.">
                  <InkBtn icon={ClipboardList} onClick={() => onNavigate?.('daily-tasks')}>Assign task</InkBtn>
                </Headline>
                <FloorBoard people={people} now={now} onRestart={isSuper ? restartShift : undefined} />
                <TeamTable rows={rows} people={people} onPick={(s) => { setPerson(s.key); setSection('leads') }} />
              </>
            )}

            {section === 'targets' && isBoss && (
              <TargetsView people={salesUsers} leads={rows} targets={targetRows} canEdit={isSuper} t={t} onSave={saveTarget} />
            )}

            {section === 'wrapups' && (
              <WrapUpsView sessions={work.sessions || []} isBoss={isBoss} me={currentUser?.id} t={t} />
            )}

            {section === 'history' && (
              <HistoryView sessions={work.sessions || []} rows={rows} isBoss={isBoss} me={currentUser?.id} now={now} />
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
        extra={detail && (
          <button type="button" onClick={() => { setQuoteFor(detail); setDetail(null) }}
            className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-brand-600 hover:bg-brand-500/10">
            <FileText size={15} /> {quoteForLead(quoteRows, detail.id) ? `Edit quotation ${quoteForLead(quoteRows, detail.id).quotationNo || ''}` : 'Make quotation'}
          </button>
        )}
      />
      <QuotationModal
        open={!!quoteFor}
        lead={quoteFor && { name: quoteFor.clientName, mobile: quoteFor.mobile }}
        quote={savedQuote}
        onClose={() => setQuoteFor(null)}
        onSave={saveQuote}
      />
      <FormModal
        open={addOpen}
        title={draft ? `Add lead · imported row ${draft.n}` : 'Add lead'}
        subtitle={draft ? 'Check the details, pick the stage, then save to put it on the board' : 'Who you spoke with and what they need'}
        fields={FIELDS}
        initial={{ status: 'Interested', source: 'Cold Call', talkedOn: t,
          ...(draft ? Object.fromEntries(Object.entries(draft.values).filter(([, v]) => v !== '' && v != null)) : {}) }}
        saveLabel="Add lead"
        onSave={handleAdd}
        onClose={() => { setAddOpen(false); setDraft(null) }}
      />
      <FormModal
        open={!!wrapFor}
        title={wrapFor?.mode === 'wrap' ? `Wrap-up · ${shortDate(wrapFor.date)}` : 'End shift · wrap-up'}
        subtitle={`${counts0.added} leads added · ${counts0.updated} updated · ${counts0.meetings} meetings · tasks ${myTasks.filter((x) => TASK_DONE.includes(x.status)).length}/${myTasks.length} done${early ? ' · Before 6:00 PM this is an early check-out (salary cut).' : ''}`}
        fields={WRAP_FIELDS}
        initial={{}}
        saveLabel={wrapFor?.mode === 'wrap' ? 'Send wrap-up' : 'End shift'}
        onSave={handleWrap}
        onClose={() => setWrapFor(null)}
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
