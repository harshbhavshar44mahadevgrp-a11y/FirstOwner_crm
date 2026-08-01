// ─────────────────────────────────────────────────────────────────────────────
// oncePerLogin — "ye popup ek login me sirf ek baar dikhe" wala flag.
//
// Pehle Follow-up Time Alert component ke state par tha, isliye har baar page
// khulne / tab badalne par dobara aa jaata tha. Ab flag sessionStorage me hai:
// login ke baad pehli baar hi true milta hai, logout par saaf ho jaata hai.
// ─────────────────────────────────────────────────────────────────────────────
const PREFIX = 'first-owner-crm-once:'

/* Follow-up Time Alert — Employee view ka flag. Ek hi flag use hota hai taaki
   hain, taaki tab badalne par doosra popup na aaye. */
export const FOLLOWUP_ALERT = 'followup-alert'

/**
 * Pehli call `true` deti hai aur flag laga deti hai; usi login me aage sab
 * calls `false` degi. Storage block ho to `true` (alert dikhe, kabhi na atke).
 */
export function takeOnce(name, userId) {
  const key = `${PREFIX}${userId || 'anon'}:${name}`
  try {
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, '1')
    return true
  } catch {
    return true
  }
}

/** Logout par saare once-flags hata do, taaki agli login me phir dikhe. */
export function clearOnceFlags() {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => sessionStorage.removeItem(k))
  } catch { /* ignore */ }
}
