// ─────────────────────────────────────────────────────────────────────────────
// FaceEnrollModal.jsx — employee ka chehra ek baar register karna.
//
// 4 alag angle liye jaate hain (seedha, daayein, baayein, thoda upar). Ek hi
// angle se enroll karo to roz ki pehchaan kamzor rehti hai — sar thoda ghuma
// ya roshni badli, aur match fail. Chaar angle se ye dikkat kaafi kam ho jati hai.
//
// PHOTO SAVE NAHI HOTI — sirf har angle ka "embedding" (numbers ki list) jaata
// hai. Un numbers se chehra wapas nahi banaya ja sakta.
//
// Enroll ke waqt bhi antispoof chalta hai, taaki koi kisi ki photo dikha kar
// uska face register na kar de.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X, Check, Camera, Loader2, ScanFace, AlertTriangle, ShieldCheck, RotateCcw,
} from 'lucide-react'
import UserAvatar from '../ui/UserAvatar'
import {
  initFace, startCamera, stopCamera, readFrame, getChallenge, enrollFace,
} from '../../lib/faceApi'

/* Har step ka apna ishara — sar ghumane se alag-alag angle milte hain. */
const STEPS = [
  { id: 'front', label: 'Seedha camera me dekho', hint: 'Chehra frame ke beech me' },
  { id: 'right', label: 'Halka daayein ghumao', hint: 'Thoda sa — 15° kaafi hai' },
  { id: 'left',  label: 'Halka baayein ghumao', hint: 'Thoda sa — 15° kaafi hai' },
  { id: 'up',    label: 'Thoda upar dekho',     hint: 'Chin halka uthao' },
]

/* boxScore ke hisaab se — pehle 0.6 tha aur mesh score dekhta tha, isliye saaf
 * chehre par bhi "paas aao" pe atak jaata tha. */
const MIN_CONFIDENCE = 0.5
/* Chehra frame ki chaudai ka kam se kam itna hissa ghere. Doori ka faisla score
 * se nahi, size se hota hai. */
const MIN_FACE_FILL = 0.20
const MIN_ANTISPOOF = 0.5

export default function FaceEnrollModal({ open, user, actorId, onDone, onClose }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const busyRef = useRef(false)

  const [phase, setPhase] = useState('loading')   // loading | ready | saving | done | error
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const [step, setStep] = useState(0)
  const [shots, setShots] = useState([])          // embeddings
  const [live, setLive] = useState(null)          // live feedback

  const cleanup = useCallback(() => {
    stopCamera(streamRef.current)
    streamRef.current = null
  }, [])

  /* Models + camera */
  useEffect(() => {
    if (!open) return
    let dead = false
    setPhase('loading'); setErr(''); setStep(0); setShots([]); setLive(null)

    ;(async () => {
      try {
        await initFace((m) => { if (!dead) setStatus(m) })
        if (dead) return
        streamRef.current = await startCamera(videoRef.current)
        if (dead) { cleanup(); return }
        setPhase('ready'); setStatus('')
      } catch (e) {
        if (!dead) { setErr(e.message || 'Camera chalu nahi ho paya.'); setPhase('error') }
      }
    })()

    return () => { dead = true; cleanup() }
  }, [open, cleanup])

  /* Live feedback — har ~400ms me batao chehra theek hai ya nahi */
  useEffect(() => {
    if (phase !== 'ready') return
    let dead = false
    const tick = async () => {
      if (dead || busyRef.current) return
      try {
        const r = await readFrame(videoRef.current)
        if (!dead) setLive(r)
      } catch { /* ignore */ }
    }
    const id = setInterval(tick, 400)
    return () => { dead = true; clearInterval(id) }
  }, [phase])

  const capture = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setErr('')
    try {
      const r = await readFrame(videoRef.current)
      if (!r.ok) {
        setErr(r.reason === 'many-faces'
          ? 'Ek se zyada chehre dikh rahe hain — akele aao.'
          : 'Chehra saaf nahi mila — thoda paas aao aur roshni me aao.')
        return
      }
      if (r.confidence < MIN_CONFIDENCE) {
        setErr('Chehra saaf nahi dikh raha — roshni me aao.')
        return
      }
      if (r.faceFill < MIN_FACE_FILL) {
        setErr('Thoda paas aao — chehra frame me bada dikhna chahiye.')
        return
      }
      if (r.antispoof !== null && r.antispoof < MIN_ANTISPOOF) {
        setErr('Asli chehra nahi laga — photo ya screen se enroll nahi hota.')
        return
      }
      const next = [...shots, r.embedding]
      setShots(next)
      if (step < STEPS.length - 1) setStep(step + 1)
      else await save(next)
    } finally {
      busyRef.current = false
    }
  }

  const save = async (embeddings) => {
    setPhase('saving'); setErr('')
    try {
      const nonce = await getChallenge('enroll')
      await enrollFace({ actorId, userId: user.id, embeddings, nonce })
      setPhase('done')
      cleanup()
      onDone?.()
    } catch (e) {
      setErr(e.message || 'Save nahi ho paya.')
      setPhase('ready')
    }
  }

  const restart = () => { setShots([]); setStep(0); setErr('') }

  /* Live badge — abhi camera me kya dikh raha hai */
  const feedback = (() => {
    if (!live) return { text: 'Camera dekh raha hai…', tone: 'slate' }
    if (!live.ok) {
      return {
        text: live.reason === 'many-faces' ? 'Ek se zyada chehre' : 'Chehra nahi dikh raha',
        tone: 'amber',
      }
    }
    if (live.antispoof !== null && live.antispoof < MIN_ANTISPOOF) return { text: 'Asli chehra nahi lag raha', tone: 'rose' }
    if (live.confidence < MIN_CONFIDENCE) return { text: 'Chehra saaf nahi dikh raha', tone: 'amber' }
    if (live.faceFill < MIN_FACE_FILL) return { text: 'Thoda paas aao', tone: 'amber' }
    return { text: 'Chehra saaf hai — capture karo', tone: 'emerald' }
  })()

  const TONE = {
    slate: 'bg-slate-500/12 text-slate-600 ring-slate-500/25',
    amber: 'bg-amber-500/12 text-amber-700 ring-amber-500/25',
    rose: 'bg-rose-500/12 text-rose-600 ring-rose-500/25',
    emerald: 'bg-brand-500/12 text-brand-700 ring-brand-500/25',
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] grid place-items-center p-4">
          <div className="absolute inset-0 bg-slate-900/55 backdrop-blur-md" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 26, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            className="depth-3 relative z-10 w-full max-w-lg overflow-hidden rounded-3xl bg-white"
          >
            {/* Header */}
            <div className="flex items-center gap-3 bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-4 text-white">
              <UserAvatar user={user} size="lg" ring="ring-2 ring-white/30" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-extrabold">{user?.name}</p>
                <p className="text-[11.5px] font-semibold text-white/75">Face Enroll — ek baar ka kaam</p>
              </div>
              <button onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/15 hover:bg-white/25">
                <X size={16} />
              </button>
            </div>

            <div className="p-5">
              {phase === 'done' ? (
                <div className="py-8 text-center">
                  <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-brand-500/12 text-brand-600">
                    <Check size={30} strokeWidth={3} />
                  </div>
                  <p className="text-[16px] font-extrabold text-slate-800">Ho gaya!</p>
                  <p className="mt-1 text-[13px] font-medium text-slate-500">
                    {user?.name} ab camera ke saamne aa kar attendance laga sakte hain.
                  </p>
                  <button onClick={onClose}
                    className="mt-5 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-2.5 text-[13px] font-extrabold text-white shadow-lg">
                    Band karo
                  </button>
                </div>
              ) : (
                <>
                  {/* Camera */}
                  <div className="relative overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-200"
                    style={{ aspectRatio: '4/3' }}>
                    <video ref={videoRef} muted playsInline
                      className="h-full w-full scale-x-[-1] object-cover" />

                    {(phase === 'loading' || phase === 'saving') && (
                      <div className="absolute inset-0 grid place-items-center bg-slate-900/80 text-white">
                        <div className="text-center">
                          <Loader2 size={26} className="mx-auto animate-spin" />
                          <p className="mt-2 text-[12.5px] font-semibold">
                            {phase === 'saving' ? 'Save ho raha hai…' : (status || 'Taiyaar ho raha hai…')}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Chehre ka ghera */}
                    {phase === 'ready' && (
                      <div className="pointer-events-none absolute inset-0 grid place-items-center">
                        <div className={`h-[68%] w-[52%] rounded-[50%] border-[3px] transition-colors ${
                          feedback.tone === 'emerald' ? 'border-brand-400' : 'border-white/40'
                        }`} />
                      </div>
                    )}

                    {/* Step counter */}
                    {phase === 'ready' && (
                      <div className="absolute left-3 top-3 rounded-full bg-slate-900/70 px-2.5 py-1 text-[11px] font-extrabold text-white">
                        {shots.length} / {STEPS.length}
                      </div>
                    )}
                  </div>

                  {/* Instruction */}
                  {phase === 'ready' && (
                    <>
                      <div className="mt-4 text-center">
                        <p className="text-[15px] font-extrabold text-slate-800">{STEPS[step].label}</p>
                        <p className="mt-0.5 text-[12px] font-medium text-slate-500">{STEPS[step].hint}</p>
                      </div>

                      <div className="mt-3 flex justify-center">
                        <span className={`rounded-full px-3 py-1 text-[11.5px] font-bold ring-1 ${TONE[feedback.tone]}`}>
                          {feedback.text}
                        </span>
                      </div>

                      {/* Dots */}
                      <div className="mt-3 flex justify-center gap-1.5">
                        {STEPS.map((s, i) => (
                          <span key={s.id} className={`h-1.5 rounded-full transition-all ${
                            i < shots.length ? 'w-6 bg-brand-500' : i === step ? 'w-6 bg-brand-300' : 'w-1.5 bg-slate-300'
                          }`} />
                        ))}
                      </div>
                    </>
                  )}

                  {err && (
                    <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-rose-500/10 px-3 py-2 text-[12px] font-semibold text-rose-600">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {err}
                    </p>
                  )}

                  {phase === 'error' && (
                    <button onClick={onClose}
                      className="mt-4 w-full rounded-2xl bg-slate-100 py-2.5 text-[13px] font-bold text-slate-600">
                      Band karo
                    </button>
                  )}

                  {phase === 'ready' && (
                    <div className="mt-4 flex gap-2.5">
                      {shots.length > 0 && (
                        <button onClick={restart}
                          className="flex items-center gap-1.5 rounded-2xl px-4 py-3 text-[13px] font-bold text-slate-500 hover:text-slate-700">
                          <RotateCcw size={15} /> Phir se
                        </button>
                      )}
                      <motion.button
                        whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
                        onClick={capture}
                        className="shine flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-5 py-3 text-[14px] font-extrabold text-white shadow-lg"
                      >
                        <Camera size={17} />
                        {step === STEPS.length - 1 ? 'Aakhri capture + Save' : `Capture ${step + 1}`}
                      </motion.button>
                    </div>
                  )}

                  <p className="mt-3 flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-slate-400">
                    <ShieldCheck size={13} className="mt-0.5 shrink-0 text-brand-400" />
                    Photo save nahi hoti — sirf chehre ke numbers, jinse chehra wapas nahi banta.
                    Employee ki marzi ke bina enroll na karein; wo kabhi bhi My Profile se apna
                    face data delete kar sakte hain.
                  </p>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
