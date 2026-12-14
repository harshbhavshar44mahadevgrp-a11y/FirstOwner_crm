// ─────────────────────────────────────────────────────────────────────────────
// DailyUpdateView.jsx — DAILY WORK UPDATE (12:40 PM / 6:40 PM)  [NEW]
//
// Staff Management → "Daily Update" tab.
//
//   EMPLOYEE  → do card dikhte hain (Afternoon 12:40 PM, Evening 6:40 PM).
//               Har card me apna kaam likh kar submit karta hai. Due time ke
//               baad diya to "Late" mark hota hai (time SERVER se aata hai,
//               isliye system clock badal kar bacha nahi ja sakta).
//   ADMIN     → poori team ke updates, date filter, aur Approve / Rework
//               (note ke saath). Aaj kisne update nahi diya wo bhi dikhta hai.
//
// Rule/time config: src/lib/employeeRules.js
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  ClipboardCheck, Clock, AlertTriangle, BadgeCheck, CalendarDays, Eye,
  Send, RotateCcw, Check, Sun, Moon, MessageSquare, UserX,
} from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import DetailModal from './DetailModal'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn, DayPicker } from './ui'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useCrmUI } from '../../context/CrmUI'
import { useOwnScope } from '../../lib/useOwnScope'
import { useAuth } from '../../context/Auth'
import { isSalesRole } from '../../data/roles'
import { exportCSV } from '../../lib/exportCSV'
import {
  UPDATE_SLOTS, slotLabel, todayISO, nowHM, timeLabel,
  hmFromISO, isUpdateLate, slotState,
} from '../../lib/employeeRules'

const GRID = 'grid-cols-[1.4fr_0.85fr_1fr_0.8fr_0.8fr_0.9fr_0.9fr]'

const SLOT_ICON = { afternoon: Sun, evening: Moon }

/* Employee ka submit form — kaam, ghante aur koi rukawat */
const UPDATE_FIELDS = [
  { key: 'work', label: 'Work done today', type: 'textarea', full: true,
    placeholder: 'List point-wise — client / task / progress…' },
  { key: 'hours', label: 'Hours spent', type: 'number' },
  { key: 'blockers', label: 'Blockers / help needed', type: 'text' },
]

/* Admin ka review form */
const REVIEW_FIELDS = [
  { key: 'review', label: 'Decision', type: 'select', options: ['Approved', 'Rework', 'Pending'] },
  { key: 'reviewNote', label: 'Note (visible to employee)', type: 'textarea', full: true,
    placeholder: 'What is good / what needs rework…' },
]

const EXPORT_COLS = [
  { key: 'emp', label: 'Employee' },
  { key: 'date', label: 'Date' },
  { key: 'slot', label: 'Slot' },
  { key: 'submittedTime', label: 'Submitted At' },
  { key: 'lateText', label: 'On Time / Late' },
  { key: 'work', label: 'Work Update' },
  { key: 'hours', label: 'Hours' },
  { key: 'blockers', label: 'Blockers' },
  { key: 'review', label: 'Admin Review' },
  { key: 'reviewNote', label: 'Admin Note' },
]

const reviewTone = (v) => (v === 'Approved' ? 'emerald' : v === 'Rework' ? 'rose' : 'amber')

export default function DailyUpdateView() {
  const { toast, setExporter } = useCrmUI()
  const { rows: allRows, add, update } = useCrmCollection('daily_updates')
  const { users, currentUser, inMyTeam, subRole } = useAuth()
  // Salespeople: the Sales Portal wrap-up already sends the evening update.
  const wrapFillsEvening = isSalesRole(subRole)
  const scope = useOwnScope()
  const isEmployee = scope.isOwnOnly

  const [search, setSearch] = useState('')
  const [date, setDate] = useState(todayISO())        // admin ka date filter
  const [submitFor, setSubmitFor] = useState(null)    // { slot, row? }
  const [reviewRow, setReviewRow] = useState(null)
  const [detail, setDetail] = useState(null)

  // Employee ko sirf apni rows (useOwnScope `emp` field se match karta hai)
  const mine = useMemo(() => scope(allRows), [scope, allRows])

  // Har row par derived fields — late server ke createdAt se nikalta hai
  const data = useMemo(() => mine.map((r) => {
    const late = isUpdateLate(r)
    return {
      ...r,
      late,
      lateText: late ? 'Late' : 'On Time',
      submittedTime: r.submittedTime || hmFromISO(r.createdAt),
      review: r.review || 'Pending',
    }
  }), [mine])

  // Aaj ke apne updates (employee ke do card iske hisaab se status dikhate hain)
  const todayMine = useMemo(() => {
    const me = String(currentUser?.name || '').trim().toLowerCase()
    return data.filter((r) => r.date === todayISO()
      && (!isEmployee ? String(r.emp || '').trim().toLowerCase() === me : true))
  }, [data, currentUser, isEmployee])

  const rowFor = (slotId) => todayMine.find((r) => r.slot === slotId) || null

  /* ---- table rows: employee → apni saari, admin → chuni hui date ki ---- */
  const rows = useMemo(() => {
    let list = date ? data.filter((r) => r.date === date) : data
    const q = search.trim().toLowerCase()
    if (q) list = list.filter((r) =>
      `${r.emp} ${r.date} ${slotLabel(r.slot)} ${r.work || ''} ${r.review}`.toLowerCase().includes(q))
    return list
  }, [data, isEmployee, date, search])

  const cards = useMemo(() => {
    const scoped = isEmployee ? data.filter((r) => r.date === todayISO()) : data.filter((r) => r.date === date)
    return [
      { id: 'total',    label: isEmployee ? "Today's Updates" : 'Updates (this day)', value: scoped.length,
        icon: ClipboardCheck, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'ontime',   label: 'On Time',  value: scoped.filter((r) => !r.late).length,
        icon: BadgeCheck, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.32)' },
      { id: 'late',     label: 'Late',     value: scoped.filter((r) => r.late).length,
        icon: Clock, grad: 'from-amber-500 to-orange-500', glow: 'rgba(179,154,99,0.32)' },
      { id: 'pending',  label: 'Review Pending', value: scoped.filter((r) => r.review === 'Pending').length,
        icon: AlertTriangle, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.32)' },
    ]
  }, [data, isEmployee, date])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-daily-updates', rows, EXPORT_COLS))
  }, [rows, setExporter])

  /* ---- Admin: is din kis employee ne update nahi diya ---- */
  const missing = useMemo(() => {
    if (isEmployee) return []
    const emps = (users || []).filter((u) => u.role === 'employee' && u.status === 'Active' && inMyTeam(u))
    return emps.map((u) => {
      const done = UPDATE_SLOTS.filter((s) =>
        data.some((r) => r.date === date && r.slot === s.id
          && String(r.emp || '').trim().toLowerCase() === String(u.name).trim().toLowerCase()))
      return { name: u.name, doneCount: done.length }
    }).filter((x) => x.doneCount < UPDATE_SLOTS.length)
  }, [users, data, date, isEmployee, inMyTeam])

  /* ---- save / update ---- */
  const saveUpdate = async (v) => {
    const slot = submitFor?.slot
    const existing = submitFor?.row
    if (!String(v.work || '').trim()) return toast('Please write your work update first', 'error')
    try {
      const payload = {
        work: String(v.work).trim(),
        hours: Number(v.hours) || 0,
        blockers: String(v.blockers || '').trim(),
      }
      if (existing) {
        // Dobara likha to wahi row update hoti hai — createdAt (aur isliye
        // late/on-time) waisa ka waisa rehta hai.
        await update(existing.id, { ...payload, editedAt: new Date().toISOString() })
        toast('Update saved', 'success')
      } else {
        // Date, time and late/on-time are stamped by the SERVER. If this slot
        // was already sent today the server returns that row instead of a second one.
        const saved = await add({
          ...payload,
          emp: currentUser?.name || '',
          empId: currentUser?.id || '',
          slot: slot.id,
          due: slot.due,
          review: 'Pending',
          reviewNote: '',
        })
        toast(saved?.late ? `${slot.label} submitted (marked Late)` : `${slot.label} submitted`, saved?.late ? 'warn' : 'success')
      }
      setSubmitFor(null)
    } catch (e) { toast(e.message, 'error') }
  }

  const saveReview = async (v) => {
    try {
      await update(reviewRow.id, {
        review: v.review || 'Pending',
        reviewNote: String(v.reviewNote || '').trim(),
        reviewedBy: currentUser?.name || '',
        reviewedAt: new Date().toISOString(),
      })
      setReviewRow(null)
      toast('Review saved', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const openView = (r) => setDetail({
    title: 'Daily Work Update', subtitle: `${r.emp} • ${r.date} • ${slotLabel(r.slot)}`, name: r.emp,
    items: [
      { label: 'Slot', value: `${slotLabel(r.slot)} (due ${timeLabel(r.due)})` },
      { label: 'Submitted At', value: `${r.submittedTime || '—'} ${r.late ? '(Late)' : '(On Time)'}` },
      { label: 'Work Update', value: r.work || '—', full: true },
      { label: 'Hours', value: r.hours ? `${r.hours} h` : '—' },
      { label: 'Blockers', value: r.blockers || '—' },
      { label: 'Admin Review', value: r.review },
      { label: 'Admin Note', value: r.reviewNote || '—', full: true },
      { label: 'Reviewed By', value: r.reviewedBy || '—' },
    ],
  })

  const columns = [
    { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp} sub={slotLabel(r.slot)} /> },
    { key: 'date', label: 'Date', render: (r) => (
        <span className="flex items-center gap-1.5 text-slate-500">
          <CalendarDays size={12} className="text-slate-400" />
          <span className="tnum text-[12px] font-semibold">{r.date}</span>
        </span>
      ) },
    { key: 'work', label: 'Work Update', render: (r) => (
        <span className="truncate text-[12.5px] font-semibold text-slate-700" title={r.work}>{r.work || '—'}</span>
      ) },
    { key: 'submittedTime', label: 'Submitted', align: 'center', render: (r) => (
        <span className="tnum text-[12.5px] font-semibold text-slate-600">{r.submittedTime || '—'}</span>
      ) },
    { key: 'late', label: 'On Time', align: 'center', render: (r) => (
        <Pill tone={r.late ? 'amber' : 'emerald'}>{r.late ? 'Late' : 'On Time'}</Pill>
      ) },
    { key: 'review', label: 'Admin Review', render: (r) => <Pill tone={reviewTone(r.review)}>{r.review}</Pill> },
    { key: 'action', label: 'Action', align: 'right', render: (r) => (
        <div className="flex justify-end gap-1">
          <ActionBtn icon={Eye} label="View" tone="brand" onClick={() => openView(r)} />
          {/* Review sirf admin / super-admin kar sakta hai */}
          {!isEmployee && <ActionBtn icon={Check} label="Review" tone="emerald" onClick={() => setReviewRow(r)} />}
        </div>
      ) },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />

      {/* ── EMPLOYEE: aaj ke do slot card ─────────────────────────────────── */}
      {isEmployee && (
        <div className="grid gap-4 sm:grid-cols-2">
          {UPDATE_SLOTS.map((slot, i) => {
            const row = rowFor(slot.id)
            const state = slotState(slot, row, nowHM())
            const Icon = SLOT_ICON[slot.id] || Clock
            const tone = {
              submitted:        { ring: 'ring-emerald-500/30', bg: 'bg-emerald-500/10', text: 'text-emerald-600', label: 'Submitted • On Time' },
              'late-submitted': { ring: 'ring-amber-500/30',   bg: 'bg-amber-500/10',   text: 'text-amber-600',   label: 'Submitted • Late' },
              overdue:          { ring: 'ring-rose-500/30',    bg: 'bg-rose-500/10',    text: 'text-rose-600',    label: 'Time passed — submit now (will be marked Late)' },
              open:             { ring: 'ring-brand-500/25',   bg: 'bg-brand-500/8',    text: 'text-brand-600',   label: 'On time' },
            }[state]

            return (
              <motion.div key={slot.id}
                initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: i * 0.07 }}
                className={`glass-strong glass-sheen depth-1 rounded-3xl p-5 ring-1 ${tone.ring}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
                      <Icon size={20} strokeWidth={2.1} />
                    </div>
                    <div>
                      <p className="text-[14.5px] font-extrabold tracking-tight text-slate-800">{slot.label}</p>
                      <p className="text-[11.5px] font-semibold text-slate-500">
                        Due by {timeLabel(slot.due)}
                      </p>
                    </div>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold ${tone.bg} ${tone.text}`}>
                    {row ? (row.late ? 'LATE' : 'ON TIME') : state === 'overdue' ? 'OVERDUE' : 'PENDING'}
                  </span>
                </div>

                <p className={`mt-3 text-[12px] font-semibold ${tone.text}`}>{tone.label}</p>
                <p className="mt-1 text-[11.5px] font-medium text-slate-500">{slot.hint}</p>

                {row && (
                  <div className="mt-3 rounded-2xl border border-slate-200/70 bg-white/50 p-3">
                    <p className="line-clamp-3 text-[12.5px] font-semibold text-slate-700">{row.work}</p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                      <Clock size={11} /> {row.submittedTime}
                      {row.hours ? ` • ${row.hours} h` : ''}
                      {' • '}Review: <span className={`font-bold ${row.review === 'Approved' ? 'text-emerald-600' : row.review === 'Rework' ? 'text-rose-600' : 'text-amber-600'}`}>{row.review}</span>
                    </p>
                    {row.reviewNote && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-brand-500/8 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-600">
                        <MessageSquare size={12} className="mt-0.5 shrink-0 text-brand-500" />
                        <span><b className="text-slate-700">Admin:</b> {row.reviewNote}</span>
                      </p>
                    )}
                  </div>
                )}

                {wrapFillsEvening && slot.id === 'evening' ? (
                  <p className="mt-4 rounded-2xl bg-sky-500/10 px-4 py-2.5 text-center text-[12px] font-semibold text-sky-700">
                    {row ? 'Sent from your Sales Portal wrap-up.' : 'Sent automatically when you end your shift with a wrap-up in the Sales Portal.'}
                  </p>
                ) : (
                <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
                  onClick={() => setSubmitFor({ slot, row })}
                  className={`shine mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-[13px] font-bold text-white shadow-lg ${
                    row ? 'bg-gradient-to-r from-slate-500 to-slate-600' : 'bg-gradient-to-r from-emerald-500 to-teal-500'}`}>
                  {row ? <><RotateCcw size={15} /> Edit Update</> : <><Send size={15} /> Submit Update</>}
                </motion.button>
                )}
              </motion.div>
            )
          })}
        </div>
      )}

      {/* ── ADMIN: date filter + jinhone update nahi diya ─────────────────── */}
      {!isEmployee && (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="glass-strong glass-sheen depth-1 flex flex-col gap-3 rounded-3xl p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <CalendarDays size={17} className="text-brand-500" />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="field rounded-xl px-3 py-2 text-[13px] font-bold text-slate-700 focus:outline-none" />
            <button onClick={() => setDate(todayISO())}
              className="glass rounded-xl px-3 py-2 text-[12px] font-bold text-brand-600">Today</button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {missing.length ? (
              <>
                <span className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-rose-500">
                  <UserX size={13} /> Update pending
                </span>
                {missing.map((m) => (
                  <span key={m.name} className="rounded-full bg-rose-500/10 px-2.5 py-1 text-[11.5px] font-bold text-rose-600 ring-1 ring-rose-500/25">
                    {m.name} <span className="font-medium opacity-70">({m.doneCount}/{UPDATE_SLOTS.length})</span>
                  </span>
                ))}
              </>
            ) : (
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1.5 text-[11.5px] font-bold text-emerald-600 ring-1 ring-emerald-500/25">
                <BadgeCheck size={13} /> Sabne dono update de diye
              </span>
            )}
          </div>
        </motion.div>
      )}

      <Toolbar
        title={isEmployee ? 'Mere Daily Updates' : 'Team Daily Updates'}
        search={search}
        setSearch={setSearch}
        placeholder="Search updates…"
        addLabel={isEmployee ? "+ Today's Update" : '⬇ Export CSV'}
        {...(isEmployee ? { children: <DayPicker value={date} onChange={setDate} label="Update date" allLabel="All" /> } : {})}
        onAdd={isEmployee
          // Jo slot abhi baaki hai wahi khulta hai (dono ho gaye to aakhri edit)
          ? () => {
              const own = UPDATE_SLOTS.filter((s) => !(wrapFillsEvening && s.id === 'evening'))
              const next = own.find((s) => !rowFor(s.id)) || own[own.length - 1]
              setSubmitFor({ slot: next, row: rowFor(next.id) })
            }
          : () => exportCSV('first-owner-daily-updates', rows, EXPORT_COLS)}
        note={`Employees submit 2 updates a day — by ${timeLabel(UPDATE_SLOTS[0].due)} and ${timeLabel(UPDATE_SLOTS[1].due)}. Updates after the due time are marked "Late" (server time). Admin can Approve or send each update for Rework.`}
      />

      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1080}
        emptyText={isEmployee ? 'No updates submitted yet' : 'No updates for this day'} />

      {/* Employee ka submit / edit form */}
      <FormModal
        open={!!submitFor}
        title={submitFor?.row ? `${submitFor?.slot?.label} — Edit` : `${submitFor?.slot?.label || 'Daily Update'} Submit`}
        subtitle={submitFor?.slot ? `Due by ${timeLabel(submitFor.slot.due)} • ${submitFor.slot.hint}` : ''}
        fields={UPDATE_FIELDS}
        initial={submitFor?.row
          ? { work: submitFor.row.work, hours: submitFor.row.hours, blockers: submitFor.row.blockers }
          : {}}
        saveLabel={submitFor?.row ? 'Save Changes' : 'Submit Update'}
        onSave={saveUpdate}
        onClose={() => setSubmitFor(null)}
      />

      {/* Admin ka review form */}
      <FormModal
        open={!!reviewRow}
        title="Review Daily Update"
        subtitle={reviewRow ? `${reviewRow.emp} • ${reviewRow.date} • ${slotLabel(reviewRow.slot)}` : ''}
        fields={REVIEW_FIELDS}
        initial={reviewRow ? { review: reviewRow.review, reviewNote: reviewRow.reviewNote || '' } : {}}
        saveLabel="Save Review"
        onSave={saveReview}
        onClose={() => setReviewRow(null)}
      />

      <DetailModal open={!!detail} {...(detail || {})} onClose={() => setDetail(null)} />
    </motion.div>
  )
}
