import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  User, Phone, Mail, Building2, MapPin, StickyNote,
  ArrowLeft, CalendarClock, Download, Link2, MessageSquare, History,
  CalendarDays,
} from 'lucide-react'
import FormModal from '../components/ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn } from '../components/staff/ui'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useAuth } from '../context/Auth'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'
import { useWorkSession, sessionStatus, localDay } from '../context/WorkSession'
import { isSalesRole } from '../data/roles'
import { ShiftHero, NextUp, PipelineRail, FloorBoard, Confetti, useCrossing } from '../components/sales/SalesFloor'

/*
 * BDE Desk — BDE log remote kaam karte hain, isliye jitni bhi leads se baat hui
 * uski entry yahan khud daalte hain. Admin / Super-Admin ko yahi page BDE-wise
 * dikhta hai: kisi ke naam pe click → us bande ki saari bheji hui details.
 */
const STATUS = ['Connection Sent', 'Message Sent', 'Active Conversation', 'No Response', 'Interested', 'Follow-up', 'Meeting Fixed', 'Converted', 'Not Interested']
const INDUSTRIES = ['Real Estate', 'Construction', 'Education', 'Healthcare', 'Hospitality', 'Travel & Tourism', 'Retail', 'E-commerce', 'Manufacturing', 'IT / Software', 'Finance & Insurance', 'Automobile', 'Food & Restaurant', 'Logistics', 'Media & Marketing', 'Other']
const SOURCES = ['Cold Call', 'WhatsApp', 'Reference', 'LinkedIn', 'Instagram', 'Website', 'Walk-in', 'Other']

const statusTone = (s) =>
  s === 'Converted' || s === 'Active Conversation' ? 'emerald'
    : s === 'Not Interested' || s === 'No Response' ? 'rose'
      : s === 'Meeting Fixed' ? 'violet'
        : s === 'Follow-up' || s === 'Connection Sent' ? 'amber' : 'sky'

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
  { key: 'nextFollowUp', label: 'Next Follow-up', type: 'date', icon: CalendarClock },
  { key: 'meetingAt', label: 'Meeting date & time', type: 'datetime-local', icon: CalendarDays },
  { key: 'notes', label: 'Response / Conversation summary', type: 'textarea', full: true, icon: StickyNote },
]

/* Purani entry kholte waqt: upar poori baat-cheet ki history (read-only),
 * neeche ek box jisme aaj ka naya update likh ke save karna hai. */
const LOG_FIELDS = [
  { key: 'newUpdate', label: 'New update — today\'s conversation with the client', type: 'textarea', full: true, icon: MessageSquare,
    placeholder: 'e.g. accepted connection, asked for pricing…' },
  { key: 'talkLog', label: 'Poori baat-cheet (history)', type: 'textarea', full: true, rows: 6, readOnly: true, icon: History },
]
const EDIT_FIELDS = [...FIELDS, ...LOG_FIELDS]

const EXPORT_COLS = [
  { key: 'bdeName', label: 'BDE' },
  { key: 'clientName', label: 'Lead' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'email', label: 'Email' },
  { key: 'company', label: 'Company' },
  { key: 'position', label: 'Position' },
  { key: 'industry', label: 'Industry' },
  { key: 'city', label: 'Location' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'source', label: 'Source' },
  { key: 'requirement', label: 'Requirement' },
  { key: 'status', label: 'Status' },
  { key: 'talkedOn', label: 'Talked On' },
  { key: 'nextFollowUp', label: 'Next Follow-up' },
  { key: 'meetingAt', label: 'Meeting' },
  { key: 'notes', label: 'Response' },
  { key: 'talkLog', label: 'Baat-cheet History' },
]

/* Admin / Super-Admin lead ko handle karta hai — status badalna, BDE ko
 * instruction dena, kisi aur ko assign karna aur lead ka result likhna. */
const ADMIN_ACTIONS = ['Pending', 'Reviewed', 'BDE ko wapas bheja', 'Team ko assign kiya', 'Closed']

const adminFields = (staffNames) => [
  ...EDIT_FIELDS,
  { key: 'adminAction', label: 'Admin Action', type: 'select', options: ADMIN_ACTIONS },
  { key: 'assignedTo', label: 'Assign to', type: 'select', options: ['— none —', ...staffNames] },
  { key: 'adminRemark', label: 'Admin remark / instruction (visible to BDE)', type: 'textarea', full: true, icon: StickyNote },
]

const GRID = 'grid-cols-[1.4fr_1fr_1.3fr_0.9fr_1.1fr_0.9fr]'
const today = () => localDay()

/* Naya update history ke upar chipak jaata hai — purana kabhi mitta nahi. */
const appendLog = (v, who) => {
  const txt = String(v.newUpdate || '').trim()
  if (!txt) return { ...v, newUpdate: '' }
  const stamp = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  return {
    ...v,
    newUpdate: '',
    talkLog: `[${stamp} • ${who}] ${txt}
${v.talkLog || ''}`.trim(),
  }
}

/* Din-wise view "kaam kis din hua" par chalta hai — purani lead par aaj update
 * kiya to wo aaj ke din me dikhegi. */
const entryDay = (r) =>
  String(r.lastUpdateAt || r.talkedOn || r.createdAt || '').slice(0, 10)

/* Din-wise strip — pehle "Aaj ka kaam", uske baad purane din. Kisi bhi din
 * par click karke us din ka poora update dekh sakte hain. */
function DayBar({ rows, day, setDay }) {
  const days = useMemo(() => {
    const map = new Map()
    rows.forEach((r) => {
      const d = entryDay(r)
      if (d) map.set(d, (map.get(d) || 0) + 1)
    })
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [rows])
  if (!days.length) return null
  const chip = (key, label, count) => (
    <button
      key={key}
      onClick={() => setDay(key)}
      className={`rounded-2xl px-3.5 py-2 text-[12.5px] font-bold transition-colors ${
        day === key ? 'bg-brand-500 text-white shadow' : 'glass text-slate-600 hover:text-brand-600'
      }`}
    >
      {label} {count != null && <span className="opacity-70">· {count}</span>}
    </button>
  )
  return (
    <div className="glass-strong depth-1 flex flex-wrap items-center gap-2 rounded-3xl p-3">
      {chip('', 'Sab din', rows.length)}
      {days.map(([d, n]) => chip(d, d === today() ? 'Today\'s work' : d, n))}
    </div>
  )
}

// ponytail: fixed daily target, per-BDE setting banana ho to staff record me daalo
const DAILY_TARGET = 20
const DONE = ['Converted', 'Not Interested']
const digits = (m) => String(m || '').replace(/\D/g, '').slice(-10)

const meetingDay = (r) => String(r.meetingAt || '').slice(0, 10)

/* Ticks every 30s so shift time / status / ring needle stay current. */
function useNow(ms = 30000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}

/* When each of today's leads was logged — ticks on the Day Ring. */
const leadTicks = (rows, t) =>
  rows.filter((r) => entryDay(r) === t)
    .map((r) => Date.parse(r.lastUpdateAt || r.createdAt))
    .filter(Number.isFinite)

const todaysMeetings = (rows, t) => rows.filter((r) => meetingDay(r) === t && !DONE.includes(r.status)).map((r) => r.meetingAt)

/* Meetings (today + upcoming) first, then follow-ups due today or overdue. */
function nextUpItems(rows, t, showBde) {
  const meet = rows
    .filter((r) => r.meetingAt && meetingDay(r) >= t && !DONE.includes(r.status))
    .sort((a, b) => (a.meetingAt < b.meetingAt ? -1 : 1))
    .map((r) => ({
      key: `m${r.id}`, row: r, kind: 'Meeting', tone: 'bg-emerald-100 text-emerald-700',
      when: meetingDay(r) === t ? String(r.meetingAt).slice(11, 16) : new Date(`${meetingDay(r)}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      title: r.clientName || '—',
      sub: [r.industry, showBde && r.bdeName].filter(Boolean).join(' · '),
    }))
  const due = rows
    .filter((r) => r.nextFollowUp && r.nextFollowUp <= t && !DONE.includes(r.status))
    .sort((a, b) => (a.nextFollowUp < b.nextFollowUp ? -1 : 1))
    .map((r) => {
      const late = r.nextFollowUp < t
      return {
        key: `f${r.id}`, row: r, kind: late ? 'Overdue follow-up' : 'Follow-up',
        tone: late ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700',
        when: late ? new Date(`${r.nextFollowUp}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Today',
        title: r.clientName || '—',
        sub: [r.company, showBde && r.bdeName].filter(Boolean).join(' · '),
      }
    })
  return [...meet, ...due].slice(0, 30)
}

/* Boss board: today's sessions + sales staff who haven't started. */
function buildPeople(sessions, staff, rows, t, now) {
  const todays = [...new Map(sessions.filter((s) => s.date === t).map((s) => [String(s.userId), s])).values()]
  const started = new Set(todays.map((s) => String(s.name || '').trim().toLowerCase()))
  const mine = (s) => rows.filter((r) => String(r.bdeId) === String(s.userId))
  return [
    ...todays.map((s) => {
      const own = mine(s)
      return {
        ...s,
        status: sessionStatus(s, now),
        leads: own.filter((r) => entryDay(r) === t).length,
        meetings: own.filter((r) => meetingDay(r) === t).length,
        ticks: leadTicks(own, t),
        meetingTimes: todaysMeetings(own, t),
      }
    }),
    ...(staff || [])
      .filter((s) => isSalesRole(s.role) && s.status !== 'Inactive' && !started.has(String(s.name || '').trim().toLowerCase()))
      .map((s) => ({ name: s.name, missing: true, status: 'Not started' })),
  ]
}

function EntryTable({ rows, showBde, onOpen }) {
  if (!rows.length) {
    return (
      <div className="glass-strong rounded-3xl p-10 text-center text-[13.5px] font-semibold text-slate-500">
        No entries yet.
      </div>
    )
  }
  return (
    <div className="glass-strong glass-sheen depth-1 overflow-x-auto rounded-3xl">
      <div className="min-w-[900px]">
        <div className={`grid ${GRID} gap-3 border-b border-white/40 px-5 py-3 text-[11.5px] font-bold uppercase tracking-wide text-slate-500`}>
          <span>{showBde ? 'Lead / BDE' : 'Lead'}</span>
          <span>Mobile</span>
          <span>Company / Requirement</span>
          <span>Source</span>
          <span>Status</span>
          <span>Follow-up</span>
        </div>
        {rows.map((r) => (
          <div
            key={r.id}
            role="button"
            tabIndex={0}
            onClick={() => onOpen?.(r)}
            onKeyDown={(e) => e.key === 'Enter' && onOpen?.(r)}
            className={`grid w-full ${GRID} items-center gap-3 border-b border-white/25 px-5 py-3.5 text-left text-[13px] font-semibold text-slate-700 last:border-0 hover:bg-white/40 ${
              r.adminSeen === false ? 'bg-amber-200/45 ring-1 ring-inset ring-amber-400/50' : ''
            }`}
          >
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-800">{r.clientName || '—'}</p>
              <p className="truncate text-[11.5px] font-semibold text-slate-500">
                {showBde ? r.bdeName : (r.talkedOn || String(r.createdAt || '').slice(0, 10) || '—')}
              </p>
            </div>
            <div className="min-w-0">
              <p className="truncate">{r.mobile || '—'}</p>
              {!showBde && digits(r.mobile) && (
                <p className="flex gap-2 text-[11.5px] font-bold" onClick={(e) => e.stopPropagation()}>
                  <a href={`tel:${r.mobile}`} className="text-brand-600 hover:underline">Call</a>
                  <a
                    href={`https://wa.me/91${digits(r.mobile)}?text=${encodeURIComponent(`Hello ${r.clientName || ''}, this is First Owner reaching out.`)}`}
                    target="_blank" rel="noreferrer"
                    className="text-emerald-600 hover:underline"
                  >WhatsApp</a>
                </p>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate">{r.company || '—'}</p>
              <p className="truncate text-[11.5px] font-medium text-slate-500">{r.requirement || '—'}</p>
            </div>
            <span className="truncate">{r.source || '—'}</span>
            <span className="flex flex-wrap items-center gap-1.5">
              <Pill tone={statusTone(r.status)}>{r.status || 'Interested'}</Pill>
              {r.adminAction && r.adminAction !== 'Pending' && <Pill tone="violet">{r.adminAction}</Pill>}
              {r.adminSeen === false && <Pill tone="amber">● Naya update</Pill>}
            </span>
            <div className="min-w-0">
              <p className="truncate">{r.nextFollowUp || '—'}</p>
              {r.assignedTo && <p className="truncate text-[11.5px] font-medium text-slate-500">→ {r.assignedTo}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function BdeDesk() {
  const { toast } = useCrmUI()
  const { currentUser, subRole } = useAuth()
  const { rows: staff } = useCrmCollection('staff')
  const { rows, loading, add, update, remove } = useCrmCollection('bde_leads')
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [openBde, setOpenBde] = useState(null)
  const [detail, setDetail] = useState(null)
  const [day, setDay] = useState(today())
  const [stage, setStage] = useState('')
  const [busy, setBusy] = useState(false)
  const [converted, setConverted] = useState(0)
  const work = useWorkSession() || {}
  const now = useNow()
  const pickStage = (st) => { setStage(st); if (st) setDay('') }
  const staffNames = useMemo(
    () => [...new Set((staff || []).map((s) => s.name).filter(Boolean))],
    [staff]
  )

  const role = String(currentUser?.role || '').toLowerCase()
  const isBoss = role === 'admin' || role === 'super-admin'
  const isBde = isSalesRole(subRole)
  const t = today()
  const mine = useMemo(() => rows.filter((r) => String(r.bdeId) === String(currentUser?.id)), [rows, currentUser])
  const leadsToday = mine.filter((r) => entryDay(r) === t).length
  const targetHit = useCrossing(leadsToday, DAILY_TARGET, !loading)
  const people = useMemo(() => buildPeople(work.sessions || [], staff, rows, t, now), [work.sessions, staff, rows, t, now])
  useEffect(() => {
    if (!isBoss) return
    const id = setInterval(() => work.reload?.(), 60000)
    return () => clearInterval(id)
  }, [isBoss, work.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const shift = async (fn, msg) => {
    setBusy(true)
    try { await fn(); toast(msg, 'success') } catch (e) { toast(e.message, 'error') }
    setBusy(false)
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = isBoss ? rows : rows.filter((r) => String(r.bdeId) === String(currentUser?.id))
    if (openBde) list = list.filter((r) => String(r.bdeId || r.bdeName) === String(openBde.key))
    if (day) list = list.filter((r) => entryDay(r) === day)
    if (stage) list = list.filter((r) => (r.status || 'Interested') === stage)
    if (q) {
      list = list.filter((r) =>
        `${r.clientName} ${r.mobile} ${r.company} ${r.city} ${r.requirement} ${r.status} ${r.bdeName}`
          .toLowerCase().includes(q))
    }
    return list
  }, [rows, search, isBoss, currentUser, openBde, day, stage])

  /* Admin view — har BDE ka card, click pe uski entries */
  const byBde = useMemo(() => {
    const map = new Map()
    rows.forEach((r) => {
      const key = String(r.bdeId || r.bdeName || 'unknown')
      const cur = map.get(key) || { key, bdeName: r.bdeName || 'Unknown', total: 0, converted: 0, pending: 0, unseen: 0, last: '' }
      cur.total += 1
      if (r.adminSeen === false) cur.unseen += 1
      if (r.status === 'Converted') cur.converted += 1
      if (r.status === 'Follow-up' || r.status === 'Meeting Fixed') cur.pending += 1
      const d = String(r.talkedOn || r.createdAt || '')
      if (d > cur.last) cur.last = d
      map.set(key, cur)
    })
    return [...map.values()].sort((a, b) => b.total - a.total)
  }, [rows])

  /* Boss ne row kholi = update dekh liya, highlight hat jaata hai */
  const openDetail = (r) => {
    setDetail(r)
    if (isBoss && r.adminSeen === false) update(r.id, { adminSeen: true }).catch(() => {})
  }

  const handleAdd = async (v) => {
    if (!String(v.clientName || '').trim()) return toast('Please enter the lead name', 'error')
    const dup = digits(v.mobile) && rows.find((r) => digits(r.mobile) === digits(v.mobile))
    if (dup) return toast(`This number is already with ${dup.bdeName || 'another BDE'} (${dup.clientName})`, 'error')
    try {
      await add({
        ...v,
        status: v.status || 'Interested',
        talkedOn: v.talkedOn || today(),
        bdeId: currentUser?.id,
        bdeName: currentUser?.name || currentUser?.username || 'BDE',
        talkLog: v.notes ? `[${today()}] ${v.notes}` : '',
        adminSeen: false,
      })
      setAddOpen(false)
      toast('Lead entry saved ✅', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  /* Boss lead handle karta hai; BDE apni hi entry sudhaar sakta hai. */
  const handleSave = async (v) => {
    try {
      const who = currentUser?.name || currentUser?.username || (isBoss ? 'Admin' : 'BDE')
      const base = appendLog(v, who)
      const patch = isBoss
        ? {
            ...base,
            assignedTo: base.assignedTo === '— none —' ? '' : base.assignedTo,
            handledBy: who,
            handledAt: new Date().toISOString(),
            adminSeen: true,
          }
        : {
            ...base,
            lastUpdateAt: new Date().toISOString(),
            lastUpdateBy: who,
            // BDE ne update kiya → admin/super-admin ki list me highlight ho jaayega
            adminSeen: false,
          }
      await update(detail.id, patch)
      if (patch.status === 'Converted' && detail.status !== 'Converted') setConverted(Date.now())
      setDetail(null)
      toast(isBoss ? 'Lead handled ✅' : 'Entry updated ✅', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleDelete = async () => {
    try {
      await remove(detail.id)
      setDetail(null)
      toast('Entry deleted', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="mx-4 space-y-4 pb-10 sm:mx-6">
      <Confetti fire={Math.max(targetHit, converted)} />

      {isBoss && !openBde && (
        <>
          <FloorBoard people={people} now={now} />
          <NextUp items={nextUpItems(rows, t, true)} onOpen={openDetail} />
          <h3 className="px-1 pt-1 font-display text-[17px] font-bold tracking-tight text-slate-800">Leads by salesperson</h3>
        </>
      )}

      {isBde && !isBoss && (
        <>
          <ShiftHero
            name={currentUser?.name || currentUser?.username}
            session={work.session}
            status={sessionStatus(work.session, now)}
            now={now}
            leadsToday={leadsToday}
            target={DAILY_TARGET}
            meetings={todaysMeetings(mine, t)}
            ticks={leadTicks(mine, t)}
            busy={busy}
            onStart={() => shift(work.start, 'Shift started')}
            onEnd={() => shift(work.end, 'Shift ended')}
          />
          <NextUp items={nextUpItems(mine, t, false)} onOpen={openDetail} />
          <PipelineRail stages={STATUS} rows={mine} active={stage} onPick={pickStage} />
        </>
      )}

      {isBoss && openBde && (
        <PipelineRail stages={STATUS} rows={rows.filter((r) => String(r.bdeId || r.bdeName) === String(openBde.key))} active={stage} onPick={pickStage} />
      )}

      {isBoss && !openBde && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {byBde.length === 0 && (
            <div className="glass-strong rounded-3xl p-8 text-center text-[13.5px] font-semibold text-slate-500 sm:col-span-2 xl:col-span-3">
              {loading ? 'Loading…' : 'No salesperson has added a lead yet.'}
            </div>
          )}
          {byBde.map((b) => (
            <motion.button
              key={b.key}
              whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}
              onClick={() => setOpenBde(b)}
              className="glass-strong glass-sheen depth-1 rounded-3xl p-5 text-left"
            >
              <Avatar name={b.bdeName} sub={`Last activity: ${b.last.slice(0, 10) || '—'}`} />
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Pill tone="sky">{b.total} leads</Pill>
                <Pill tone="emerald">{b.converted} converted</Pill>
                <Pill tone="amber">{b.pending} pending</Pill>
                {b.unseen > 0 && <Pill tone="rose">● {b.unseen} new update</Pill>}
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {(!isBoss || openBde) && (
        <>
          <Toolbar
            title={openBde ? `${openBde.bdeName}'s leads` : stage ? `My leads · ${stage}` : 'My leads'}
            note={isBoss ? undefined : 'Once saved, admin and super-admin will see the entry under your name.'}
            search={search}
            setSearch={setSearch}
            placeholder="Lead, mobile, company…"
            addLabel="+ Add lead"
            onAdd={isBde && !openBde ? () => setAddOpen(true) : undefined}
          >
            {openBde && (
              <ActionBtn icon={ArrowLeft} label="All salespeople" onClick={() => { setOpenBde(null); setSearch(''); setStage('') }} />
            )}
            {isBoss && (
              <ActionBtn icon={Download} label="Export" onClick={() => exportCSV(visible, EXPORT_COLS, 'bde-leads')} />
            )}
          </Toolbar>

          {!isBoss && !isBde ? (
            <div className="glass-strong rounded-3xl p-8 text-center text-[13.5px] font-semibold text-slate-500">
              This section is only for the sales team (BDE / Sales Executive / Telecaller).
            </div>
          ) : (
            <>
              <DayBar
                rows={isBoss
                  ? rows.filter((r) => !openBde || String(r.bdeId || r.bdeName) === String(openBde.key))
                  : rows.filter((r) => String(r.bdeId) === String(currentUser?.id))}
                day={day}
                setDay={setDay}
              />
              <EntryTable rows={visible} showBde={isBoss} onOpen={openDetail} />
            </>
          )}
        </>
      )}

      {/* Row pe click → boss ke liye "handle" panel, BDE ke liye apni entry ka edit */}
      <FormModal
        open={!!detail}
        title={detail?.clientName || 'Lead'}
        subtitle={
          isBoss
            ? `${detail?.bdeName || 'BDE'} submitted this — manage status, assignment and remarks here`
            : (detail?.adminRemark ? `Admin remark: ${detail.adminRemark}` : 'Update your entry')
        }
        fields={isBoss ? adminFields(staffNames) : EDIT_FIELDS}
        initial={detail || {}}
        saveLabel={isBoss ? 'Handle & Save' : 'Update'}
        onSave={handleSave}
        onDelete={isBoss ? handleDelete : undefined}
        onClose={() => setDetail(null)}
      />

      <FormModal
        open={addOpen}
        title="Nayi Lead Entry"
        subtitle="Full details of the lead you spoke with"
        fields={FIELDS}
        initial={{ status: 'Interested', source: 'Cold Call', talkedOn: today() }}
        saveLabel="Save Entry"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />
    </div>
  )
}
