import { useEffect, useRef, useState } from 'react'
import { Mic, Square, Loader2 } from 'lucide-react'
import { apiTranscribe } from '../../lib/crmApi'

/*
 * Dictation: Dictate → speak → Stop → the recording goes to the CRM server,
 * which asks Google Gemini for the transcript; the text is added to the box
 * (after anything already typed) and can be edited. Audio is not stored.
 *
 * Language chip: EN / HI / GU, the main language spoken. Mixed speech is fine;
 * it decides the script (EN → English, HI → Hindi in English letters, GU → Gujarati).
 */
const SUPPORTED = typeof window !== 'undefined' && !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)
const LANGS = [
  { id: 'english', label: 'EN', name: 'English / Hinglish in Roman letters' },
  { id: 'hindi', label: 'HI', name: 'Hindi written in English letters (Hinglish)' },
  { id: 'gujarati', label: 'GU', name: 'Gujarati script' },
]
const LANG_KEY = 'fo-whisper-lang'
const MAX_SECONDS = 300 // one dictation = up to 5 minutes (~1 MB)

const join = (a, b) => {
  const x = String(a || ''), y = String(b || '').trim()
  if (!y) return x
  if (!x.trim()) return y
  return /\s$/.test(x) ? x + y : `${x} ${y}`
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const stored = (k, d) => { try { return localStorage.getItem(k) || d } catch { return d } }

export default function DictateButton({ value, onChange }) {
  const [state, setState] = useState('idle') // idle | recording | working
  const [secs, setSecs] = useState(0)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [lang, setLang] = useState(() => stored(LANG_KEY, 'english'))
  const rec = useRef(null)
  const stream = useRef(null)
  const timer = useRef(null)
  const latest = useRef(value)
  latest.current = value

  const cleanup = () => {
    clearInterval(timer.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  // Release the microphone if the form closes mid-recording.
  useEffect(() => () => { try { rec.current?.state === 'recording' && rec.current.stop() } catch { /* ignore */ } cleanup() }, [])

  if (!SUPPORTED) return null

  const start = async () => {
    setError(''); setNote('')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
    } catch {
      return setError('Microphone blocked — allow it in the browser address bar.')
    }
    const chunks = []
    const r = new MediaRecorder(stream.current)
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    r.onstop = async () => {
      cleanup()
      if (Date.now() - startedAt < 700) return setError('Nothing heard. Try again.')
      setState('working'); setNote('Transcribing…')
      try {
        const res = await apiTranscribe(new Blob(chunks, { type: r.mimeType }), lang)
        if (res.text) onChange(join(latest.current, res.text))
        else setError('No words recognised. Try speaking closer to the microphone.')
      } catch (e) {
        setError(String(e.message || e).slice(0, 100))
      }
      setState('idle'); setNote('')
    }
    rec.current = r
    const startedAt = Date.now()
    r.start()
    setSecs(0); setState('recording')
    timer.current = setInterval(() => setSecs((s) => {
      if (s + 1 >= MAX_SECONDS) { try { r.stop() } catch { /* ignore */ } }
      return s + 1
    }), 1000)
  }
  const stop = () => { try { rec.current?.stop() } catch { /* ignore */ } }

  const cycle = (list, cur, set, key) => {
    if (state !== 'idle') return
    const i = list.findIndex((x) => x.id === cur)
    const n = list[(i + 1) % list.length].id
    set(n)
    try { localStorage.setItem(key, n) } catch { /* ignore */ }
  }
  const curLang = LANGS.find((l) => l.id === lang) || LANGS[0]
  const chip = 'rounded-md bg-[#efe2d3] px-1.5 py-0.5 text-[10.5px] font-bold text-[#3b2a31] disabled:opacity-50'

  return (
    <span className="ml-auto inline-flex flex-wrap items-center justify-end gap-1.5 normal-case tracking-normal">
      {error && <span className="text-[11px] font-semibold text-[#c0392b]">{error}</span>}
      {note && <span className="text-[11px] font-semibold text-[#5e4e55]">{note}</span>}
      <button type="button" onClick={() => cycle(LANGS, lang, setLang, LANG_KEY)} disabled={state !== 'idle'} title={`Language: ${curLang.name} (click to change)`} className={chip}>{curLang.label}</button>
      {state === 'working' ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#5e4e55] px-2.5 py-1 text-[11px] font-bold text-white"><Loader2 size={12} className="animate-spin" /> Working</span>
      ) : (
        <button type="button" onClick={state === 'recording' ? stop : start}
          title={state === 'recording' ? 'Stop and transcribe' : 'Dictate — speak, then Stop; the text is typed here'}
          aria-pressed={state === 'recording'}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${state === 'recording' ? 'bg-[#e74c3c] text-white' : 'bg-[#1a0b12] text-[#fff6ea] hover:brightness-125'}`}>
          {state === 'recording'
            ? <><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-white" /></span><Square size={11} /> Stop {mmss(secs)}</>
            : <><Mic size={12} /> Dictate</>}
        </button>
      )}
    </span>
  )
}
