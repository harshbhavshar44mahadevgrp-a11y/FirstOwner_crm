import { createContext, useContext, useEffect, useMemo, useRef, useCallback, useState } from 'react'
import { useCrmCollection } from '../lib/useCrmCollection'
import { apiWork, apiList } from '../lib/crmApi'
import { useAuth } from './Auth'

/*
 * Work-from-home shift for the Sales Portal. The shift IS the attendance:
 * start = check-in (10:10 late rule), end = check-out + wrap-up, 6:00 PM = auto
 * close. All times are stamped by the server (/api/crm/work), never this laptop.
 *
 * While the CRM is open a heartbeat goes every HEARTBEAT_MS and says whether the
 * person used the CRM since the last one. No OS idle detector and no "idle
 * minutes": only 2.5 h without any CRM activity counts as Inactive.
 */
export const HEARTBEAT_MS = 3 * 60 * 1000
export const INACTIVE_MS = 150 * 60 * 1000
const REMIND_AT = 17 * 60 + 45 // 5:45 PM: "shift closes at 6, fill your wrap-up"
const TZ = 'Asia/Kolkata'

/** Office date YYYY-MM-DD (India time, same as the server). */
export const localDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
export const officeMinutes = (d = new Date()) => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).split(':').map(Number)
  return h * 60 + m
}

/* Online / Paused / Inactive / Offline / Ended / Not started: same rule for the person and the board. */
export const openPause = (s) => { const p = (s?.pauses || []).at(-1); return p && !p.to && Date.now() < Date.parse(p.until) ? p : null }
export function sessionStatus(s, now = Date.now()) {
  if (!s) return 'Not started'
  if (s.endAt) return 'Ended'
  if (openPause(s)) return 'Paused'
  if (now - Date.parse(s.lastSeenAt || s.startAt || 0) > HEARTBEAT_MS * 2 + 60000) return 'Offline'
  return now - Date.parse(s.lastActiveAt || s.startAt || 0) > INACTIVE_MS ? 'Inactive' : 'Online'
}

/* Windows / browser notification. Free, works while any CRM tab is open. */
export function desktopNotify(title, body) {
  try {
    if (!('Notification' in window)) return
    if (Notification.permission === 'granted') new Notification(title, { body, icon: `${import.meta.env.BASE_URL}favicon.svg` })
  } catch { /* not supported */ }
}
export const askDesktopNotify = () => {
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission() } catch { /* ignore */ }
}

const Ctx = createContext(null)

export function WorkSessionProvider({ children }) {
  const { currentUser } = useAuth()
  const { rows, setRows, reload } = useCrmCollection('work_sessions')
  // Nothing counts as activity until the person actually uses the CRM after load.
  const lastInput = useRef(0)
  const lastBeat = useRef(Date.now())
  const [remind, setRemind] = useState(false)

  const me = String(currentUser?.id || '')
  const mineAll = useMemo(() => rows.filter((r) => String(r.userId) === me), [rows, me])
  const session = useMemo(() => mineAll.find((r) => r.date === localDay()) || null, [mineAll])
  // Shift that closed itself (6 PM) without a wrap-up, last 7 days.
  const pendingWrap = useMemo(() => {
    const week = localDay(new Date(Date.now() - 7 * 86400000))
    return mineAll.filter((r) => r.endAt && !r.wrap && r.date >= week).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null
  }, [mineAll])

  const upsert = useCallback((row) => {
    if (row?.id) setRows((list) => (list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [row, ...list]))
    return row
  }, [setRows])

  useEffect(() => {
    const mark = () => { lastInput.current = Date.now() }
    const evs = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart']
    evs.forEach((e) => window.addEventListener(e, mark, { passive: true }))
    return () => evs.forEach((e) => window.removeEventListener(e, mark))
  }, [])

  const open = !!session && !session.endAt
  const role = String(currentUser?.role || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'super-admin'

  // Shift alerts (admin alerts, "inactive", "closed at 6") as Windows notifications.
  // Permission is asked on the first click (browsers want a user gesture).
  useEffect(() => {
    if (!me || (!isAdmin && !open)) return
    window.addEventListener('click', askDesktopNotify, { once: true })
    const names = [currentUser?.name, currentUser?.username].map((v) => String(v || '').trim().toLowerCase()).filter(Boolean)
    const seenId = (n) => (n.count ? `${n.id}:${n.count}` : n.id)
    const poll = () => apiList('notifications').then((list) => {
      const seenKey = `fo-shift-seen-${me}`
      const seen = new Set(JSON.parse(localStorage.getItem(seenKey) || '[]'))
      const first = !localStorage.getItem(seenKey)
      const mineNew = list.filter((n) => String(n.kind || '').startsWith('shift-') && !n.read && !seen.has(seenId(n))
        && (names.includes(String(n.forUser || '').trim().toLowerCase()) || (isAdmin && ['admin', role].includes(String(n.forRole || '').toLowerCase()))))
      // grouped rows ("Shift alerts today · 3") keep one id, so pop up the newest item
      if (!first) mineNew.slice(0, 3).forEach((n) => desktopNotify(n.items?.[0]?.title || n.title, n.items?.[0]?.desc || n.desc || ''))
      mineNew.forEach((n) => seen.add(seenId(n)))
      localStorage.setItem(seenKey, JSON.stringify([...seen].slice(-200)))
    }).catch(() => {})
    poll()
    const t = setInterval(poll, 60000)
    return () => { clearInterval(t); window.removeEventListener('click', askDesktopNotify) }
  }, [me, isAdmin, role, open, currentUser])

  // Employees: refresh the shift row every minute, so a restart by the super
  // admin (or an end from another device) shows up without a page reload.
  useEffect(() => {
    if (!me || isAdmin) return
    const t = setInterval(() => reload(), 60000)
    return () => clearInterval(t)
  }, [me, isAdmin, reload])

  // Heartbeat: "CRM open" + "used the CRM since the last beat".
  useEffect(() => {
    if (!open) return
    const beat = () => {
      const active = lastInput.current > lastBeat.current
      lastBeat.current = Date.now()
      apiWork('beat', { userId: me, active }).then((d) => d.row && upsert(d.row)).catch(() => {})
    }
    beat()
    const t = setInterval(beat, HEARTBEAT_MS)
    return () => clearInterval(t)
  }, [open, me, upsert])

  // 5:45 PM reminder (once a day): Windows notification + banner. 6:00 PM: reload to show the auto close.
  useEffect(() => {
    if (!open) { setRemind(false); return }
    const check = () => {
      const m = officeMinutes()
      if (m >= 18 * 60) { reload(); return }
      if (m < REMIND_AT) return
      setRemind(true)
      const key = `fo-shift-remind-${localDay()}`
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, '1')
        desktopNotify('Shift closes at 6:00 PM', 'Fill your wrap-up and end the shift in the Sales Portal.')
      }
    }
    check()
    const t = setInterval(check, 60000)
    return () => clearInterval(t)
  }, [open, reload])

  const start = useCallback(async () => {
    if (session) return session
    askDesktopNotify()
    lastBeat.current = Date.now()
    return upsert((await apiWork('start', { userId: me })).row)
  }, [session, me, upsert])

  const end = useCallback(async (wrap) => upsert((await apiWork('end', { userId: me, wrap })).row), [me, upsert])
  const saveWrap = useCallback(async (id, wrap) => upsert((await apiWork('wrap', { userId: me, id, wrap })).row), [me, upsert])
  // Super admin: re-open someone's shift that was ended by mistake (server checks the role).
  const reopen = useCallback(async (id) => upsert((await apiWork('reopen', { userId: me, id })).row), [me, upsert])
  // One 1-hour pause per day; the super admin is told on pause and on resume.
  const pause = useCallback(async () => upsert((await apiWork('pause', { userId: me })).row), [me, upsert])
  const resume = useCallback(async () => upsert((await apiWork('resume', { userId: me })).row), [me, upsert])

  const value = useMemo(
    () => ({ session, sessions: rows, pendingWrap, remind, start, end, saveWrap, reopen, pause, resume, reload }),
    [session, rows, pendingWrap, remind, start, end, saveWrap, reopen, pause, resume, reload],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useWorkSession = () => useContext(Ctx)
