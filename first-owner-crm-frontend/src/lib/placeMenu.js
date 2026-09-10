// ─────────────────────────────────────────────────────────────────────────────
// placeMenu — portal wale dropdown ko screen me fit karke rakhta hai.
//
// StageSelect / AssignSelect pehle hamesha button ke NEECHE khulte the. Table
// ki aakhri row par neeche jagah bachti hi nahi, isliye menu screen ke bahar
// nikal jata tha aur options dikhte hi nahi the. Ab jagah kam ho to menu upar
// khulta hai, aur jitni jagah hai utni hi maxHeight leke andar scroll karta
// hai. Dono select isi ek jagah se place hote hain.
// ─────────────────────────────────────────────────────────────────────────────
const GAP = 8
const EDGE = 8

export function placeMenu(el, { minWidth = 180, itemCount = 6, maxHeight = 300 } = {}) {
  const r = el?.getBoundingClientRect()
  if (!r) return null

  const below = window.innerHeight - r.bottom - GAP
  const above = r.top - GAP
  const needed = Math.min(maxHeight, itemCount * 40 + 14)
  const flip = below < needed && above > below      // neeche kam jagah → upar kholo

  const width = Math.max(minWidth, r.width)
  return {
    flip,
    width,
    left: Math.max(EDGE, Math.min(r.left, window.innerWidth - width - EDGE)),
    top: flip ? undefined : r.bottom + GAP,
    bottom: flip ? window.innerHeight - r.top + GAP : undefined,
    maxHeight: Math.max(140, Math.min(maxHeight, flip ? above : below)),
  }
}
