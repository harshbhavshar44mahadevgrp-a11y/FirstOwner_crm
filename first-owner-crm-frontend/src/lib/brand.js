/* ---------------------------------------------------------------------------
 * brand.js — First Owner ka OFFICIAL logo + company identity, ek hi jagah.
 *
 * Logo pure SVG hai (koi .png/.jpg file nahi) — isliye:
 *   • har size pe sharp rehta hai (sidebar 44px se lekar brochure ka 900px
 *     watermark tak),
 *   • print / PDF me bhi crisp aata hai,
 *   • network se load nahi hota, to naya window (invoice / brochure print)
 *     bina internet ke bhi logo dikhata hai.
 *
 * Do variants:
 *   'light' → safed F  (dark ya gradient background ke liye — sidebar tile,
 *              login panel, invoice header)
 *   'ink'   → navy F   (safed / light background ke liye — brochure page,
 *              public share page)
 *
 * Jahan bhi logo chahiye: <Logo /> component (components/Logo.jsx) use karo.
 * Jahan raw HTML banani hai (invoice.js / brochure.js), wahan logoDataUri()
 * ya logoSvg() use karo.
 * ------------------------------------------------------------------------- */

/* Brand colours — logo ke asli rang */
export const BRAND = {
  blue: '#7EB2DB',   // "O" ring ka light blue
  blueDeep: '#5B9BD5',
  ink: '#1F3D5C',    // navy — light background pe "F" ka rang
  white: '#FFFFFF',
  tile: '#EEF0F1',   // logo card ka soft grey (original artwork jaisa)
}

/* Har variant = { f: "F" ka rang, o: "O" ring ka rang } */
export const LOGO_VARIANTS = {
  light: { f: BRAND.white, o: BRAND.blue },
  ink: { f: BRAND.ink, o: BRAND.blueDeep },
  mono: { f: 'currentColor', o: 'currentColor' },
}

/*
 * Logo geometry — artwork ke asli proportions pe traced (240 × 169 units).
 *
 * "F"  = do shapes ka union:
 *          F_ARM → tall slim stem + top arm ka rounded "Γ". Top-left pe bada
 *                  round (r33), arm ka right end diagonal cut, aur arm ke
 *                  neeche stem se milne wala concave inner curve (r30) —
 *                  isi curve ke andar se neela ring jhaankta hai.
 *          F_BAR → beech ka bar, right end slanted (arm ke cut ke parallel).
 *        Dono ek hi rang me fill hote hain to seamless ek "F" dikhte hain.
 * "O"  = ring (donut) jiske right side pe ek patli diagonal notch ("/") kati hai.
 *        Hole aur notch dono mask se katte hain — edges bilkul saaf rehte hain.
 *
 * F upar draw hota hai, O neeche — isliye F ka arm ring ke upar se guzarta hai
 * aur original artwork jaisa overlap banta hai.
 */
const VB_W = 240
const VB_H = 169

const F_ARM =
  'M33 0 L127 0 L101 33 L59 33 A30 30 0 0 0 29 63 L29 169 L10 169 ' +
  'A10 10 0 0 1 0 159 L0 33 A33 33 0 0 1 33 0 Z'
const F_BAR = 'M25 63 L100 63 L74 92 L25 92 Z'

const O_CENTER = { x: 158, y: 84.5 }
const O_OUTER = 82
const O_INNER = 51
/* Notch — ring ke beech (radius ~66) pe anchor karke -38° tilt: "/" shape.
   Band ring se dono taraf bahar nikalta hai, isliye cut poora saaf katta hai. */
const O_NOTCH = { x: 194, y: 75.5, w: 60, h: 9, pivotX: 224, pivotY: 80, deg: -38 }

/**
 * Logo ka SVG markup (string) banata hai.
 *
 * @param {object}  opts
 * @param {'light'|'ink'|'mono'} opts.variant  colour set (default 'light')
 * @param {string}  opts.f      "F" ka rang — variant ko override karta hai
 * @param {string}  opts.o      "O" ka rang — variant ko override karta hai
 * @param {number}  opts.size   px width/height (default: koi nahi → CSS control)
 * @param {string}  opts.bg     rounded-square background ka rang (default: none)
 * @param {number}  opts.opacity  poore logo ki opacity (watermark ke liye)
 * @param {boolean} opts.square true → 240×240 square viewBox (logo beech me
 *                              centered). Sidebar tile / favicon ke liye.
 *                              false (default) → tight 240×169 crop.
 * @param {string}  opts.id     unique suffix — ek page pe kai logo hon to mask
 *                              id clash na ho
 */
export function logoSvg(opts = {}) {
  const { variant = 'light', size, bg, opacity, square = false, id = 'fo' } = opts
  const v = LOGO_VARIANTS[variant] || LOGO_VARIANTS.light
  const f = opts.f || v.f
  const o = opts.o || v.o
  const mask = `m${id}`

  // viewBox ko logo ke chaaro taraf faila dete hain (koi transform nahi —
  // geometry chhoot ti nahi, sirf frame bada hota hai).
  //   square  → tile ke liye barabar ka box + 14% breathing room
  //   default → tight crop, thoda sa side padding
  const inset = opts.padding != null ? opts.padding : square ? 0.14 : 0
  const padX = VB_W * inset
  const boxW = VB_W + padX * 2
  const boxH = square ? boxW : VB_H + padX * 2
  const x0 = -padX
  const y0 = -(boxH - VB_H) / 2

  const vb = `${x0} ${y0} ${boxW} ${boxH}`
  const dim = size ? ` width="${size}" height="${Math.round(size * (boxH / boxW))}"` : ''
  const alpha = opacity != null ? ` opacity="${opacity}"` : ''
  const frame = `x="${x0}" y="${y0}" width="${boxW}" height="${boxH}"`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${dim} fill="none" role="img" aria-label="First Owner">
  <mask id="${mask}" maskUnits="userSpaceOnUse" ${frame}>
    <rect ${frame} fill="#fff"/>
    <circle cx="${O_CENTER.x}" cy="${O_CENTER.y}" r="${O_INNER}" fill="#000"/>
    <rect x="${O_NOTCH.x}" y="${O_NOTCH.y}" width="${O_NOTCH.w}" height="${O_NOTCH.h}" fill="#000" transform="rotate(${O_NOTCH.deg} ${O_NOTCH.pivotX} ${O_NOTCH.pivotY})"/>
  </mask>
  <g${alpha}>
    ${bg ? `<rect ${frame} rx="${Math.round(boxW * (square ? 0.22 : 0.08))}" fill="${bg}"/>` : ''}
    <circle cx="${O_CENTER.x}" cy="${O_CENTER.y}" r="${O_OUTER}" fill="${o}" mask="url(#${mask})"/>
    <path d="${F_ARM}" fill="${f}"/>
    <path d="${F_BAR}" fill="${f}"/>
  </g>
</svg>`
}

/**
 * Logo ko `data:` URI me badalta hai — <img src>, CSS background-image, ya
 * kisi bhi naye window ke HTML me seedha chipkaya ja sakta hai.
 * base64 ke bajaye URI-encoding: chhota rehta hai aur debug me readable.
 */
export function logoDataUri(opts = {}) {
  const svg = logoSvg(opts).replace(/\s+/g, ' ').trim()
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/* ---------------------------------------------------------------------------
 * Company identity — brochure, invoice aur share pages sab yahi padhte hain.
 * Ek jagah badlo, sab jagah update ho jata hai.
 * ------------------------------------------------------------------------- */
export const COMPANY_BRAND = {
  name: 'First Owner Tech',
  legal: 'First Owner Media Pvt. Ltd.',
  tagline: 'AI · IT Solutions · Digital Marketing',
  website: 'firstownertech.com',
  phone: '+91 96872 91008',
  email: 'hello@firstownertech.com',
  address: '204, Shivalik Business Hub, Shivranjani Cross Road, Satellite, Ahmedabad — 380015',
}
