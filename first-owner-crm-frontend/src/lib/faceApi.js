// ─────────────────────────────────────────────────────────────────────────────
// faceApi.js — camera se chehra padhna (BROWSER)
//
// Bhaari kaam yahin hota hai: camera ka frame → chehre ka "embedding" (numbers
// ki lambi list). Wo list server par jaati hai, jahan match hota hai.
//
// Server par match isliye — agar yahan hota to sabke chehron ka data har
// employee ke laptop par bhejna padta.
//
// Models `public/models/` se aate hain, kisi CDN se nahi — office ka internet
// slow ho ya band ho to bhi kaam chalta rahe. Pehli baar ~8.7 MB download hota
// hai, phir browser cache kar leta hai.
// ─────────────────────────────────────────────────────────────────────────────
// human.js ~1.6 MB ka hai. Isse top par import karne se wo HAR page ke bundle me
// chala jaata tha — jo banda kabhi Face Attendance kholega hi nahi, wo bhi roz
// download karta. Ab sirf tab load hota hai jab pehli baar face feature khulta hai.
import { authHeaders } from './session'

const BASE = typeof window !== 'undefined' ? window.location.origin : ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'
const URL_ = `${BASE}/api/crm/face`

/* Models kahan pade hain.
 * dev me app `/` par serve hoti hai, build me `/crm-static/` par (vite.config.js
 * ka `base`). Isliye path hardcode nahi kar sakte — BASE_URL dono jagah sahi
 * value deta hai aur hamesha `/` par khatam hota hai. */
const MODEL_BASE = `${BASE}${import.meta.env.BASE_URL || '/'}models/`

/* Sirf wahi models on hain jo chahiye — baaki (body, hand, pose) band, warna
 * 170 MB download hota. */
const CONFIG = {
  modelBasePath: MODEL_BASE,
  backend: 'webgl',
  cacheSensitivity: 0,
  warmup: 'none',
  filter: { enabled: true, equalization: true },   // kam roshni me madad karta hai
  face: {
    enabled: true,
    detector: { rotation: false, maxDetected: 1, minConfidence: 0.4, return: true },
    mesh: { enabled: true },       // aankh khuli/band naapne ke liye chahiye
    iris: { enabled: false },
    description: { enabled: true },  // <- embedding yahin banta hai
    emotion: { enabled: false },
    antispoof: { enabled: true },    // <- chhapi photo / screen pakadta hai
    liveness: { enabled: true },     // <- zinda chehra hai ya nahi
  },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  gesture: { enabled: false },
  segmentation: { enabled: false },
}

let human = null
let loading = null

/** Models load karo (ek hi baar). */
export async function initFace(onProgress) {
  if (human) return human
  if (loading) return loading
  loading = (async () => {
    onProgress?.('Face engine load ho raha hai…')
    const { Human } = await import('@vladmandic/human')
    const h = new Human(CONFIG)
    onProgress?.('Models load ho rahe hain… (pehli baar ~9 MB)')
    await h.load()
    onProgress?.('Camera taiyaar kiya ja raha hai…')
    await h.warmup()
    human = h
    loading = null
    return h
  })()
  return loading
}

export const faceReady = () => !!human

/** Camera chalu karo — <video> element ko stream do. */
export async function startCamera(videoEl, { facingMode = 'user' } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Is browser me camera support nahi hai.')
  }
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    })
  } catch (err) {
    if (err?.name === 'NotAllowedError') throw new Error('Camera ki permission nahi mili. Browser me allow karo.')
    if (err?.name === 'NotFoundError') throw new Error('Is device me camera nahi mila.')
    throw new Error(err?.message || 'Camera chalu nahi ho paya.')
  }
  videoEl.srcObject = stream
  await videoEl.play().catch(() => {})
  return stream
}

export function stopCamera(stream) {
  try { stream?.getTracks?.().forEach((t) => t.stop()) } catch { /* ignore */ }
}

/**
 * Ek frame padho.
 * Wapas: { ok, embedding, antispoof, liveness, confidence, box, eyesOpen, reason }
 */
export async function readFrame(videoEl) {
  if (!human) return { ok: false, reason: 'models-not-ready' }
  if (!videoEl || videoEl.readyState < 2) return { ok: false, reason: 'camera-not-ready' }

  const res = await human.detect(videoEl)
  const face = res?.face?.[0]
  if (!face) return { ok: false, reason: 'no-face' }
  if ((res.face?.length || 0) > 1) return { ok: false, reason: 'many-faces' }

  const embedding = face.embedding || face.description
  if (!Array.isArray(embedding) || !embedding.length) return { ok: false, reason: 'no-embedding' }

  /* human 3 alag score deta hai:
   *   score      → overall
   *   boxScore   → detector (blazeface) ka bharosa — "chehra hai ya nahi"
   *   faceScore  → MESH ka score
   * Pehle sirf faceScore dekha jaata tha, isliye bilkul saaf chehre par bhi
   * confidence kam aa jaati thi aur screen "thoda paas aao" pe atak jaati thi.
   * Ab jo sabse zyada bharosa de wahi lete hain. */
  const confidence = Math.max(
    Number(face.boxScore) || 0,
    Number(face.score) || 0,
    Number(face.faceScore) || 0,
  )

  /* "Paas aao" ka faisla score se nahi, chehre ke SIZE se hona chahiye —
   * frame ki chaudai ka kitna hissa chehra ghera hai. Door khade bande ka
   * chehra chhota dikhta hai, chahe detection ka score kitna bhi accha ho. */
  const vw = videoEl.videoWidth || 640
  const boxW = Array.isArray(face.box) ? Number(face.box[2]) || 0 : 0
  const faceFill = vw ? Math.min(1, boxW / vw) : 0

  return {
    ok: true,
    embedding: Array.from(embedding),
    antispoof: typeof face.real === 'number' ? face.real : null,
    liveness: typeof face.live === 'number' ? face.live : null,
    confidence,
    faceFill,
    box: face.box || null,
    eyesOpen: eyeOpenness(face),
    // Tuning ke liye — kiosk chhote akshar me dikhata hai
    scores: {
      box: Number(face.boxScore) || 0,
      mesh: Number(face.faceScore) || 0,
      overall: Number(face.score) || 0,
    },
  }
}

/**
 * Aankh kitni khuli hai (0 = band, ~0.3+ = khuli).
 * Mesh ke upar/neeche wale palak ke point ka faasla, aankh ki chaudai se bhaag.
 * Isse "do baar jhapko" wala challenge banta hai — photo jhapak nahi sakti.
 */
function eyeOpenness(face) {
  const m = face?.mesh
  if (!Array.isArray(m) || m.length < 400) return null
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  try {
    // MediaPipe FaceMesh ke standard indices
    const leftOpen = d(m[159], m[145]) / (d(m[33], m[133]) || 1)
    const rightOpen = d(m[386], m[374]) / (d(m[362], m[263]) || 1)
    return (leftOpen + rightOpen) / 2
  } catch {
    return null
  }
}

/** Video ka current frame chhoti JPEG me — attendance ke record ke liye. */
export function snapshot(videoEl, maxWidth = 480) {
  try {
    const w = videoEl.videoWidth || 640
    const h = videoEl.videoHeight || 480
    const scale = Math.min(1, maxWidth / w)
    const c = document.createElement('canvas')
    c.width = Math.round(w * scale)
    c.height = Math.round(h * scale)
    c.getContext('2d').drawImage(videoEl, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.72)
  } catch {
    return ''
  }
}

/* ── server ──────────────────────────────────────────────────────────────── */

async function call(body) {
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

/** Har capture se pehle — purani capture dobara na chalayi ja sake. */
export const getChallenge = (kind) => call({ op: 'challenge', kind }).then((d) => d.nonce)

export const enrollFace = ({ actorId, userId, embeddings, nonce }) =>
  call({ op: 'enroll', actorId, userId, embeddings, nonce })

/** Kiosk — kaun hai + attendance mark. `ok:false` bhi normal jawab hai. */
export const identifyFace = ({ embedding, nonce, photo, antispoof, liveness }) =>
  call({ op: 'identify', embedding, nonce, photo, antispoof, liveness })

export const listFaceProfiles = () => call({ op: 'list' }).then((d) => d.profiles || [])

export const deleteFaceProfile = ({ actorId, userId }) => call({ op: 'delete', actorId, userId })

/** Server par padi attendance photo ka URL. */
export const facePhotoSrc = (path) => (path ? `${URL_}?photo=${encodeURIComponent(path)}` : '')
