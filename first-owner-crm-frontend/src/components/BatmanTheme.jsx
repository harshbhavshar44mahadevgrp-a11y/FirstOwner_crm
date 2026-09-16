// ─────────────────────────────────────────────────────────────────────────────
// BatmanTheme — SIRF Super Admin ke liye.
//
// Admin / Employee ko kabhi nahi milta: role check yahin ek jagah hai, aur
// Appearance page ke THEMES me ye theme add NAHI ki gayi — warna dusre role
// bhi dropdown se chun lete.
//
// Do kaam karta hai:
//   1. Poore app ke rang Batman kar deta hai (kaala canvas + sona-peela accent)
//   2. Kahin bhi click karo → ek kaala bat screen ke aar-paar udta hua nikalta hai
//
// Logout ya role badalne pe purana theme apne aap wapas (applyStoredTheme).
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect } from 'react'
import { useAuth } from '../context/Auth'
import { applyToApp, applyStoredTheme } from '../pages/Appearance'

const BAT_COLORS = {
  sidebar: '#08080a',   // Gotham raat
  primary: '#f5c518',   // Bat-signal sona
  highlight: '#ffd84d', // chamakta peela
  bg: '#0a0a0c',        // kaala canvas
}

/* Classic bat silhouette — ek hi path, koi image/library nahi */
const BAT_PATH =
  'M50 26c-3 0-5 2-6 5-4-6-11-10-19-11 3 3 4 7 3 11-5-4-12-5-18-3 5 1 9 4 11 8' +
  '-6-1-12 1-16 5 7-1 13 1 17 5-8 1-15 6-18 13 8-7 18-9 27-6 6 2 11 6 13 11' +
  '2-4 4-6 6-6s4 2 6 6c2-5 7-9 13-11 9-3 19-1 27 6-3-7-10-12-18-13 4-4 10-6 17-5' +
  '-4-4-10-6-16-5 2-4 6-7 11-8-6-2-13-1-18 3 1-4 2-8 3-11-8 1-15 5-19 11-1-3-3-5-6-5z'

/* Ek bat uda do — click ki height se shuru, screen paar kar ke khatam */
function flyBat(y) {
  const el = document.createElement('div')
  el.className = 'bat-fly'
  el.style.top = `${Math.max(4, Math.min(88, y - 40))}px`
  el.innerHTML =
    `<svg viewBox="0 0 100 52" width="110" height="57" aria-hidden="true">` +
    `<path d="${BAT_PATH}" fill="#0a0a0c"/></svg>`
  document.body.appendChild(el)
  el.addEventListener('animationend', () => el.remove(), { once: true })
}

export default function BatmanTheme() {
  const { roleId } = useAuth()
  const isBat = roleId === 'super-admin'

  useEffect(() => {
    if (!isBat) return
    const root = document.documentElement
    root.classList.add('batman')
    applyToApp(BAT_COLORS, 'dark')
    // applyToApp glass ko lagbhag opaque (0.96) kar deta hai aur wo INLINE style
    // hai, isliye CSS se override nahi hota. Yahin patla kar do — tabhi peeche
    // ka bat wallpaper cards ke aar-paar dikhta hai.
    root.style.setProperty('--glass-bg', 'rgba(14, 14, 17, 0.62)')
    root.style.setProperty('--glass-bg-strong', 'rgba(20, 20, 24, 0.70)')

    const onClick = (e) => flyBat(e.clientY)
    document.addEventListener('click', onClick)

    return () => {
      document.removeEventListener('click', onClick)
      root.classList.remove('batman')
      document.querySelectorAll('.bat-fly').forEach((n) => n.remove())
      applyStoredTheme()   // user ka apna chuna hua theme wapas
    }
  }, [isBat])

  return null
}
