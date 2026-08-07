// ─────────────────────────────────────────────────────────────────────────────
// session.js — server ki di hui session token browser me sambhalta hai.
//
// Pehle localStorage me user ki ID padi rehti thi aur API usi par bharosa karti
// thi — matlab koi bhi wahan doosri id likh kar doosra banda ban sakta tha.
//
// Ab wahan ek random token rehta hai jo SERVER ne banaya hai. Us token se server
// khud nikalta hai ki user kaun hai aur role kya hai. Token me koi jaankari
// nahi hai — chura kar padho to bhi kuch pata nahi chalta, aur 12 ghante me
// khud expire ho jata hai.
//
// Har CRM API call `authHeaders()` lagati hai, taaki jis din server par
// CRM_REQUIRE_SESSION=true hoga us din sab kuch pehle se hi taiyaar mile.
// ─────────────────────────────────────────────────────────────────────────────
const KEY = 'first-owner-crm-token'

export function getToken() {
  try { return localStorage.getItem(KEY) || '' } catch { return '' }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(KEY, String(token))
    else localStorage.removeItem(KEY)
  } catch { /* private mode / storage full — session bas is tab tak chalegi */ }
}

export const clearToken = () => setToken('')

/**
 * Har API request ke saath jaane wale headers.
 * Authorization aur x-crm-session dono isliye ki koi proxy Authorization header
 * kaat de to bhi CRM ka apna header pahunch jaye.
 */
export function authHeaders() {
  const t = getToken()
  return t ? { Authorization: `Bearer ${t}`, 'x-crm-session': t } : {}
}
