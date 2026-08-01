import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'

/**
 * Wraps children in a card that tilts in 3D toward the mouse pointer.
 * A soft moving glare follows the cursor for extra depth.
 */
export default function Tilt3D({
  children,
  className = '',
  max = 10,           // max tilt in degrees
  glare = true,
  lift = 18,          // px the card floats toward viewer on hover
  spring = { stiffness: 220, damping: 18, mass: 0.6 },
}) {
  const ref = useRef(null)
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)

  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), spring)
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), spring)
  const z = useSpring(0, spring)

  const glareX = useTransform(px, [0, 1], ['0%', '100%'])
  const glareY = useTransform(py, [0, 1], ['0%', '100%'])
  const glareOpacity = useSpring(0, { stiffness: 150, damping: 20 })

  const handleMove = (e) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width)
    py.set((e.clientY - r.top) / r.height)
  }
  const handleEnter = () => {
    z.set(lift)
    glareOpacity.set(0.35)
  }
  const handleLeave = () => {
    px.set(0.5)
    py.set(0.5)
    z.set(0)
    glareOpacity.set(0)
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      style={{ rotateX, rotateY, z, transformStyle: 'preserve-3d' }}
      className={`relative ${className}`}
    >
      {children}
      {glare && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden"
          style={{ opacity: glareOpacity }}
        >
          <motion.div
            className="absolute h-[140%] w-[140%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: glareX,
              top: glareY,
              background:
                'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 55%)',
            }}
          />
        </motion.div>
      )}
    </motion.div>
  )
}
