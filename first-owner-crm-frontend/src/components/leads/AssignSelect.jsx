import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { placeMenu } from '../../lib/placeMenu'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, Check, Search, UserRound } from 'lucide-react'
import { EMPLOYEES } from '../../data/leads'

const GRADS = [
  'from-indigo-500 to-violet-500', 'from-cyan-500 to-sky-500', 'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500', 'from-amber-500 to-orange-500', 'from-fuchsia-500 to-purple-500',
]
const gradFor = (name) => GRADS[(String(name || '?').charCodeAt(0) || 0) % GRADS.length]

/* Assignable team = asli staff master (parent se aata hai, har row par fetch na ho).
   Roster khali ho to hi purane designated lead owners fallback me dikhte hain. */
export default function AssignSelect({ value, onChange, assignees }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [coords, setCoords] = useState(null)
  const btnRef = useRef(null)
  const menuRef = useRef(null)

  const place = useCallback(() => {
    setCoords(placeMenu(btnRef.current, { minWidth: 220, itemCount: 8, maxHeight: 340 }))
  }, [])

  const toggle = () => {
    if (open) { setOpen(false); setQ(''); return }
    place()
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return
      setOpen(false); setQ('')
    }
    const close = () => { setOpen(false); setQ('') }
    // Capture-phase listener hai, isliye menu ke andar ki scrolling bhi yahan
    // aati thi aur menu band kar deti thi — apni list ka scroll chhod do.
    const onScroll = (e) => { if (!menuRef.current?.contains(e.target)) close() }
    document.addEventListener('mousedown', onDoc)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const list = useMemo(() => {
    const query = q.trim().toLowerCase()
    const roster = assignees?.length ? assignees : EMPLOYEES
    const all = !value || roster.includes(value) ? roster : [value, ...roster]
    return query ? all.filter((n) => n.toLowerCase().includes(query)) : all
  }, [q, value, assignees])

  const pick = (name) => { onChange?.(name); setOpen(false); setQ('') }

  return (
    <div className="relative">
      <motion.button
        ref={btnRef}
        whileTap={{ scale: 0.97 }}
        onClick={toggle}
        title="Assign to employee"
        className="flex w-full items-center gap-1.5 rounded-xl border border-slate-200/70 bg-white/50 px-2 py-1 text-left transition-colors hover:border-brand-400/70 hover:bg-white/80"
      >
        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(value)} text-[10px] font-bold text-white`}>
          {(value || '?').charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold capitalize text-slate-600">{value}</span>
        <ChevronDown size={13} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {open && coords && (
            <motion.div
              ref={menuRef}
              initial={{ opacity: 0, y: coords.flip ? 8 : -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: coords.flip ? 8 : -8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                top: coords.top, bottom: coords.bottom, left: coords.left,
                width: coords.width, maxHeight: coords.maxHeight,
                transformOrigin: coords.flip ? 'bottom' : 'top',
              }}
              className="z-[999] flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-2xl backdrop-blur-xl"
            >
              <div className="flex items-center gap-2 border-b border-slate-200/70 px-3 py-2">
                <Search size={14} className="text-slate-400" />
                <input
                  autoFocus value={q} onChange={(e) => setQ(e.target.value)}
                  placeholder="Search employee…"
                  className="w-full bg-transparent text-[12.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <ul className="scroll-area min-h-0 flex-1 overflow-y-auto p-1.5">
                {list.length > 0 ? list.map((name, i) => {
                  const active = name === value
                  return (
                    <motion.li key={name} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i * 0.02, 0.2) }}>
                      <button
                        onClick={() => pick(name)}
                        className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${active ? 'bg-brand-500/10' : 'hover:bg-slate-500/8'}`}
                      >
                        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(name)} text-[10px] font-bold text-white`}>
                          {String(name || '?').charAt(0).toUpperCase()}
                        </span>
                        <span className={`min-w-0 flex-1 truncate text-[12.5px] font-semibold capitalize ${active ? 'text-brand-700' : 'text-slate-600'}`}>{name}</span>
                        {active && <Check size={14} className="shrink-0 text-brand-600" />}
                      </button>
                    </motion.li>
                  )
                }) : (
                  <li className="flex items-center gap-2 px-3 py-4 text-[12px] font-medium text-slate-400">
                    <UserRound size={14} /> No employee found
                  </li>
                )}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}
