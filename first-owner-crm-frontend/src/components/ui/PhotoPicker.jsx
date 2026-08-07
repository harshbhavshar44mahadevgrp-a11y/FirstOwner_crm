// ─────────────────────────────────────────────────────────────────────────────
// PhotoPicker.jsx — employee ki photo chuno / badlo / hatao.
//
// File CRM ki apni Media Library me jaati hai (/api/crm/media) — wahi jagah jahan
// Meta Ads ke creatives rehte hain. Isliye photo har computer par dikhti hai,
// browser ki memory me nahi rehti.
//
//   <PhotoPicker value={form.photo} name={form.name} role={form.role}
//                onChange={(url) => set('photo')(url)} onError={(m) => setErr(m)} />
//
// Note: TeamProfile.jsx apna photo `/api/upload` par bhejta hai — wo route is
// backend me hai hi nahi, isliye wo upload chalta nahi. Yahan jaan-bujh kar
// wahi Media API use ki hai jo asli me kaam karti hai.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useRef } from 'react'
import { Camera, Loader2, Trash2, ImageUp } from 'lucide-react'
import { uploadMedia } from '../../lib/mediaApi'
import UserAvatar from './UserAvatar'

const MAX_MB = 5

export default function PhotoPicker({
  value, name, role, onChange, onError,
  size = '2xl',
  uploadedBy = '',
  hint = 'Square photo best lagti hai — JPG / PNG, 5MB tak.',
}) {
  const [busy, setBusy] = useState(false)
  const [pct, setPct] = useState(0)
  const inputRef = useRef(null)

  const pick = async (e) => {
    const file = e.target.files?.[0]
    // Same file dobara chunne par bhi onChange chale.
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) return onError?.('Sirf photo chun sakte ho (JPG / PNG).')
    if (file.size > MAX_MB * 1024 * 1024) return onError?.(`Photo ${MAX_MB}MB se chhoti honi chahiye.`)

    setBusy(true); setPct(0)
    try {
      const { media, errors } = await uploadMedia([file], {
        uploadedBy, folder: 'employees', onProgress: setPct,
      })
      const url = media?.[0]?.url
      if (!url) throw new Error(errors?.[0] || 'Photo upload nahi ho payi.')
      onChange?.(url)
    } catch (err) {
      onError?.(err.message || 'Photo upload nahi ho payi.')
    } finally {
      setBusy(false); setPct(0)
    }
  }

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => !busy && inputRef.current?.click()}
        className="group relative shrink-0 rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/40"
        title={value ? 'Photo badlo' : 'Photo upload karo'}
      >
        <UserAvatar photo={value} name={name} role={role} size={size} />

        {/* Hover / upload overlay */}
        <span className={`absolute inset-0 grid place-items-center rounded-3xl bg-slate-900/65 text-white transition-opacity ${
          busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}>
          {busy
            ? <span className="flex flex-col items-center gap-0.5">
                <Loader2 size={18} className="animate-spin" />
                <span className="tnum text-[10px] font-bold">{pct}%</span>
              </span>
            : <Camera size={20} />}
        </span>
      </button>

      <div className="min-w-0">
        <div className="flex flex-wrap gap-2">
          <button
            type="button" disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl bg-brand-500/12 px-3 py-1.5 text-[12px] font-bold text-brand-600 ring-1 ring-brand-500/25 transition-colors hover:bg-brand-500/20 disabled:opacity-50"
          >
            <ImageUp size={14} /> {value ? 'Photo badlo' : 'Photo upload karo'}
          </button>

          {value && !busy && (
            <button
              type="button"
              onClick={() => onChange?.('')}
              className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-bold text-slate-400 ring-1 ring-slate-300/40 transition-colors hover:bg-rose-500/10 hover:text-rose-500 hover:ring-rose-400/40"
            >
              <Trash2 size={14} /> Hatao
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[11px] font-medium text-slate-400">
          {busy ? `Upload ho rahi hai… ${pct}%` : hint}
        </p>
      </div>

      <input
        ref={inputRef} type="file" accept="image/*" className="hidden"
        onChange={pick} disabled={busy}
      />
    </div>
  )
}
