// ─────────────────────────────────────────────────────────────────────────────
// placeMenu — portal wale dropdown ko HAMESHA screen ke andar rakhta hai.
//
// StageSelect / AssignSelect pehle hamesha button ke NEECHE khulte the. Table
// ki aakhri row par neeche jagah bachti hi nahi, isliye menu screen ke bahar
// nikal jata tha aur options dikhte hi nahi the.
//
// Ab do baatein pakki hain:
//   1. Jis taraf zyada jagah hai menu udhar khulta hai (neeche kam pade to upar).
//   2. maxHeight us taraf ki asli jagah se zyada kabhi nahi hoti — matlab menu
//      viewport se bahar nikal hi nahi sakta, list lambi ho to andar scroll
//      hoti hai. (Pehle yahan 140px ka floor tha jo choti jagah me bahar nikal
//      jata tha — wo hata diya.)
// ─────────────────────────────────────────────────────────────────────────────
const GAP = 8
const EDGE = 8

export function placeMenu(el, { minWidth = 180, itemCount = 6, maxHeight = 300 } = {}) {
  const r = el?.getBoundingClientRect()
  if (!r) return null

  const below = Math.max(0, window.innerHeight - r.bottom - GAP - EDGE)
  const above = Math.max(0, r.top - GAP - EDGE)
  const needed = Math.min(maxHeight, itemCount * 40 + 14)

  // Neeche poori list aa jaati hai to neeche hi; warna jidhar zyada jagah hai.
  const flip = below < needed && above > below
  const space = flip ? above : below

  // Choti screen par minWidth bhi chauda pad sakta hai — viewport se clamp.
  const width = Math.min(Math.max(minWidth, r.width), window.innerWidth - EDGE * 2)
  return {
    flip,
    width,
    left: Math.max(EDGE, Math.min(r.left, window.innerWidth - width - EDGE)),
    top: flip ? undefined : r.bottom + GAP,
    bottom: flip ? window.innerHeight - r.top + GAP : undefined,
    // Koi floor nahi — jitni jagah hai bas utni. Isse menu kabhi screen ke
    // bahar nahi ja sakta.
    maxHeight: Math.min(maxHeight, space),
  }
}
