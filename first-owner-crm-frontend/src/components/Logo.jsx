/* ---------------------------------------------------------------------------
 * Logo.jsx — First Owner ka official logo, React component ke roop me.
 *
 *   <Logo />                          → sidebar/topbar ke liye (ink, tight)
 *   <Logo variant="light" />          → dark ya gradient background pe
 *   <Logo tile />                     → gradient rounded tile ke andar safed logo
 *   <Logo withName />                 → logo + "First Owner Tech" naam
 *
 * SVG inline render hota hai (dangerouslySetInnerHTML nahi) taaki React ise
 * normally paint kare aur mask id har instance ke liye unique rahe.
 * ------------------------------------------------------------------------- */
import { useId } from 'react'
import { BRAND, LOGO_VARIANTS, COMPANY_BRAND } from '../lib/brand'

/* brand.js wali geometry — yahan JSX me. Dono ek hi artwork hain;
   brand.js string version raw-HTML (invoice / brochure) ke liye hai. */
const VB_W = 240
const VB_H = 169
const F_ARM =
  'M33 0 L127 0 L101 33 L59 33 A30 30 0 0 0 29 63 L29 169 L10 169 ' +
  'A10 10 0 0 1 0 159 L0 33 A33 33 0 0 1 33 0 Z'
const F_BAR = 'M25 63 L100 63 L74 92 L25 92 Z'
const O = { x: 158, y: 84.5, outer: 82, inner: 51 }

/** Sirf logo mark (F + O) — bina naam ke */
export function LogoMark({ variant = 'ink', square = false, className = '', style }) {
  const uid = useId().replace(/:/g, '')
  const v = LOGO_VARIANTS[variant] || LOGO_VARIANTS.ink
  const pad = square ? (VB_W - VB_H) / 2 : 0
  const h = square ? VB_W : VB_H

  return (
    <svg
      viewBox={`0 ${-pad} ${VB_W} ${h}`}
      fill="none"
      role="img"
      aria-label={COMPANY_BRAND.name}
      className={className}
      style={style}
    >
      <mask id={`fo-${uid}`} maskUnits="userSpaceOnUse" x="0" y={-pad} width={VB_W} height={h}>
        <rect x="0" y={-pad} width={VB_W} height={h} fill="#fff" />
        <circle cx={O.x} cy={O.y} r={O.inner} fill="#000" />
        <rect x="194" y="75.5" width="60" height="9" fill="#000" transform="rotate(-38 224 80)" />
      </mask>
      <circle cx={O.x} cy={O.y} r={O.outer} fill={v.o} mask={`url(#fo-${uid})`} />
      <path d={F_ARM} fill={v.f} />
      <path d={F_BAR} fill={v.f} />
    </svg>
  )
}

/**
 * Poora brand block.
 *
 * @param {'ink'|'light'|'mono'} variant  colour set
 * @param {boolean} tile      gradient rounded-square tile ke andar dikhao
 * @param {boolean} withName  logo ke saath company ka naam + tagline
 * @param {string}  subtitle  naam ke neeche ka chhota text
 * @param {number}  size      mark ki height (px) — default 40
 */
export default function Logo({
  variant = 'ink',
  tile = false,
  withName = false,
  subtitle = 'Media Command Center',
  size = 40,
  className = '',
}) {
  const mark = tile ? (
    <div
      className="grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-lg"
      style={{ height: size, width: size }}
    >
      <LogoMark variant="light" style={{ width: size * 0.68 }} />
    </div>
  ) : (
    <LogoMark variant={variant} className="shrink-0" style={{ height: size, width: 'auto' }} />
  )

  if (!withName) return <div className={className}>{mark}</div>

  const dark = variant === 'light'
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {mark}
      <div className="min-w-0">
        <p
          className={`text-[17px] font-extrabold leading-none tracking-tight ${
            dark ? 'text-white' : 'text-slate-800'
          }`}
        >
          First Owner{' '}
          <span className={dark ? 'text-accent-300' : 'text-gradient'}>Tech</span>
        </p>
        {subtitle && (
          <p
            className={`mt-1 text-[10.5px] font-semibold uppercase tracking-[0.2em] ${
              dark ? 'text-white/70' : 'text-slate-400'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  )
}

export { BRAND, COMPANY_BRAND }
