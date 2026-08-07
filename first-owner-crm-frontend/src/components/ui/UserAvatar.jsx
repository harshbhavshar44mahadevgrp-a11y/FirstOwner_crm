// ─────────────────────────────────────────────────────────────────────────────
// UserAvatar.jsx — ek hi jagah se poore CRM ka employee avatar.
//
// Photo hai to photo, warna naam ka pehla akshar (gradient circle). Photo load
// hone me fail ho jaye (file delete ho gayi / network) to bhi chup-chaap letter
// par gir jata hai — toota hua image icon kabhi nahi dikhta.
//
//   <UserAvatar user={u} size="lg" />
//   <UserAvatar name="Bhavin" photo={url} role="employee" size="sm" checked />
//
// Photo `photo` field me path hoti hai (/api/crm/media/file?f=…) jo Media
// Library me rehti hai — mediaSrc() use absolute bana deta hai.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect } from 'react'
import { Check } from 'lucide-react'
import { mediaSrc } from '../../lib/mediaApi'

const SIZE = {
  xs: { box: 'h-7 w-7 rounded-lg',    text: 'text-[11px]',   tick: 'h-3.5 w-3.5', tickIcon: 8 },
  sm: { box: 'h-8 w-8 rounded-xl',    text: 'text-[12.5px]', tick: 'h-4 w-4',     tickIcon: 9 },
  md: { box: 'h-10 w-10 rounded-xl',  text: 'text-[14px]',   tick: 'h-4 w-4',     tickIcon: 9 },
  lg: { box: 'h-11 w-11 rounded-2xl', text: 'text-[15px]',   tick: 'h-[18px] w-[18px]', tickIcon: 10 },
  xl: { box: 'h-12 w-12 rounded-2xl', text: 'text-[17px]',   tick: 'h-5 w-5',     tickIcon: 11 },
  '2xl': { box: 'h-20 w-20 rounded-3xl', text: 'text-[26px]', tick: 'h-6 w-6',    tickIcon: 13 },
}

// App ka theme single-hue hai — admin thoda gehra, employee thoda halka.
export const avatarTone = (role) =>
  role === 'admin' || role === 'super-admin'
    ? 'bg-gradient-to-br from-brand-500 to-brand-700'
    : 'bg-gradient-to-br from-accent-500 to-brand-600'

export const initialOf = (name) => String(name || '?').trim().charAt(0).toUpperCase() || '?'

export default function UserAvatar({
  user,
  name,
  photo,
  role,
  size = 'md',
  checked = false,          // neeche daaya kona pe ✓ badge
  ring = '',                // extra ring classes (jaise 'ring-2 ring-brand-300/50')
  className = '',
  title,
}) {
  const src = mediaSrc(photo ?? user?.photo ?? '')
  const label = name ?? user?.name ?? user?.username ?? ''
  const r = role ?? user?.role
  const s = SIZE[size] || SIZE.md

  const [failed, setFailed] = useState(false)
  // Photo badalte hi purana error state saaf — warna nayi photo bhi chhupi rehti.
  useEffect(() => { setFailed(false) }, [src])

  const showPhoto = !!src && !failed

  return (
    <span
      title={title ?? label}
      className={`relative grid shrink-0 place-items-center overflow-hidden font-extrabold text-white shadow-lg ${s.box} ${
        showPhoto ? 'bg-slate-800' : avatarTone(r)
      } ${ring} ${className}`}
    >
      {showPhoto ? (
        <img
          src={src}
          alt={label}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className={s.text}>{initialOf(label)}</span>
      )}

      {checked && (
        <span className={`absolute -bottom-1 -right-1 grid place-items-center rounded-full bg-brand-400 ring-2 ring-slate-900 ${s.tick}`}>
          <Check size={s.tickIcon} strokeWidth={4} className="text-white" />
        </span>
      )}
    </span>
  )
}
