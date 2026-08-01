import { useEffect, useRef, useState } from 'react'
import { formatINR } from '../lib/format'

/**
 * Live animated number. Counts up on mount AND re-animates whenever `value`
 * changes (add/delete/edit anywhere) — always ends exactly at `value`.
 * Uses requestAnimationFrame directly so it can never get "stuck" (the old
 * once-on-mount version blanked to 0 under React StrictMode's double effect).
 */
export default function CountUp({ value, decimals = 0, prefix = '', suffix = '', duration = 1.2 }) {
  const target = Number(value) || 0
  const [display, setDisplay] = useState(0)
  const fromRef = useRef(0)
  const rafRef = useRef(0)

  useEffect(() => {
    const from = fromRef.current
    const to = target
    fromRef.current = to

    if (from === to) {
      setDisplay(to)
      return
    }

    const startedAt = performance.now()
    const ms = Math.max(1, duration * 1000)
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

    const tick = (now) => {
      const t = Math.min(1, (now - startedAt) / ms)
      setDisplay(from + (to - from) * easeOutCubic(t))
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        setDisplay(to) // guarantee it lands exactly on the value
      }
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [target, duration])

  return (
    <span>
      {prefix}
      {formatINR(display, decimals)}
      {suffix}
    </span>
  )
}
