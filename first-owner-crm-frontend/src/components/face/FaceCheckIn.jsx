// ─────────────────────────────────────────────────────────────────────────────
// FaceCheckIn.jsx — kiosk screen. Darwaze par ek tablet/laptop rakh do.
//
// Employee camera ke saamne aata hai → "do baar aankh jhapko" → attendance lag
// jaati hai. Pehli baar chehra dikhaya = Check-In, dusri baar = Check-Out.
//
// AANKH JHAPAKNE WALA CHALLENGE KYUN:
// Chhapi hui photo ya phone ki screen kabhi jhapak nahi sakti. Model ka
// antispoof score bhi saath chalta hai, par blink wala test aankhon se dikhta
// hai — employee ko bhi samajh aata hai ki system dekh raha hai, isliye koshish
// hi kam hoti hai.
//
// Chehra kaun hai — ye faisla SERVER karta hai. Yahan se sirf numbers jaate hain.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  ScanFace, Loader2, Check, AlertTriangle, Eye, LogIn, LogOut, Camera, UserCheck,
} from 'lucide-react'
import {
  initFace, startCamera, stopCamera, readFrame, snapshot,
  getChallenge, identifyFace,
} from '../../lib/faceApi'

const NEEDED_BLINKS = 2

/* Aankh ki threshold FIX nahi ho sakti.
 *
 * Har bande ki khuli aankh ka ratio alag hota hai — kisi ka 0.35, kisi ka 0.25
 * (camera ka angle, chashma, aankh ki banawat sab se farak padta hai). Pehle
 * yahan 0.18 / 0.25 fix likha tha, aur jiski khuli aankh hi 0.25 par thi uska
 * blink kabhi register hi nahi hota tha.
 *
 * Ab har banda camera ke saamne aate hi uska apna "khuli aankh" wala baseline
 * seekh liya jaata hai, aur usi ke hisaab se ye do line banti hain. */
const CLOSED_RATIO = 0.62   // baseline ka itna % se neeche gira = aankh band
const OPEN_RATIO = 0.85     // wapas itna % se upar = aankh khul gayi (blink pura)

/* Detection ka bharosa — blazeface saaf chehre par 0.9+ deta hai, isliye 0.5
 * kaafi hai. Isse zyada rakhne se halki roshni me asli log bhi atak jate hain. */
const MIN_CONFIDENCE = 0.5
/* Chehra frame ki chaudai ka kam se kam itna hissa ghere — isse "paas aao" tay
 * hota hai. Score se nahi, kyunki door khada banda bhi high score de sakta hai. */
const MIN_FACE_FILL = 0.20
const MIN_ANTISPOOF = 0.5

const RESET_AFTER_MS = 4500   // result dikha kar agle bande ke liye taiyaar

export default function FaceCheckIn({ enrolledCount = null, onGoToEnroll }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const eyeStateRef = useRef('open')
  const baselineRef = useRef(null)     // is bande ki "khuli aankh" ka andaza
  const thresholdRef = useRef(null)    // sirf debug line dikhane ke liye
  const busyRef = useRef(false)

  const [phase, setPhase] = useState('loading')  // loading | scanning | verifying | result | error
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const [blinks, setBlinks] = useState(0)
  const [live, setLive] = useState(null)
  const [result, setResult] = useState(null)
  const [failDetail, setFailDetail] = useState(null)   // fail hone par asli score

  const cleanup = useCallback(() => {
    stopCamera(streamRef.current)
    streamRef.current = null
  }, [])

  const resetScan = useCallback(() => {
    setBlinks(0); setResult(null); setErr(''); setFailDetail(null)
    eyeStateRef.current = 'open'
    baselineRef.current = null      // agla banda alag hai — uska apna baseline
    busyRef.current = false
    setPhase('scanning')
  }, [])

  /* Kisi ka chehra register hi nahi hua to camera chalane ka koi matlab nahi —
   * banda jhapakta rahega aur aakhir me laal error milega. Pehle setup dikhao. */
  const notSetUp = enrolledCount === 0

  /* Models + camera */
  useEffect(() => {
    if (notSetUp) return
    let dead = false
    ;(async () => {
      try {
        await initFace((m) => { if (!dead) setStatus(m) })
        if (dead) return
        streamRef.current = await startCamera(videoRef.current)
        if (dead) { cleanup(); return }
        setPhase('scanning'); setStatus('')
      } catch (e) {
        if (!dead) { setErr(e.message || 'Camera chalu nahi ho paya.'); setPhase('error') }
      }
    })()
    return () => { dead = true; cleanup() }
  }, [cleanup, notSetUp])

  /* Chehra padho aur blink gino — JITNI TEZ HO SAKE.
   *
   * Pehle yahan setInterval(250ms) tha. Ek blink 100–150ms ka hota hai, isliye
   * aadhe se zyada blink do samples ke BEECH me hi nikal jate the aur ginti me
   * hi nahi aate the. Isliye log jhapakte rehte the aur counter 0/2 par khada
   * rehta tha.
   *
   * Ab loop khud ko dobara schedule karta hai — ek detect khatam hote hi agla
   * shuru. Fixed interval na hone se do detect kabhi overlap bhi nahi karte. */
  useEffect(() => {
    if (phase !== 'scanning') return
    let dead = false
    let timer

    const loop = async () => {
      if (dead) return
      if (busyRef.current) { timer = setTimeout(loop, 80); return }

      let r
      try { r = await readFrame(videoRef.current) } catch { /* frame chhod do */ }
      if (dead) return

      if (r) {
        setLive(r)
        if (!r.ok) {
          eyeStateRef.current = 'open'
          baselineRef.current = null      // chehra hata → baseline bhi naya seekho
        } else {
          countBlink(r)
        }
      }
      if (!dead) timer = setTimeout(loop, 16)   // machine jitna de sake
    }

    loop()
    return () => { dead = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  /* Blink state machine — har bande ka apna baseline seekh kar */
  const countBlink = (r) => {
    const e = r.eyesOpen
    if (typeof e !== 'number') return

    // Baseline = "khuli aankh" ka andaza. Upar tezi se chadhta hai (khuli aankh
    // turant pakad lo), neeche bahut dheere girta hai (band aankh se baseline
    // kharab na ho jaye).
    const b = baselineRef.current
    baselineRef.current = b === null ? e
      : e > b ? b * 0.7 + e * 0.3
      : b * 0.995 + e * 0.005

    const base = baselineRef.current
    if (base < 0.05) return                 // itna kam = bharosemand nahi

    const closedT = base * CLOSED_RATIO
    const openT = base * OPEN_RATIO
    thresholdRef.current = closedT          // debug line ke liye

    if (eyeStateRef.current === 'open' && e < closedT) {
      eyeStateRef.current = 'closed'
    } else if (eyeStateRef.current === 'closed' && e > openT) {
      eyeStateRef.current = 'open'
      setBlinks((n) => {
        const next = n + 1
        if (next >= NEEDED_BLINKS && !busyRef.current) submit(r)
        return next
      })
    }
  }

  const submit = async (frame) => {
    if (busyRef.current) return
    busyRef.current = true
    setPhase('verifying'); setErr('')

    try {
      // Blink ke baad ek taaza frame — aankh khuli hui wali behtar milti hai.
      const fresh = await readFrame(videoRef.current)
      const use = fresh.ok ? fresh : frame

      if (!use.ok || use.confidence < MIN_CONFIDENCE) {
        throw new Error('Chehra saaf nahi mila — roshni me aao aur dobara try karo.')
      }
      if (use.antispoof !== null && use.antispoof < MIN_ANTISPOOF) {
        throw new Error('Photo ya screen se attendance nahi lagti.')
      }

      const photo = snapshot(videoRef.current)
      const nonce = await getChallenge('checkin')
      const res = await identifyFace({
        embedding: use.embedding,
        nonce, photo,
        antispoof: use.antispoof,
        liveness: use.liveness,
      })

      if (!res.ok) {
        // Score saath rakho — screen par dikhega, taaki threshold andaze se
        // nahi, asli number dekh kar set ho.
        const e = new Error(res.error || 'Pehchan nahi paye.')
        e.detail = res
        throw e
      }
      setResult(res)
      setPhase('result')
      setTimeout(resetScan, RESET_AFTER_MS)
    } catch (e) {
      setErr(e.message || 'Kuch gadbad ho gayi.')
      setFailDetail(e.detail || null)
      setResult(null)
      setPhase('result')
      setTimeout(resetScan, RESET_AFTER_MS)
    }
  }

  /* Live hint */
  const hint = (() => {
    if (phase !== 'scanning') return null
    if (!live || !live.ok) {
      return live?.reason === 'many-faces'
        ? { text: 'Ek-ek karke aao', tone: 'amber' }
        : { text: 'Camera ke saamne aao', tone: 'slate' }
    }
    if (live.antispoof !== null && live.antispoof < MIN_ANTISPOOF) return { text: 'Asli chehra nahi lag raha', tone: 'rose' }
    if (live.confidence < MIN_CONFIDENCE) return { text: 'Chehra saaf nahi dikh raha', tone: 'amber' }
    if (live.faceFill < MIN_FACE_FILL) return { text: 'Thoda paas aao', tone: 'amber' }
    // Mesh model load na hua ho to aankh naapi hi nahi ja sakti — us halat me
    // "jhapko" likhte rehna bekaar hai, banda jhapakta rahega aur kuch nahi hoga.
    if (typeof live.eyesOpen !== 'number') {
      return { text: 'Aankh detect nahi ho rahi — page refresh karo', tone: 'rose' }
    }
    return { text: `Ab ${NEEDED_BLINKS} baar aankh jhapko`, tone: 'brand' }
  })()

  const TONE = {
    slate: 'bg-white/10 text-white/80 ring-white/20',
    amber: 'bg-amber-400/20 text-amber-100 ring-amber-300/30',
    rose: 'bg-rose-500/20 text-rose-100 ring-rose-300/30',
    brand: 'bg-brand-400/25 text-white ring-brand-300/40',
  }

  /* Setup baaki hai — camera chalane se pehle seedha yahi dikhao */
  if (notSetUp) {
    return (
      <div className="overflow-hidden rounded-3xl bg-slate-900 ring-1 ring-white/10">
        <div className="grid place-items-center p-8 text-center" style={{ minHeight: 380 }}>
          <div>
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-brand-500/20 text-brand-300 ring-1 ring-brand-400/30">
              <ScanFace size={30} />
            </div>
            <p className="mt-4 text-[17px] font-extrabold text-white">Pehle sabka chehra register karo</p>
            <p className="mx-auto mt-2 max-w-sm text-[13px] font-medium leading-relaxed text-white/60">
              Camera kisi ko pehchan nahi payega jab tak uska chehra enroll na ho.
              Ek employee ka 30 second lagta hai — ek hi baar karna hai.
            </p>
            {onGoToEnroll && (
              <button
                onClick={onGoToEnroll}
                className="shine mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-[14px] font-extrabold text-white shadow-lg"
              >
                <UserCheck size={17} /> Face Enroll tab kholo
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5">
          <ScanFace size={14} className="shrink-0 text-brand-300" />
          <p className="text-[11.5px] font-semibold text-white/60">
            Enroll hone ke baad ye screen apne aap camera par aa jayegi
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-slate-900 ring-1 ring-white/10">
      <div className="relative" style={{ aspectRatio: '4/3' }}>
        <video ref={videoRef} muted playsInline className="h-full w-full scale-x-[-1] object-cover" />

        {/* Loading */}
        {phase === 'loading' && (
          <div className="absolute inset-0 grid place-items-center bg-slate-900 text-white">
            <div className="text-center">
              <Loader2 size={30} className="mx-auto animate-spin text-brand-300" />
              <p className="mt-3 text-[13px] font-semibold">{status || 'Taiyaar ho raha hai…'}</p>
              <p className="mt-1 text-[11.5px] text-white/50">Pehli baar ~9 MB — phir turant khulega</p>
            </div>
          </div>
        )}

        {/* Error */}
        {phase === 'error' && (
          <div className="absolute inset-0 grid place-items-center bg-slate-900 p-6 text-center text-white">
            <div>
              <AlertTriangle size={30} className="mx-auto text-amber-400" />
              <p className="mt-3 text-[13.5px] font-bold">{err}</p>
            </div>
          </div>
        )}

        {/* Scanning overlay */}
        {phase === 'scanning' && (
          <>
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <motion.div
                animate={{ scale: live?.ok ? [1, 1.02, 1] : 1 }}
                transition={{ duration: 2, repeat: Infinity }}
                className={`h-[70%] w-[54%] rounded-[50%] border-[3px] transition-colors ${
                  live?.ok ? 'border-brand-400' : 'border-white/30'
                }`}
              />
            </div>

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900 via-slate-900/85 to-transparent p-5 pt-12">
              {hint && (
                <div className="flex justify-center">
                  <span className={`rounded-full px-4 py-1.5 text-[13px] font-bold ring-1 ${TONE[hint.tone]}`}>
                    {hint.text}
                  </span>
                </div>
              )}
              {/* Blink dots */}
              <div className="mt-3 flex items-center justify-center gap-2">
                <Eye size={15} className="text-white/50" />
                {Array.from({ length: NEEDED_BLINKS }).map((_, i) => (
                  <motion.span key={i}
                    animate={{ scale: i < blinks ? [1, 1.4, 1] : 1 }}
                    className={`h-2.5 w-2.5 rounded-full transition-colors ${
                      i < blinks ? 'bg-brand-400' : 'bg-white/25'
                    }`} />
                ))}
                <span className="ml-1 tnum text-[11.5px] font-bold text-white/60">{blinks}/{NEEDED_BLINKS}</span>
              </div>

              {/* Live numbers — setup ke waqt pata chalta hai kahan atak raha hai */}
              {live?.ok && (
                <p className="tnum mt-2 text-center text-[10px] font-semibold text-white/35">
                  face {(live.confidence * 100).toFixed(0)}%
                  {' · '}size {(live.faceFill * 100).toFixed(0)}%
                  {live.antispoof !== null ? ` · real ${(live.antispoof * 100).toFixed(0)}%` : ''}
                  {typeof live.eyesOpen === 'number' ? (
                    <>
                      {` · eye ${live.eyesOpen.toFixed(2)}`}
                      {thresholdRef.current ? ` (band < ${thresholdRef.current.toFixed(2)})` : ''}
                      {eyeStateRef.current === 'closed' ? ' · BAND' : ''}
                    </>
                  ) : ''}
                </p>
              )}
            </div>
          </>
        )}

        {/* Verifying */}
        {phase === 'verifying' && (
          <div className="absolute inset-0 grid place-items-center bg-slate-900/85 text-white">
            <div className="text-center">
              <Loader2 size={30} className="mx-auto animate-spin text-brand-300" />
              <p className="mt-3 text-[14px] font-bold">Pehchan rahe hain…</p>
            </div>
          </div>
        )}

        {/* Result */}
        <AnimatePresence>
          {phase === 'result' && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className={`absolute inset-0 grid place-items-center p-6 text-center ${
                result ? 'bg-brand-700/95' : 'bg-rose-700/95'
              }`}
            >
              {result ? (
                <motion.div initial={{ scale: 0.85 }} animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white/20 text-white ring-2 ring-white/40">
                    {result.action === 'check-out' ? <LogOut size={30} /> : <LogIn size={30} />}
                  </div>
                  <p className="mt-4 text-[22px] font-extrabold tracking-tight text-white">{result.name}</p>
                  <p className="mt-1 text-[15px] font-bold text-white/90">
                    {result.action === 'check-out' ? 'Check-Out' : 'Check-In'} · {result.time}
                  </p>
                  {result.action === 'check-out' && result.hours > 0 && (
                    <p className="mt-0.5 text-[13px] font-semibold text-white/70">{result.hours} ghante kaam</p>
                  )}
                  {result.lateIn && (
                    <div className="mt-2.5">
                      <p className="inline-block rounded-full bg-amber-400 px-3 py-1 text-[12px] font-extrabold text-amber-950">
                        {result.status === 'Half Day' ? 'LATE — Half Day' : 'LATE'}
                      </p>
                      {result.cut > 0 && (
                        <p className="mt-2 text-[13.5px] font-extrabold text-amber-200">
                          ₹{result.cut.toLocaleString('en-IN')} salary cut
                          {result.netSalary !== null && (
                            <span className="ml-1 font-semibold text-white/70">
                              · ab bacha ₹{Number(result.netSalary).toLocaleString('en-IN')}
                            </span>
                          )}
                        </p>
                      )}
                      {result.alreadyCut && (
                        <p className="mt-2 text-[12px] font-semibold text-white/70">
                          Aaj ka cut pehle hi lag chuka hai — dobara nahi kata
                        </p>
                      )}
                    </div>
                  )}
                  <p className="mt-3 inline-block rounded-full bg-white/15 px-3 py-1 text-[11.5px] font-bold text-white/90">
                    Match {Math.round((result.score || 0) * 100)}%
                  </p>
                </motion.div>
              ) : (
                <div>
                  <AlertTriangle size={34} className="mx-auto text-white" />
                  <p className="mt-3 max-w-xs text-[15px] font-bold text-white">{err}</p>

                  {/* Asli score — isse pata chalta hai kitna kam pada, aur
                      threshold andaze se nahi, number dekh kar set hoti hai. */}
                  {failDetail && typeof failDetail.score === 'number' && (
                    <p className="tnum mt-2.5 inline-block rounded-full bg-white/15 px-3 py-1 text-[12px] font-bold text-white/90">
                      sabse paas: {Math.round(failDetail.score * 100)}%
                      {typeof failDetail.threshold === 'number'
                        ? ` · chahiye ${Math.round(failDetail.threshold * 100)}%` : ''}
                      {failDetail.reason === 'ambiguous' && typeof failDetail.runnerUp === 'number'
                        ? ` · doosra ${Math.round(failDetail.runnerUp * 100)}%` : ''}
                    </p>
                  )}

                  <p className="mt-2 text-[12px] font-medium text-white/70">Dobara try karo…</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer strip */}
      <div className="flex items-center gap-2 border-t border-white/10 px-4 py-2.5">
        <ScanFace size={14} className="shrink-0 text-brand-300" />
        <p className="text-[11.5px] font-semibold text-white/60">
          Pehli baar chehra = Check-In · Dusri baar = Check-Out
        </p>
        <span className="ml-auto flex items-center gap-1 text-[11px] font-bold text-white/40">
          <Camera size={12} /> photo save hoti hai
        </span>
      </div>
    </div>
  )
}
