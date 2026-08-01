import { useState, useRef, useEffect } from 'react'
import { motion } from 'motion/react'
import { SkipForward } from 'lucide-react'

export default function CleanIntroVideo({ onComplete }) {
  const videoRef = useRef(null)
  const [fading, setFading] = useState(false)

  const handleFinish = (e) => {
    e?.stopPropagation()
    if (fading) return
    setFading(true)
    setTimeout(() => {
      onComplete?.()
    }, 350)
  }

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = true
      const p = videoRef.current.play()
      if (p && typeof p.then === 'function') {
        p.catch(() => {
          setTimeout(() => {
            if (videoRef.current) {
              videoRef.current.muted = true
              videoRef.current.play().catch(() => {})
            }
          }, 100)
        })
      }
    }
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: fading ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-[99999] h-screen w-screen bg-black overflow-hidden select-none"
    >
      <video
        ref={videoRef}
        src="/intro.mp4"
        autoPlay
        playsInline
        muted
        preload="auto"
        onEnded={handleFinish}
        onClick={handleFinish}
        className="h-full w-full object-cover cursor-pointer"
      />

      {/* Skip Button at bottom right */}
      <motion.button
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        onClick={handleFinish}
        className="absolute bottom-8 right-8 z-[100000] flex items-center gap-2 rounded-full border border-white/30 bg-black/60 px-6 py-3 text-sm font-extrabold text-white shadow-2xl backdrop-blur-md transition-all hover:scale-105 hover:bg-[#2D6795] hover:border-white/60 active:scale-95 cursor-pointer"
      >
        <span>Skip Intro</span>
        <SkipForward size={16} />
      </motion.button>
    </motion.div>
  )
}
