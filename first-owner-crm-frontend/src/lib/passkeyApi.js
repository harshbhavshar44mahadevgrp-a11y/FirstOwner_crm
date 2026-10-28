// ─────────────────────────────────────────────────────────────────────────────
// passkeyApi.js — FACE / FINGERPRINT LOGIN ka browser side.
//
// Asli kaam device karta hai: Windows Hello / Face ID / Touch ID employee ka
// face ya finger check karta hai, phir device ki private key se server ka bheja
// challenge sign karta hai.
//
// Face / fingerprint browser tak bhi nahi aata — wo device ke security chip me
// hi rehta hai. Yahan se sirf ek signature server tak jata hai.
// ─────────────────────────────────────────────────────────────────────────────
import { startRegistration, startAuthentication, browserSupportsWebAuthn, platformAuthenticatorIsAvailable } from '@simplewebauthn/browser'
import { authHeaders, setToken } from './session'

const BASE = typeof window !== 'undefined' ? window.location.origin : ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'
const URL_ = `${BASE}/api/crm/passkey`

async function call(body) {
  const res = await fetch(URL_, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Could not reach the server.')
  return data
}

/** Is browser me passkey ban sakti hai ya nahi (HTTPS + supported browser). */
export const supportsPasskey = () => browserSupportsWebAuthn()

/** Is device me apna Hello / Face ID / Touch ID hai ya nahi. */
export async function deviceHasBuiltInUnlock() {
  try { return await platformAuthenticatorIsAvailable() } catch { return false }
}

/** Kisi ki bhi passkey registered hai kya — login screen button dikhane ke liye. */
export async function anyPasskeysExist() {
  try {
    const res = await fetch(URL_, { headers: { 'x-crm-key': KEY }, cache: 'no-store' })
    const d = await res.json().catch(() => ({}))
    return !!d?.anyPasskeys
  } catch { return false }
}

/**
 * Is device par apni passkey banao.
 * Password confirm karna zaroori hai (ya valid session honi chahiye) — warna
 * koi bhi kisi aur ke naam par apni passkey jod deta.
 */
export async function registerPasskey({ userId, password, label } = {}) {
  if (!browserSupportsWebAuthn()) {
    throw new Error('This browser does not support Face / Fingerprint login. Please use Chrome or Edge.')
  }

  const start = await call({ op: 'registerStart', userId, password })

  let response
  try {
    response = await startRegistration({ optionsJSON: start.options })
  } catch (err) {
    throw new Error(prettyWebAuthnError(err, 'Could not create passkey.'))
  }

  const done = await call({ op: 'registerFinish', userId, handle: start.handle, response, label })
  return done.passkey
}

/**
 * Face / fingerprint se login.
 * Username type karne ki zarurat nahi — device khud dikhata hai kaunsi passkey
 * hai. Kaamyab hone par server session token deta hai.
 */
export async function loginWithPasskey() {
  if (!browserSupportsWebAuthn()) {
    throw new Error('This browser does not support Face / Fingerprint login.')
  }

  const start = await call({ op: 'loginStart' })

  let response
  try {
    response = await startAuthentication({ optionsJSON: start.options })
  } catch (err) {
    throw new Error(prettyWebAuthnError(err, 'Face / fingerprint verification failed.'))
  }

  const done = await call({ op: 'loginFinish', handle: start.handle, response })
  if (done.session) setToken(done.session)
  return done.user
}

/** Us user ki registered devices. */
export async function listPasskeys(userId) {
  const d = await call({ op: 'list', userId })
  return d.passkeys || []
}

/** Ek device ki passkey hatao (password confirm ke saath). */
export async function deletePasskey({ userId, id, password }) {
  await call({ op: 'delete', userId, id, password })
  return true
}

/* Browser ke rukhe error ko aadmi ki bhasha me. */
function prettyWebAuthnError(err, fallback) {
  const name = err?.name || ''
  const msg = String(err?.message || '')

  if (name === 'NotAllowedError') {
    return 'Cancelled or timed out. Please try again.'
  }
  if (name === 'InvalidStateError') {
    return 'A passkey already exists on this device.'
  }
  if (name === 'NotSupportedError') {
    return 'This device does not support Face / Fingerprint login.'
  }
  if (name === 'SecurityError' || /https|secure context|relying party/i.test(msg)) {
    return 'Passkeys work only on HTTPS sites (and localhost).'
  }
  return msg || fallback
}
