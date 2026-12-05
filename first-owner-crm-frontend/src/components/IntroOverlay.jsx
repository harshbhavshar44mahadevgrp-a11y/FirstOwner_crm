import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Play, Volume2, VolumeX, SkipForward, Sparkles, X } from 'lucide-react'

export default function IntroOverlay({ isOpen, onClose }) {
  const videoRef = useRef(null)
  const [isMuted, setIsMuted] = useState(true)
  const [isPlaying, setIsPlaying] = useState(true)

  useEffect(() => {
    if (isOpen && videoRef.current) {
      videoRef.current.currentTime = 0
      videoRef.current.play().catch(() => {})
      setIsPlaying(true)
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleEnded = () => {
    onClose()
  }

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted
      setIsMuted(!isMuted)
    }
  }

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
        setIsPlaying(false)
      } else {
        videoRef.current.play()
        setIsPlaying(true)
      }
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-xl"
        >
          {/* Top Bar Controls */}
          <div className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between p-6 bg-gradient-to-b from-black/80 to-transparent">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#7b3ff2] text-white shadow-lg">
                <Sparkles size={20} />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white tracking-wide">FIRST OWNER CRM</h2>
                <p className="text-xs font-semibold text-slate-300">Command Center Intro</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={toggleMute}
                className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2 text-xs font-bold text-white backdrop-blur-md transition-all hover:bg-white/20"
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                <span>{isMuted ? 'Unmute Sound' : 'Mute'}</span>
              </button>

              <button
                onClick={onClose}
                className="flex items-center gap-2 rounded-2xl bg-[#7b3ff2] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg transition-all hover:scale-105"
              >
                <span>Enter CRM</span>
                <SkipForward size={16} />
              </button>
            </div>
          </div>

          {/* Center Video Container */}
          <div className="relative h-full w-full max-w-6xl max-h-[85vh] p-4 flex items-center justify-center">
            <div className="relative w-full h-full overflow-hidden rounded-3xl border border-white/15 bg-black shadow-2xl">
              <video
                ref={videoRef}
                src="/intro.mp4"
                autoPlay
                playsInline
                muted={isMuted}
                onEnded={handleEnded}
                onClick={togglePlay}
                className="h-full w-full object-contain cursor-pointer"
              />

              {!isPlaying && (
                <button
                  onClick={togglePlay}
                  className="absolute inset-0 m-auto grid h-20 w-20 place-items-center rounded-full bg-[#7b3ff2]/80 text-white backdrop-blur-md transition-all hover:scale-110"
                >
                  <Play size={32} className="ml-1" />
                </button>
              )}
            </div>
          </div>

          {/* Bottom Bar Indicator */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-5 py-2 backdrop-blur-md border border-white/15 text-xs font-semibold text-slate-300">
            Click video to pause / play · Auto-enters CRM when complete
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
