import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, Check } from 'lucide-react'
import { STAGES } from '../../data/leads'
import { accentMap } from '../../lib/format'
import { placeMenu } from '../../lib/placeMenu'

export default function StageSelect({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState(null)
  const btnRef = useRef(null)
  const menuRef = useRef(null)
  const current = STAGES.find((s) => s.id === value) || STAGES[0]
  const a = accentMap[current.accent] || accentMap.indigo

  const place = useCallback(() => {
    setCoords(placeMenu(btnRef.current, { minWidth: 180, itemCount: STAGES.length }))
  }, [])

  const toggle = () => {
    if (open) { setOpen(false); return }
    place()
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return
      setOpen(false)
    }
    const close = () => setOpen(false)
    // Menu ke andar ki scrolling capture-phase me yahan aati hai — usse menu
    // band nahi hona chahiye.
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

  return (
    <div className="relative">
      <motion.button
        ref={btnRef}
        whileTap={{ scale: 0.96 }}
        onClick={toggle}
        className={`flex w-[150px] items-center justify-between gap-2 rounded-xl bg-gradient-to-r ${a.grad} px-3 py-1.5 text-[12.5px] font-bold text-white shadow-md`}
        style={{ boxShadow: `0 6px 16px ${a.glow}` }}
      >
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
          {current.label}
        </span>
        <ChevronDown size={14} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </motion.button>

      {createPortal(
        <AnimatePresence>
          {open && coords && (
            <motion.ul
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
              className="scroll-area z-[999] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl"
            >
              {STAGES.map((s, i) => {
                const sa = accentMap[s.accent] || accentMap.indigo
                const active = s.id === value
                return (
                  <motion.li key={s.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.025 }}>
                    <button
                      onClick={() => { onChange?.(s.id); setOpen(false) }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-[12.5px] font-semibold transition-colors ${
                        active ? 'text-slate-900' : 'text-slate-600 hover:bg-slate-500/8'
                      }`}
                      style={active ? { background: sa.soft } : undefined}
                    >
                      <span className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full bg-gradient-to-r ${sa.grad}`} />
                        {s.label}
                      </span>
                      {active && <Check size={14} style={{ color: sa.text }} />}
                    </button>
                  </motion.li>
                )
              })}
            </motion.ul>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  )
}
