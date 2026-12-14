// ─────────────────────────────────────────────────────────────────────────────
// FollowUpReminder.jsx — lead ka follow-up time aate hi screen par pop-up.
//
// Employee lead me Follow-up Date + Meeting Time set karta hai. Us waqt tak
// koi usse yaad nahi dilata tha — CRM khol kar khud dekhna padta tha. Ab jaise
// hi wo time aata hai, jis bande ki lead hai USI ki screen par ye pop-up aa
// jata hai: naam, number, service, aur seedha Call / WhatsApp ka button.
//
//   • Har 30 second me check hota hai (page khula ho to).
//   • Ek lead ka reminder ek hi baar — dismiss karne par uski chhoti si nishani
//     localStorage me reh jaati hai, isliye refresh se dobara nahi kudta.
//   • Reminder sirf usko jiski lead hai (leadBy / assignedTo) — admin ko poori
//     team ke pop-up nahi aate, warna unka din pop-up me hi nikal jata.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'motion/react'
import { BellRing, Phone, MessageCircle, X, Clock } from 'lucide-react'
import { useAuth } from '../../context/Auth'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useSalesLeads } from '../../lib/salesLeads'

const CHECK_MS = 30000
const SEEN_KEY = 'fo_followup_seen'

const norm = (v) => String(v || '').trim().toLowerCase()

const todayISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const nowHM = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Lead ki date kai formats me aa sakti hai (2026-09-12 / 12-09-2026) — dono se
// YYYY-MM-DD banao, warna reminder kabhi trigger hi nahi hoga.
const toISO = (v) => {
  const s = String(v || '').trim()
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return ''
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const loadSeen = () => {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') } catch { return {} }
}

const markSeen = (id) => {
  try {
    const seen = loadSeen()
    const today = todayISO()
    seen[id] = today
    // Purane din ki nishaniyan saaf — localStorage bhar na jaye.
    Object.keys(seen).forEach((k) => { if (seen[k] !== today) delete seen[k] })
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
  } catch { /* private mode — reminder phir se aa jayega, koi baat nahi */ }
}

const CLOSED = ['won', 'lost', 'closed', 'dropped']

export default function FollowUpReminder() {
  const { currentUser } = useAuth()
  const { rows: leads = [], reload } = useSalesLeads()
  const [tick, setTick] = useState(0)
  const [dismissed, setDismissed] = useState(() => loadSeen())

  // Har 30s: ghadi aage badhao aur leads dubara le aao (dusre device se banayi
  // hui lead ka reminder bhi yahin aa jaye).
  useEffect(() => {
    const t = setInterval(() => {
      setTick((n) => n + 1)
      reload?.()
    }, CHECK_MS)
    return () => clearInterval(t)
  }, [reload])

  const due = useMemo(() => {
    const me = [currentUser?.name, currentUser?.username].filter(Boolean).map(norm)
    if (!me.length) return []
    const today = todayISO()
    const now = nowHM()

    return leads.filter((l) => {
      if (!l?.id || dismissed[l.id]) return false
      // Band ho chuki lead ka reminder bekaar hai.
      if (CLOSED.includes(norm(l.status)) || l.stage === 'converted' || l.stage === 'lost') return false

      const mine = [l.leadBy, l.assignedTo, l.owner, l.employee].some((v) => {
        const n = norm(v)
        return n && me.some((w) => n === w || n.includes(w) || w.includes(n))
      })
      if (!mine) return false

      if (toISO(l.followUp) !== today) return false
      // Time set na ho to poora din pending — pop-up nahi, wo list me dikhti hai.
      const at = String(l.followUpTime || '').slice(0, 5)
      return !!at && at <= now
    })
  }, [leads, currentUser, dismissed, tick]) // eslint-disable-line react-hooks/exhaustive-deps

  const lead = due[0]
  if (!lead) return null

  const dismiss = () => {
    markSeen(lead.id)
    setDismissed(loadSeen())
  }

  const digits = String(lead.mobile || '').replace(/\D/g, '')
  const wa = digits.length === 10 ? `91${digits}` : digits

  return createPortal(
    <AnimatePresence>
      <motion.div
        key={lead.id}
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.96 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="fixed bottom-6 right-6 z-[1000] w-[330px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-white/60 bg-white/95 shadow-2xl backdrop-blur-xl"
      >
        <div className="flex items-start gap-3 bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-3 text-white">
          <motion.span
            animate={{ rotate: [0, -14, 14, -10, 10, 0] }}
            transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 2.5 }}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-white/20"
          >
            <BellRing size={18} />
          </motion.span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-extrabold">Follow-up is due</p>
            <p className="tnum flex items-center gap-1 text-[11.5px] font-semibold text-white/85">
              <Clock size={11} /> {String(lead.followUpTime).slice(0, 5)}
              {due.length > 1 ? ` · +${due.length - 1} more pending` : ''}
            </p>
          </div>
          <button
            onClick={dismiss}
            title="Later"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-xl text-white/80 hover:bg-white/20 hover:text-white"
          >
            <X size={15} />
          </button>
        </div>

        <div className="px-4 py-3.5">
          <p className="truncate text-[15px] font-extrabold tracking-tight text-slate-800">{lead.name || 'Lead'}</p>
          <p className="tnum mt-0.5 text-[12.5px] font-bold text-slate-500">{lead.mobile || '—'}</p>
          {lead.service && (
            <p className="mt-1 truncate text-[12px] font-semibold text-slate-400">{lead.service}</p>
          )}

          <div className="mt-3.5 flex items-center gap-2">
            {digits && (
              <>
                <a
                  href={`tel:${digits}`}
                  onClick={dismiss}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-brand-600 px-3 py-2.5 text-[12.5px] font-bold text-white shadow-md hover:bg-brand-700"
                >
                  <Phone size={14} /> Call
                </a>
                <a
                  href={`https://wa.me/${wa}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={dismiss}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3 py-2.5 text-[12.5px] font-bold text-white shadow-md hover:bg-emerald-700"
                >
                  <MessageCircle size={14} /> WhatsApp
                </a>
              </>
            )}
            <button
              onClick={dismiss}
              className="rounded-2xl bg-slate-500/10 px-3 py-2.5 text-[12.5px] font-bold text-slate-600 hover:bg-slate-500/15"
            >
              Later
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  )
}
