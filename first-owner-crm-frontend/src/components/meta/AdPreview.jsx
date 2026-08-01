import { motion } from 'motion/react'
import {
  ThumbsUp, MessageCircle, Share2, MoreHorizontal, Globe, Heart, Bookmark, Send, ChevronRight,
} from 'lucide-react'

/* Renders a realistic Facebook / Instagram / Story ad preview that updates live. */
export default function AdPreview({ device, ad }) {
  const { page, primaryText, headline, description, cta, creative, handle } = ad
  const initial = (page || 'G').charAt(0).toUpperCase()

  // Server library se chuna hua media (creative.url) asli photo/video dikhata
  // hai; kuch na chuna ho to purana emoji placeholder chalta rehta hai.
  const media = creative.url ? (
    <div className="relative aspect-square w-full overflow-hidden bg-slate-900">
      {creative.kind === 'video' ? (
        <video src={creative.url} className="h-full w-full object-cover" autoPlay muted loop playsInline preload="metadata" />
      ) : (
        <img src={creative.url} alt={creative.name || 'Ad creative'} className="h-full w-full object-cover" />
      )}
    </div>
  ) : (
    <div className={`relative grid aspect-square w-full place-items-center bg-gradient-to-br ${creative.gradient} overflow-hidden`}>
      <span className="text-[86px] drop-shadow-lg">{creative.emoji}</span>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.35),transparent_55%)]" />
    </div>
  )

  if (device === 'story') {
    return (
      <div className={`relative flex h-full w-full flex-col bg-gradient-to-b ${creative.gradient}`}>
        {/* Chuna hua media full-bleed background banta hai; text upar scrim ke saath */}
        {creative.url && (
          <>
            {creative.kind === 'video' ? (
              <video src={creative.url} className="absolute inset-0 h-full w-full object-cover" autoPlay muted loop playsInline preload="metadata" />
            ) : (
              <img src={creative.url} alt={creative.name || 'Ad creative'} className="absolute inset-0 h-full w-full object-cover" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-slate-900/45 via-slate-900/10 to-slate-900/70" />
          </>
        )}

        {/* progress + header */}
        <div className="relative z-10 px-3 pt-3">
          <div className="mb-2.5 h-0.5 w-full overflow-hidden rounded-full bg-white/40">
            <motion.div className="h-full bg-white" initial={{ width: 0 }} animate={{ width: '60%' }} transition={{ duration: 1.2 }} />
          </div>
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-white/30 text-[13px] font-extrabold text-white ring-2 ring-white/60 backdrop-blur">{initial}</div>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-bold text-white">{handle || page}</p>
              <p className="text-[10px] font-semibold text-white/80">Sponsored</p>
            </div>
            <MoreHorizontal size={18} className="ml-auto text-white" />
          </div>
        </div>

        <div className="relative flex flex-1 flex-col items-center justify-center px-6 text-center">
          {!creative.url && <span className="text-[96px] drop-shadow-xl">{creative.emoji}</span>}
          <p className="mt-4 text-[16px] font-extrabold leading-snug text-white drop-shadow">{headline || 'Your headline here'}</p>
          <p className="mt-1.5 text-[12px] font-medium text-white/90 line-clamp-2">{primaryText || 'Ad text preview…'}</p>
        </div>

        <div className="relative z-10 px-5 pb-6">
          <div className="flex items-center justify-center gap-1.5 rounded-full bg-white py-2.5 text-[13px] font-extrabold text-slate-800 shadow-lg">
            {cta} <ChevronRight size={15} />
          </div>
          <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-white/70" />
        </div>
      </div>
    )
  }

  if (device === 'instagram') {
    return (
      <div className="flex h-full w-full flex-col bg-white">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-amber-400 via-rose-500 to-purple-600 p-[2px] text-white">
            <span className="grid h-full w-full place-items-center rounded-full bg-white text-[12px] font-extrabold text-slate-700">{initial}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold text-slate-800">{handle || 'firstowner.media'}</p>
            <p className="text-[10px] font-medium text-slate-400">Sponsored</p>
          </div>
          <MoreHorizontal size={18} className="text-slate-500" />
        </div>

        {media}

        {/* CTA banner */}
        <div className="flex items-center justify-between border-y border-slate-100 bg-slate-50 px-3 py-2">
          <span className="text-[12.5px] font-bold text-[#1877F2]">{cta}</span>
          <ChevronRight size={16} className="text-[#1877F2]" />
        </div>

        <div className="px-3 py-2.5">
          <div className="flex items-center gap-4 text-slate-800">
            <Heart size={20} /> <MessageCircle size={20} /> <Send size={20} />
            <Bookmark size={20} className="ml-auto" />
          </div>
          <p className="mt-2 text-[12px] font-bold text-slate-800">2,418 likes</p>
          <p className="mt-0.5 text-[12px] leading-snug text-slate-700 line-clamp-2">
            <span className="font-bold">{handle || 'firstowner.media'}</span> {primaryText || 'Your ad caption preview…'}
          </p>
        </div>
      </div>
    )
  }

  // Facebook feed (default)
  return (
    <div className="flex h-full w-full flex-col bg-white">
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#1877F2] to-indigo-500 text-[14px] font-extrabold text-white">{initial}</div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-slate-800">{page}</p>
          <p className="flex items-center gap-1 text-[10.5px] font-medium text-slate-400">Sponsored · <Globe size={10} /></p>
        </div>
        <MoreHorizontal size={18} className="text-slate-500" />
      </div>

      <p className="px-3 pb-2 text-[12.5px] leading-snug text-slate-700 line-clamp-3">
        {primaryText || 'Aapka ad text yahan dikhega — type karke live preview dekho…'}
      </p>

      {media}

      {/* Link card */}
      <div className="flex items-center justify-between gap-2 bg-slate-100 px-3 py-2.5">
        <div className="min-w-0">
          <p className="text-[9.5px] font-bold uppercase tracking-wide text-slate-400">firstownermedia.com</p>
          <p className="truncate text-[13px] font-extrabold text-slate-800">{headline || 'Your headline here'}</p>
          <p className="truncate text-[11px] font-medium text-slate-500">{description || 'Short description'}</p>
        </div>
        <button className="shrink-0 rounded-lg bg-slate-200 px-3 py-1.5 text-[11.5px] font-bold text-slate-700">{cta}</button>
      </div>

      <div className="flex items-center justify-around border-t border-slate-100 py-1.5 text-slate-500">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold"><ThumbsUp size={15} /> Like</span>
        <span className="flex items-center gap-1.5 text-[12px] font-semibold"><MessageCircle size={15} /> Comment</span>
        <span className="flex items-center gap-1.5 text-[12px] font-semibold"><Share2 size={15} /> Share</span>
      </div>
    </div>
  )
}
