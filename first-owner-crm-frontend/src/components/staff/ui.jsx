import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { Search, Info, Settings2, CalendarDays } from 'lucide-react'
import { currentMonth } from '../../lib/payroll'

/* ---- Avatar gradients keyed off the name ---- */
const AVATAR_GRADS = [
  'from-indigo-500 to-violet-500',
  'from-cyan-500 to-sky-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
  'from-fuchsia-500 to-purple-500',
]
export const gradFor = (name = '?') =>
  AVATAR_GRADS[(name.charCodeAt(0) || 0) % AVATAR_GRADS.length]

// `photo` mile to asli photo, warna pehle jaisa gradient + pehla akshar.
export function Avatar({ name, sub, photo }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full text-[13px] font-bold text-white shadow-sm ${
        photo ? 'bg-slate-200' : `bg-gradient-to-br ${gradFor(name)}`
      }`}>
        {photo
          ? <img src={photo} alt={name || ''} loading="lazy" className="h-full w-full object-cover"
              onError={(e) => { e.currentTarget.style.display = 'none' }} />
          : (name || '?').charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-bold text-slate-800" title={name}>{name}</p>
        {sub && <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{sub}</span>}
      </div>
    </div>
  )
}

/* ---- Status / label pills ---- */
const PILL = {
  emerald: 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  rose:    'bg-rose-500/12 text-rose-600 ring-rose-500/30',
  amber:   'bg-amber-500/12 text-amber-600 ring-amber-500/30',
  sky:     'bg-sky-500/12 text-sky-600 ring-sky-500/30',
  violet:  'bg-violet-500/12 text-violet-600 ring-violet-500/30',
  slate:   'bg-slate-400/15 text-slate-500 ring-slate-400/30',
  brand:   'bg-brand-500/12 text-brand-700 ring-brand-500/30',
}

export function Pill({ tone = 'slate', children }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 ${PILL[tone] || PILL.slate}`}>
      {children}
    </span>
  )
}

/* Common status → tone maps */
export const activeTone = (s) => (s === 'Active' ? 'emerald' : 'slate')
export const approvalTone = (s) =>
  s === 'Approved' ? 'emerald' : s === 'Rejected' ? 'rose' : s === 'Pending' ? 'amber' : 'slate'
export const attendTone = (s) =>
  ({ Present: 'emerald', Absent: 'rose', 'Half Day': 'amber', Leave: 'violet' }[s] || 'slate')
export const reportTone = (s) => (s === 'Submitted' ? 'emerald' : 'amber')

/* ---- Small ghost / gradient action buttons ---- */
const BTN = {
  brand:    'border border-brand-500/40 bg-brand-500/10 text-brand-600 hover:bg-brand-500/20',
  slate:    'text-slate-600 hover:bg-slate-500/12',
  sky:      'border border-sky-500/40 bg-sky-500/10 text-sky-600 hover:bg-sky-500/20',
  amber:    'border border-amber-500/40 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20',
  emerald:  'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm hover:brightness-110',
  rose:     'bg-gradient-to-r from-rose-500 to-red-500 text-white shadow-sm hover:brightness-110',
  roseSoft: 'border border-rose-500/40 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20',
}

export function ActionBtn({ icon: Icon, label, tone = 'slate', onClick }) {
  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.05 }}
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold transition ${BTN[tone] || BTN.slate}`}
    >
      {Icon && <Icon size={13} />}
      {label}
    </motion.button>
  )
}

/* ---- One settings button per row → popup with the row's actions in a grid.
 * items: [{ icon, label, tone?, onClick, danger? }] — danger items go full width
 * at the bottom. Rendered in a portal so the table's overflow can't clip it. */
const MENU_TONE = {
  brand: 'text-brand-700 hover:bg-brand-500/12',
  sky: 'text-sky-700 hover:bg-sky-500/12',
  slate: 'text-slate-700 hover:bg-slate-500/12',
  rose: 'text-rose-600 bg-rose-500/8 hover:bg-rose-500/15',
}
export function ActionMenu({ items, title = 'Actions' }) {
  const btn = useRef(null)
  const [pos, setPos] = useState(null)
  useEffect(() => {
    if (!pos) return
    const close = () => setPos(null)
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close); window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); window.removeEventListener('keydown', onKey) }
  }, [pos])
  const open = () => {
    const r = btn.current.getBoundingClientRect()
    const W = 288, H = 60 + Math.ceil(items.length / 2) * 46
    setPos({ left: Math.max(8, Math.min(r.right - W, window.innerWidth - W - 8)), top: r.bottom + H + 8 > window.innerHeight ? Math.max(8, r.top - H - 6) : r.bottom + 6, W })
  }
  const run = (fn) => { setPos(null); fn() }
  const normal = items.filter((i) => !i.danger), danger = items.filter((i) => i.danger)
  return (
    <>
      <button ref={btn} type="button" title={title} aria-label={title} aria-haspopup="menu" aria-expanded={!!pos}
        onClick={() => (pos ? setPos(null) : open())}
        className={`grid h-9 w-9 place-items-center rounded-xl border transition ${pos ? 'border-brand-500/50 bg-brand-500/15 text-brand-700' : 'border-slate-300/60 bg-white/60 text-slate-600 hover:bg-white hover:text-slate-900'}`}>
        <Settings2 size={16} />
      </button>
      {pos && createPortal(
        <>
          <div className="fixed inset-0 z-[90]" onClick={() => setPos(null)} />
          <motion.div role="menu" initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.14 }}
            style={{ left: pos.left, top: pos.top, width: pos.W }}
            className="fixed z-[91] rounded-2xl border border-white/70 bg-white/95 p-2 shadow-[0_18px_50px_rgba(30,30,40,0.22)] backdrop-blur">
            <p className="px-2 pb-1.5 pt-0.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{title}</p>
            <div className="grid grid-cols-2 gap-1">
              {normal.map(({ icon: Icon, label, tone = 'slate', onClick }) => (
                <button key={label} role="menuitem" type="button" onClick={() => run(onClick)}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-2.5 text-left text-[12.5px] font-bold leading-tight transition ${MENU_TONE[tone] || MENU_TONE.slate}`}>
                  {Icon && <Icon size={15} className="shrink-0" />}{label}
                </button>
              ))}
            </div>
            {danger.length > 0 && <div className="mt-1.5 space-y-1 border-t border-slate-200/70 pt-1.5">
              {danger.map(({ icon: Icon, label, onClick }) => (
                <button key={label} role="menuitem" type="button" onClick={() => run(onClick)}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2.5 text-[12.5px] font-bold transition ${MENU_TONE.rose}`}>
                  {Icon && <Icon size={15} />}{label}
                </button>
              ))}
            </div>}
          </motion.div>
        </>,
        document.body,
      )}
    </>
  )
}

/* ---- Month picker: every month-wise list starts on the current month ---- */
export function MonthPicker({ value, onChange, label = 'Month' }) {
  const now = currentMonth()
  return (
    <label className="glass flex items-center gap-2 rounded-2xl px-3 py-2.5 text-[12px] font-bold text-slate-600" title={label}>
      <CalendarDays size={16} className="shrink-0 text-brand-500" />
      <input type="month" value={value} max={now} aria-label={label}
        onChange={(e) => onChange(e.target.value || now)}
        className="bg-transparent text-[13px] font-extrabold text-slate-800 focus:outline-none" />
    </label>
  )
}

/* ---- Day picker: daily lists start on today's date; "All" shows the whole month ---- */
export const todayLocal = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
export function DayPicker({ value, onChange, label = 'Date', allLabel = 'All' }) {
  const today = todayLocal()
  return (
    <div className="glass flex items-center gap-2 rounded-2xl px-3 py-2 text-[12px] font-bold text-slate-600" title={label}>
      <CalendarDays size={16} className="shrink-0 text-brand-500" />
      <input type="date" value={value || ''} max={today} aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent text-[13px] font-extrabold text-slate-800 focus:outline-none" />
      <button type="button" onClick={() => onChange(today)}
        className={`rounded-lg px-2 py-1 text-[11.5px] font-bold ${value === today ? 'bg-brand-500/15 text-brand-700' : 'text-brand-600 hover:bg-brand-500/10'}`}>Today</button>
      <button type="button" onClick={() => onChange('')}
        className={`rounded-lg px-2 py-1 text-[11.5px] font-bold ${!value ? 'bg-brand-500/15 text-brand-700' : 'text-slate-500 hover:bg-slate-500/10'}`}>{allLabel}</button>
    </div>
  )
}

/* ---- Toolbar card: title + note + search + add ---- */
export function Toolbar({ title, note, search, setSearch, placeholder, addLabel = '+ Add', onAdd, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="glass-strong glass-sheen depth-1 rounded-3xl p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">{title}</h3>

        <div className="flex flex-col items-stretch gap-2.5 sm:flex-row sm:items-center">
          {children}
          <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
            <Search size={17} className="text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={placeholder}
              className="w-48 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-56"
            />
          </div>
          {onAdd && (
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={onAdd}
              className="shine flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
            >
              {addLabel}
            </motion.button>
          )}
        </div>
      </div>

      {note && (
        <p className="mt-3.5 flex items-start gap-1.5 max-w-4xl text-[12.5px] font-medium text-slate-500">
          <Info size={14} className="mt-0.5 shrink-0 text-brand-500" />
          {note}
        </p>
      )}
    </motion.div>
  )
}
