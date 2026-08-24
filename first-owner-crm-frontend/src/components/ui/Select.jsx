// ─────────────────────────────────────────────────────────────────────────────
// Select.jsx — poore CRM ka custom dropdown  [UI]
//
// Browser ka native <select> apna OS wala safed box aur neela highlight dikhata
// hai — CSS se uski list style nahi ho sakti, isliye wo CRM ke glass design se
// alag dikhta tha. Ye uska DROP-IN replacement hai.
//
// Native jaisa hi use hota hai — bas `s` capital karo:
//
//   <select value={v} onChange={(e) => set(e.target.value)}>      ← pehle
//     <option value="">All Services</option>
//     {list.map((s) => <option key={s} value={s}>{s}</option>)}
//   </select>
//
//   <Select value={v} onChange={(e) => set(e.target.value)}>      ← ab
//     <option value="">All Services</option>
//     {list.map((s) => <option key={s} value={s}>{s}</option>)}
//   </Select>
//
// onChange ko wahi { target: { value } } shape milta hai, isliye purane handler
// bilkul waise ke waise chalte hain. `options={['a','b']}` bhi de sakte ho.
//
// Khaas baatein:
//   • List ek PORTAL me khulti hai (document.body) — isliye table, modal ya
//     overflow-hidden card ke andar bhi kabhi cut nahi hoti.
//   • Jagah kam ho to apne aap upar khulti hai.
//   • Keyboard: ↑ ↓ Home End se move, Enter/Space se select, Esc se band.
//   • tone="dark" → dark modal (FormModal) ke andar matching dark list.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useRef, useEffect, useCallback, useMemo, Children, isValidElement } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, Check } from 'lucide-react'

const PANEL_MAX = 280
const GAP = 6

/* <option> children ko { value, label, disabled } list me badalta hai.
 * .map() se aaye arrays aur <>fragments</> Children.toArray khud flatten kar
 * deta hai, isliye nested list bhi chalti hai. */
function optionsFromChildren(children) {
  const out = []
  const process = (items) => {
    Children.toArray(items).forEach((c) => {
      if (!isValidElement(c)) return
      if (c.type === 'optgroup') {
        if (c.props.children) process(c.props.children)
        return
      }
      if (c.type !== 'option') return
      const kids = c.props.children
      const label = Array.isArray(kids)
        ? kids.filter((k) => typeof k === 'string' || typeof k === 'number').join('')
        : (typeof kids === 'string' || typeof kids === 'number') ? String(kids) : ''
      out.push({
        value: c.props.value !== undefined ? String(c.props.value) : label,
        label: label || String(c.props.value ?? ''),
        disabled: !!c.props.disabled,
      })
    })
  }
  process(children)
  return out
}

// `options` prop: ['a','b'] ya [{ value, label, desc?, icon?, badge? }]
const normalizeOptions = (options) =>
  (options || []).map((o) => (typeof o === 'object' && o !== null
    ? { ...o, value: String(o.value ?? ''), label: String(o.label ?? o.value ?? '') }
    : { value: String(o), label: String(o) }))

export default function Select({
  value,
  onChange,
  options,
  children,
  placeholder = 'Select…',
  className = '',
  panelClassName = '',
  tone = 'light',                 // 'light' | 'dark'
  disabled = false,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(-1)
  const [rect, setRect] = useState(null)   // trigger ki jagah (fixed coords)
  const [above, setAbove] = useState(false)
  const btnRef = useRef(null)
  const panelRef = useRef(null)

  const list = useMemo(
    () => (options ? normalizeOptions(options) : optionsFromChildren(children)),
    [options, children],
  )
  const selectedIndex = list.findIndex((o) => o.value === String(value ?? ''))
  const selected = selectedIndex >= 0 ? list[selectedIndex] : null

  const close = useCallback(() => { setOpen(false); setHi(-1) }, [])

  const place = useCallback(() => {
    const el = btnRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const below = window.innerHeight - r.bottom - GAP
    const up = r.top - GAP
    const needed = Math.min(PANEL_MAX, list.length * 40 + 12)
    const flip = below < needed && up > below
    setAbove(flip)
    setRect({
      left: r.left,
      width: r.width,
      top: flip ? undefined : r.bottom + GAP,
      bottom: flip ? window.innerHeight - r.top + GAP : undefined,
      maxHeight: Math.max(120, Math.min(PANEL_MAX, flip ? up : below)),
    })
  }, [list.length])

  const openMenu = () => {
    if (disabled) return
    place()
    setOpen(true)
    setHi(selectedIndex >= 0 ? selectedIndex : 0)
  }

  // Bahar click / Esc / scroll / resize → band
  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (btnRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return
      close()
    }
    const onScroll = (e) => { if (!panelRef.current?.contains(e.target)) close() }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open, close])

  // Highlight hui row ko view me rakho
  useEffect(() => {
    if (!open || hi < 0) return
    panelRef.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, hi])

  const pick = (i) => {
    const o = list[i]
    if (!o || o.disabled) return
    // Native select jaisa hi event shape — purane handler waise hi chalte hain.
    onChange?.({ target: { value: o.value } })
    close()
    btnRef.current?.focus()
  }

  const step = (dir) => {
    if (!list.length) return
    let i = hi
    for (let n = 0; n < list.length; n++) {
      i = (i + dir + list.length) % list.length
      if (!list[i].disabled) break
    }
    setHi(i)
  }

  const onKeyDown = (e) => {
    if (disabled) return
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); openMenu()
      }
      return
    }
    if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); step(1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1) }
    else if (e.key === 'Home') { e.preventDefault(); setHi(0) }
    else if (e.key === 'End') { e.preventDefault(); setHi(list.length - 1) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(hi) }
    else if (e.key === 'Tab') close()
  }

  const dark = tone === 'dark'
  const SelIcon = selected?.icon

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className={`flex w-full items-center gap-2 text-left disabled:opacity-50 ${className}`}
      >
        {SelIcon && (
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-white ${selected.badge ? `bg-gradient-to-br ${selected.badge}` : 'bg-brand-500'}`}>
            <SelIcon size={13} strokeWidth={2.4} />
          </span>
        )}
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : dark ? 'text-slate-400' : 'text-slate-400'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <motion.span
          animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.18 }}
          className={`shrink-0 ${dark ? 'text-slate-400' : 'text-slate-400'}`}
        >
          <ChevronDown size={15} strokeWidth={2.4} />
        </motion.span>
      </button>

      {/* Portal — table / modal / overflow-hidden card ke andar bhi cut nahi hoti */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {open && rect && (
            <motion.ul
              ref={panelRef}
              role="listbox"
              initial={{ opacity: 0, y: above ? 6 : -6, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: above ? 6 : -6, scale: 0.985 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                left: rect.left,
                top: rect.top,
                bottom: rect.bottom,
                minWidth: Math.max(rect.width, 210),
                maxHeight: rect.maxHeight,
                zIndex: 200,               // FormModal (z-90) aur uske modals ke upar
              }}
              className={`scroll-area overflow-y-auto rounded-2xl p-1.5 shadow-2xl ring-1 ${
                dark
                  ? 'bg-slate-900/95 ring-white/10 backdrop-blur-xl'
                  : 'glass-strong ring-black/5'
              } ${panelClassName}`}
            >
              {list.length === 0 && (
                <li className={`px-3 py-2 text-[12.5px] font-semibold ${dark ? 'text-slate-500' : 'text-slate-400'}`}>
                  Koi option nahi
                </li>
              )}
              {list.map((o, i) => {
                const isSel = o.value === String(value ?? '')
                const isHi = hi === i
                const Icon = o.icon
                return (
                  <li key={`${o.value}-${i}`} data-i={i} role="option" aria-selected={isSel}>
                    <button
                      type="button"
                      disabled={o.disabled}
                      onClick={() => pick(i)}
                      onMouseEnter={() => setHi(i)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors disabled:opacity-40 ${
                        isHi
                          ? dark ? 'bg-brand-500/25' : 'bg-brand-500/12'
                          : dark ? 'hover:bg-white/5' : 'hover:bg-white/60'
                      }`}
                    >
                      {Icon && (
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white shadow-sm ${o.badge ? `bg-gradient-to-br ${o.badge}` : 'bg-brand-500'}`}>
                          <Icon size={14} strokeWidth={2.3} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[13px] font-bold ${dark ? 'text-slate-100' : 'text-slate-800'}`}>
                          {o.label}
                        </span>
                        {o.desc && (
                          <span className={`block truncate text-[10.5px] font-medium ${dark ? 'text-slate-400' : 'text-slate-400'}`}>
                            {o.desc}
                          </span>
                        )}
                      </span>
                      {isSel && (
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-500 text-white">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </motion.ul>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
