import { useState, useMemo, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  RefreshCw, Download, Search, Bell, CornerDownLeft, X, CheckCheck,
  HandCoins, UserPlus, ShieldAlert, AlertTriangle, Star, Film,
} from 'lucide-react'
import { useCrmUI } from '../context/CrmUI'
import { useAuth } from '../context/Auth'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useSalesLeads } from '../lib/salesLeads'
import { searchAll } from '../lib/globalSearch'

// Needs action: the server marks it (action: true). Older rows have no flag,
// so their titles decide.
const ACTION_TITLE = /approval needed|request|task submitted|new claim|new task assigned|needs rework|today's follow-ups/i
const isAction = (n) => (n.action !== undefined ? !!n.action : ACTION_TITLE.test(String(n.title || '')))

// "2 ghante pehle" jaisa relative time — server notifications me createdAt hota hai
const timeAgo = (iso) => {
  if (!iso) return ''
  const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (sec < 60) return 'just now'
  if (sec < 3600) return `${Math.floor(sec / 60)} min ago`
  if (sec < 86400) return `${Math.floor(sec / 3600)} hr ago`
  const d = Math.floor(sec / 86400)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

const NOTIF_META = {
  payment:  { icon: HandCoins,      tint: 'text-emerald-600 bg-emerald-500/12' },
  lead:     { icon: UserPlus,       tint: 'text-sky-600 bg-sky-500/12' },
  approval: { icon: ShieldAlert,    tint: 'text-amber-600 bg-amber-500/12' },
  feedback: { icon: Star,           tint: 'text-violet-600 bg-violet-500/12' },
  system:   { icon: AlertTriangle,  tint: 'text-rose-600 bg-rose-500/12' },
}

const ACCENT = {
  brand:   'bg-brand-500/12 text-brand-700',
  sky:     'bg-sky-500/12 text-sky-600',
  indigo:  'bg-indigo-500/12 text-indigo-600',
  violet:  'bg-violet-500/12 text-violet-600',
  cyan:    'bg-cyan-500/12 text-cyan-700',
  emerald: 'bg-emerald-500/12 text-emerald-600',
  amber:   'bg-amber-500/12 text-amber-600',
  rose:    'bg-rose-500/12 text-rose-600',
  fuchsia: 'bg-fuchsia-500/12 text-fuchsia-600',
}

export default function Topbar({ onRefresh, refreshing, onNavigate, onPlayIntro, mobileMenuOpen, setMobileMenuOpen }) {
  const { runExport, toast } = useCrmUI()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [idx, setIdx] = useState(0)
  const [typing, setTyping] = useState(false)
  const inputRef = useRef(null)
  const blurTimer = useRef(null)

  // Global search ke saare datasets — ek baar mount pe load, phir memory me.
  const { rows: leadRows } = useSalesLeads()
  const { rows: customerRows } = useCrmCollection('customers')
  const { rows: registrationRows } = useCrmCollection('customer_registrations')
  const { rows: specialFormRows } = useCrmCollection('special_groups')
  const { rows: staffRows } = useCrmCollection('staff')
  const { rows: expenseCategoryRows } = useCrmCollection('expense_categories')

  const datasets = useMemo(() => ({
    leads: leadRows, customers: customerRows,
    registrations: registrationRows, specialForms: specialFormRows,
    employees: staffRows,
    expenseCategories: expenseCategoryRows,
  }), [leadRows, customerRows, registrationRows,
       specialFormRows, staffRows, expenseCategoryRows])

  const results = useMemo(() => searchAll(q, datasets), [q, datasets])
  const showDropdown = open && q.trim().length > 0

  // Notifications — server-backed, taaki read/unread har device pe same rahe.
  const { currentUser } = useAuth()
  const { rows: allNotifs, update: updateNotif, reload: reloadNotifs } = useCrmCollection('notifications')
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifTab, setNotifTab] = useState('action')

  // Har ~45s me nayi notifications check hoti hain (create hote hi server pe
  // ban jaati hain — ye sirf unhe screen tak laata hai).
  useEffect(() => {
    const t = setInterval(() => reloadNotifs(), 45000)
    return () => clearInterval(t)
  }, [reloadNotifs])

  // Sirf apni notifications: forUser = mera naam/username, forRole = mera role
  // ('admin' role super-admin ko bhi milta hai), dono khaali = sabke liye.
  const notifs = useMemo(() => {
    const meName = String(currentUser?.name || '').trim().toLowerCase()
    const meUser = String(currentUser?.username || '').trim().toLowerCase()
    const meRole = String(currentUser?.role || '').trim().toLowerCase()
    return allNotifs
      .filter((n) => {
        const u = String(n.forUser || '').trim().toLowerCase()
        const r = String(n.forRole || '').trim().toLowerCase()
        if (u) return u === meName || u === meUser
        if (r === 'admin') return meRole === 'admin' || meRole === 'super-admin'
        if (r) return r === meRole
        return true
      })
      // the daily admin summaries now live on the dashboard ("Today at a glance")
      .filter((n) => n.kind !== 'followup-admin' && n.kind !== 'owner-digest')
      .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
      .slice(0, 60)
  }, [allNotifs, currentUser])

  // Bell badge = only things someone must act on. Everything else is an update.
  const actions = notifs.filter(isAction)
  const updates = notifs.filter((n) => !isAction(n))
  const unread = actions.filter((n) => !n.read).length
  const unreadUpdates = updates.filter((n) => !n.read).length
  const shown = notifTab === 'action' ? actions : updates

  const openNotif = (n) => {
    if (!n.read) updateNotif(n.id, { read: true }).catch(() => {})
    setNotifOpen(false)
    if (n.kind === 'shift-wrap') sessionStorage.setItem('fo-portal-section', 'wrapups')
    if (n.page) onNavigate?.(n.page)
    toast(`Opened: ${n.title}`, 'info')
  }
  const markAllRead = () => {
    shown.filter((n) => !n.read).forEach((n) => updateNotif(n.id, { read: true }).catch(() => {}))
    toast('Marked as read', 'success')
  }

  useEffect(() => { setIdx(0) }, [q])

  // Ctrl / Cmd + K focuses the palette
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (r) => {
    if (!r) return
    onNavigate?.(r.page)
    setQ('')
    setOpen(false)
    inputRef.current?.blur()
    toast(`Opened ${r.type}: ${r.title}`, 'info')
  }

  const onKeyDown = (e) => {
    if (!showDropdown || results.length === 0) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => (i + 1) % results.length) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => (i - 1 + results.length) % results.length) }
    else if (e.key === 'Enter') { e.preventDefault(); go(results[idx]) }
    else if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur() }
  }

  const handleRefresh = () => {
    onRefresh?.()
    toast('Data refreshed', 'success')
  }

  return (
    <motion.header
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      // z-30 (above the sidebar's z-20): both used to be z-20, so with .glass
      // creating its own stacking context via backdrop-filter, DOM order decided
      // who won and the sidebar could paint over the topbar's controls.
      className="sticky top-0 z-30 flex items-center gap-3 px-6 pt-4 pb-2"
    >
      {/* Hamburger Menu (Mobile Only) */}
      <button
        className="lg:hidden glass grid h-[42px] w-[42px] place-items-center rounded-2xl text-slate-500 hover:text-slate-800"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>
        </svg>
      </button>

      {/* Search / command palette */}
      <div className="relative flex-1">
        <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
          <Search size={17} className="text-slate-400" />
          <input
            ref={inputRef}
            type="search"
            name="q"
            autoComplete="off"
            // Chrome ka password manager is box me saved password bhar deta tha —
            // readOnly field ko wo nahi chhoota; user click kare tab hi khulta hai.
            readOnly={!typing}
            data-lpignore="true"
            data-1p-ignore
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            value={q}
            onChange={(e) => { setQ(e.target.value); setOpen(true) }}
            onFocus={() => { setTyping(true); setOpen(true) }}
            onBlur={() => { blurTimer.current = setTimeout(() => setOpen(false), 150) }}
            onKeyDown={onKeyDown}
            placeholder="Search customers, leads, employees…"
            className="w-full bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
          {q ? (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { setQ(''); inputRef.current?.focus() }}
              className="grid h-5 w-5 place-items-center rounded-md text-slate-400 hover:bg-slate-500/10 hover:text-slate-600"
            >
              <X size={13} />
            </button>
          ) : (
            <kbd className="hidden rounded-md border border-slate-300/70 bg-white/60 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 sm:block">
              Ctrl K
            </kbd>
          )}
        </div>

        {/* Results dropdown */}
        <AnimatePresence>
          {showDropdown && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="glass-strong depth-3 absolute left-0 right-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl"
              onMouseDown={() => clearTimeout(blurTimer.current)}
            >
              {results.length > 0 ? (
                <>
                  <div className="border-b border-white/50 px-4 py-2 text-[10.5px] font-bold uppercase tracking-wide text-slate-400">
                    {results.length} result{results.length === 1 ? '' : 's'}
                  </div>
                  <div className="scroll-area max-h-[52vh] overflow-y-auto p-1.5">
                    {results.map((r, i) => (
                      <button
                        key={r.id}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setIdx(i)}
                        onClick={() => go(r)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          i === idx ? 'bg-brand-500/12' : 'hover:bg-white/60'
                        }`}
                      >
                        <span className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold ${ACCENT[r.accent] || ACCENT.brand}`}>
                          {r.type}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-bold text-slate-800">{r.title}</span>
                          {r.subtitle && <span className="block truncate text-[11.5px] font-medium text-slate-500">{r.subtitle}</span>}
                        </span>
                        {i === idx && <CornerDownLeft size={14} className="shrink-0 text-slate-400" />}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="px-4 py-6 text-center">
                  <p className="text-[13px] font-bold text-slate-600">No matches for “{q}”</p>
                  <p className="mt-0.5 text-[11.5px] text-slate-400">Try a name, mobile, service or reg no.</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Notifications */}
      <div className="relative">
        <button
          onClick={() => setNotifOpen((o) => !o)}
          className="glass shine relative grid h-11 w-11 place-items-center rounded-2xl text-slate-500 hover:text-brand-600 transition-colors"
        >
          <Bell size={18} />
          {unread > 0 && (
            // Sits INSIDE the button bounds. Pulling it outside (-top-1/-right-1)
            // pushed it past the sticky header's padding, where it collided with
            // the row above and got clipped by the layout's overflow-hidden.
            <span className="absolute right-0.5 top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold leading-none text-white ring-2 ring-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>

        <AnimatePresence>
          {notifOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98 }}
                transition={{ duration: 0.16 }}
                className="glass-strong depth-3 absolute right-0 top-[calc(100%+8px)] z-50 w-[340px] overflow-hidden rounded-2xl"
              >
                <div className="flex items-center justify-between border-b border-white/50 px-4 py-3">
                  <div className="flex gap-1 rounded-xl bg-slate-500/10 p-0.5">
                    {[['action', 'Needs action', unread], ['updates', 'Updates', unreadUpdates]].map(([id, label, c]) => (
                      <button
                        key={id}
                        onClick={() => setNotifTab(id)}
                        className={`rounded-lg px-2.5 py-1 text-[12px] font-bold transition ${notifTab === id ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                      >
                        {label}{c > 0 && <span className={`ml-1 ${id === 'action' ? 'text-rose-500' : 'text-slate-400'}`}>{c}</span>}
                      </button>
                    ))}
                  </div>
                  {shown.some((n) => !n.read) && (
                    <button onClick={markAllRead} className="flex items-center gap-1 text-[11.5px] font-bold text-brand-600 hover:underline">
                      <CheckCheck size={13} /> Mark all read
                    </button>
                  )}
                </div>
                <div className="scroll-area max-h-[60vh] overflow-y-auto p-1.5">
                  {shown.length === 0 && (
                    <div className="px-4 py-8 text-center">
                      <p className="text-[13px] font-bold text-slate-600">{notifTab === 'action' ? 'Nothing needs you right now' : 'No updates'}</p>
                      <p className="mt-0.5 text-[11.5px] text-slate-400">{notifTab === 'action' ? 'Requests and approvals will appear here.' : 'New leads, shift alerts and wrap-ups collect here.'}</p>
                    </div>
                  )}
                  {shown.map((n) => {
                    const m = NOTIF_META[n.type] || NOTIF_META.system
                    const Icon = m.icon
                    return (
                      <button
                        key={n.id}
                        onClick={() => openNotif(n)}
                        className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/60 ${n.read ? '' : 'bg-brand-500/[0.06]'}`}
                      >
                        <div className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${m.tint}`}><Icon size={15} /></div>
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-slate-800">
                            {n.title}
                            {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                          </p>
                          <p className="truncate text-[11.5px] font-medium text-slate-500">{n.desc}</p>
                          <p className="mt-0.5 text-[10.5px] font-semibold text-slate-400">{n.time || timeAgo(n.updatedAt || n.createdAt)}</p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Refresh */}
      <motion.button
        whileTap={{ scale: 0.94 }}
        onClick={handleRefresh}
        className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
      >
        <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
        Refresh
      </motion.button>

      {/* Export */}
      <motion.button
        whileTap={{ scale: 0.94 }}
        whileHover={{ y: -1 }}
        onClick={runExport}
        className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
        style={{ boxShadow: '0 10px 28px rgba(44,98,65,0.4)' }}
      >
        <Download size={16} />
        Export CSV
      </motion.button>
    </motion.header>
  )
}
