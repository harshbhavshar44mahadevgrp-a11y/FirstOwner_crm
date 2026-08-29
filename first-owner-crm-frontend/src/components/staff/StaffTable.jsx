import { useRef, useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Inbox, ChevronLeft, ChevronRight } from 'lucide-react'

/* Alignment helpers for header + cell */
const headAlign = (a) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : '')
const cellAlign = (a) =>
  a === 'right' ? 'flex justify-end text-right' : a === 'center' ? 'flex justify-center text-center' : ''

function Cell({ col, row, index }) {
  const content = col.render
    ? col.render(row, index)
    : <span className="tnum text-[12.5px] font-semibold text-slate-700">{row[col.key]}</span>
  return <div className={`min-w-0 ${cellAlign(col.align)}`}>{content}</div>
}

function Row({ row, columns, gridCols, index, onRowClick }) {
  const handleClick = (e) => {
    // If the click target is an action button, don't double trigger
    if (e.target.closest('button, input, select, a, [role="button"]')) {
      return
    }
    if (onRowClick) {
      onRowClick(row)
    }
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.035, 0.35), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      onClick={handleClick}
      className={`row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_18px_45px_rgba(46,54,36,0.14)] ${onRowClick ? 'cursor-pointer' : ''}`}
    >
      <div className={`${gridCols} grid items-center gap-3`}>
        {columns.map((col) => (
          <Cell key={col.key} col={col} row={row} index={index} />
        ))}
      </div>
    </motion.div>
  )
}

/**
 * Generic animated 3D table.
 * columns: [{ key, label, align?, render?(row, index) }]
 */
export default function StaffTable({
  columns,
  rows,
  gridCols,
  minWidth = 1200,
  rowKey = (r) => r.id,
  emptyText = 'No records found',
  onRowClick,
}) {
  const scrollRef = useRef(null)
  const [edge, setEdge] = useState({ left: false, right: false })

  const sync = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft < max - 4 })
  }, [])

  useEffect(() => {
    sync()
    const el = scrollRef.current
    if (!el) return
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  }, [sync, rows.length])

  const nudge = (dir) => scrollRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' })

  // Drag-to-pan: khaali jagah pakad ke side me kheencho. Button/link pe drag
  // start nahi hota, aur 4px se kam ghisakne par row ka click bacha rehta hai.
  const drag = useRef(null)
  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('button, input, select, a, [role="button"]')) return
    const el = scrollRef.current
    if (!el || el.scrollWidth <= el.clientWidth) return
    drag.current = { x: e.clientX, left: el.scrollLeft, moved: false }
    el.setPointerCapture(e.pointerId)
    // Sirf drag ke dauraan text select band — warna email copy nahi hoga.
    el.style.userSelect = 'none'
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 4) d.moved = true
    scrollRef.current.scrollLeft = d.left - dx
  }
  const justDragged = useRef(false)
  const onPointerUp = (e) => {
    justDragged.current = !!drag.current?.moved
    drag.current = null
    scrollRef.current?.releasePointerCapture?.(e.pointerId)
    if (scrollRef.current) scrollRef.current.style.userSelect = ''
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen depth-2 relative overflow-hidden rounded-3xl"
    >
      {['left', 'right'].map((side) => (
        edge[side] ? (
          <button
            key={side}
            type="button"
            aria-label={`Scroll ${side}`}
            onClick={() => nudge(side === 'left' ? -1 : 1)}
            className={`absolute top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/70 bg-white/90 text-slate-600 shadow-lg backdrop-blur transition hover:bg-white hover:text-brand-600 ${side === 'left' ? 'left-2' : 'right-2'}`}
          >
            {side === 'left' ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
          </button>
        ) : null
      ))}

      <div
        ref={scrollRef}
        onScroll={sync}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={(e) => {
          if (justDragged.current) { justDragged.current = false; e.stopPropagation(); e.preventDefault() }
        }}
        className={`scroll-area overflow-x-auto ${edge.left || edge.right ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        <div style={{ minWidth }}>
          <div className={`${gridCols} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
            {columns.map((col) => (
              <span key={col.key} className={headAlign(col.align)}>{col.label}</span>
            ))}
          </div>

          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {rows.length > 0 ? (
                rows.map((row, i) => (
                  <Row key={rowKey(row)} row={row} columns={columns} gridCols={gridCols} index={i} onRowClick={onRowClick} />
                ))
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-3 py-16 text-center"
                >
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                    <Inbox size={30} />
                  </div>
                  <p className="text-[15px] font-bold text-slate-600">{emptyText}</p>
                  <p className="text-[13px] text-slate-400">Try clearing the search.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
