import { createContext, useContext, useEffect, useMemo, useRef, useCallback } from 'react'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useAuth } from './Auth'

/*
 * Work-from-home day tracking for the Sales Portal.
 *
 * One `work_sessions` row per person per day: startAt / endAt, plus a heartbeat
 * every HEARTBEAT_MS while the CRM is open. The heartbeat records lastSeenAt
 * (CRM open) and lastActiveAt (person actually using the computer) and adds up
 * idle minutes. The team board derives Working / Idle / Offline from these.
 *
 * Idle = Chrome/Edge IdleDetector (no keyboard/mouse anywhere on the laptop, or
 * screen locked) when the person allowed it; otherwise no input inside the CRM tab.
 */
export const HEARTBEAT_MS = 3 * 60 * 1000
export const IDLE_MS = 20 * 60 * 1000
// ponytail: whole-collection JSON writes; 3-min heartbeat keeps write volume low. Move to a real table if the team grows past ~30.

export const localDay = (d = new Date()) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)

/* Working / Idle / Offline / Ended — same rule for the person and the board. */
export function sessionStatus(s, now = Date.now()) {
  if (!s) return 'Not started'
  if (s.endAt) return 'Ended'
  const seen = Date.parse(s.lastSeenAt || s.startAt || 0)
  if (now - seen > HEARTBEAT_MS * 2 + 60000) return 'Offline'
  const active = Date.parse(s.lastActiveAt || s.startAt || 0)
  return now - active > IDLE_MS ? 'Idle' : 'Working'
}

const Ctx = createContext(null)

export function WorkSessionProvider({ children }) {
  const { currentUser } = useAuth()
  const { rows, add, update, reload } = useCrmCollection('work_sessions')
  const lastInput = useRef(Date.now())
  const systemIdle = useRef(null) // null = IdleDetector not running

  const me = String(currentUser?.id || '')
  const session = useMemo(
    () => rows.find((r) => String(r.userId) === me && r.date === localDay()) || null,
    [rows, me]
  )

  // In-tab activity (fallback when IdleDetector isn't available/allowed)
  useEffect(() => {
    const mark = () => { lastInput.current = Date.now() }
    const evs = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart']
    evs.forEach((e) => window.addEventListener(e, mark, { passive: true }))
    return () => evs.forEach((e) => window.removeEventListener(e, mark))
  }, [])

  const startDetector = useCallback(async (ask) => {
    if (!('IdleDetector' in window) || systemIdle.current !== null) return
    try {
      if (ask) {
        if ((await window.IdleDetector.requestPermission()) !== 'granted') return
      } else {
        const p = await navigator.permissions.query({ name: 'idle-detection' })
        if (p.state !== 'granted') return
      }
      const d = new window.IdleDetector()
      d.addEventListener('change', () => {
        systemIdle.current = d.userState === 'idle' || d.screenState === 'locked'
      })
      await d.start({ threshold: 60_000 })
      systemIdle.current = false
    } catch { /* not supported / denied → in-tab fallback */ }
  }, [])

  const open = !!session && !session.endAt
  const sessionRef = useRef(session)
  sessionRef.current = session
  useEffect(() => { if (open) startDetector(false) }, [open, startDetector])

  // Heartbeat
  useEffect(() => {
    if (!open) return
    const beat = () => {
      const s = sessionRef.current
      if (!s || s.endAt) return
      const now = Date.now()
      const idle = systemIdle.current !== null
        ? systemIdle.current
        : now - lastInput.current > 5 * 60 * 1000
      const patch = { lastSeenAt: new Date(now).toISOString() }
      if (idle) patch.idleMin = (Number(s.idleMin) || 0) + Math.round(HEARTBEAT_MS / 60000)
      else patch.lastActiveAt = patch.lastSeenAt
      update(s.id, patch).catch(() => {})
    }
    beat()
    const t = setInterval(beat, HEARTBEAT_MS)
    return () => clearInterval(t)
  }, [open, session?.id, update])

  const start = useCallback(async () => {
    if (session) return session
    // Ask for idle permission inside the click (needs the user gesture), but never
    // wait on it: an ignored permission prompt must not block the shift start.
    startDetector(true)
    const now = new Date().toISOString()
    return add({
      sourceId: `work:${me}:${localDay()}`, // server returns the existing row instead of a duplicate (2 tabs)
      userId: me,
      name: currentUser?.name || currentUser?.username || 'User',
      date: localDay(),
      startAt: now,
      lastSeenAt: now,
      lastActiveAt: now,
      idleMin: 0,
    })
  }, [session, startDetector, add, me, currentUser])

  const end = useCallback(async () => {
    if (!session || session.endAt) return
    return update(session.id, { endAt: new Date().toISOString(), lastSeenAt: new Date().toISOString() })
  }, [session, update])

  const value = useMemo(() => ({ session, sessions: rows, start, end, reload }), [session, rows, start, end, reload])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useWorkSession = () => useContext(Ctx)
