import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Facebook, Instagram, BadgeCheck, Users, Eye, Heart, MessageCircle, Share2,
  Rocket, Plus, Link2, X, Check, TrendingUp, Clapperboard, Camera, Video, Zap,
} from 'lucide-react'
import { useCrmUI } from '../../context/CrmUI'
import { compactINR, formatINR } from '../../lib/format'

const POST_ICON = { reel: Clapperboard, photo: Camera, video: Video }

function BoostModal({ post, onBoost, onClose }) {
  const [budget, setBudget] = useState(500)
  const [days, setDays] = useState(5)
  const estReach = compactINR(budget * days * 48)
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 290, damping: 26 }} className="glass-strong depth-3 relative z-10 w-full max-w-md overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/50 bg-white/70 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#1877F2] to-violet-500 text-white shadow-md"><Rocket size={16} /></div>
            <div>
              <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Boost Post</h3>
              <p className="text-[12px] font-medium text-slate-500">Is post ko zyada logon tak pahunchao</p>
            </div>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 hover:bg-slate-500/10 transition-colors"><X size={17} /></button>
        </div>

        <div className="p-6">
          <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white/60 p-3">
            <div className={`grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br ${post.gradient} text-[24px] shadow-sm`}>{post.emoji}</div>
            <p className="text-[12px] font-medium leading-snug text-slate-600 line-clamp-2">{post.caption}</p>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-500">Daily budget</span>
            <span className="text-[18px] font-extrabold text-[#1877F2] tnum">₹{formatINR(budget)}</span>
          </div>
          <input type="range" min={100} max={3000} step={50} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="mt-1 w-full accent-[#1877F2]" />

          <div className="mt-3 flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-500">Duration</span>
            <div className="flex gap-1.5">
              {[3, 5, 7, 14].map((d) => (
                <button key={d} onClick={() => setDays(d)} className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition-all ${days === d ? 'bg-[#1877F2] text-white' : 'glass text-slate-500'}`}>{d}d</button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#1877F2]/8 to-violet-500/8 px-4 py-3">
            <span className="flex items-center gap-1.5 text-[12px] font-bold text-slate-500"><Eye size={13} /> Est. reach</span>
            <span className="text-[16px] font-extrabold text-slate-800 tnum">{estReach}</span>
          </div>
          <p className="mt-2 text-center text-[11.5px] font-semibold text-slate-400">Total ₹{formatINR(budget * days)} over {days} days</p>
        </div>

        <div className="flex justify-end gap-3 border-t border-white/50 bg-white/70 px-6 py-3.5 backdrop-blur">
          <button onClick={onClose} className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors">Cancel</button>
          <motion.button whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }} onClick={() => onBoost(post, budget, days)}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#1877F2] to-violet-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 26px rgba(24,119,242,0.4)' }}>
            <Rocket size={16} /> Boost Now
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function AccountCard({ acc, index, onManage }) {
  const isIg = acc.type === 'instagram'
  return (
    <motion.div initial={{ opacity: 0, y: 20, rotateX: -8 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.5, delay: index * 0.06 }} whileHover={{ y: -4 }}
      className="glass-strong glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-5">
      <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-50 blur-2xl" style={{ background: isIg ? 'rgba(192,121,79,0.3)' : 'rgba(24,119,242,0.3)' }} />
      <div className="flex items-center gap-3">
        <div className={`grid h-12 w-12 place-items-center rounded-2xl text-white shadow-lg ${isIg ? 'bg-gradient-to-br from-amber-400 via-rose-500 to-purple-600' : 'bg-gradient-to-br from-[#1877F2] to-indigo-500'}`}>
          {isIg ? <Instagram size={22} /> : <Facebook size={22} />}
        </div>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[14px] font-extrabold tracking-tight text-slate-800">
            <span className="truncate">{acc.name}</span>
            {acc.verified && <BadgeCheck size={15} className="shrink-0 text-[#1877F2]" />}
          </p>
          <p className="truncate text-[12px] font-semibold text-slate-400">@{acc.handle}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/50 p-3">
          <p className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-slate-400"><Users size={11} /> Followers</p>
          <p className="text-[18px] font-extrabold text-slate-800 tnum">{compactINR(acc.followers)}</p>
        </div>
        <div className="rounded-2xl bg-white/50 p-3">
          <p className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-slate-400"><Eye size={11} /> Reach 30d</p>
          <p className="text-[18px] font-extrabold text-slate-800 tnum">{compactINR(acc.reach)}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Connected
        </span>
        <button onClick={onManage} className="text-[12px] font-bold text-[#1877F2] hover:underline">Manage →</button>
      </div>
    </motion.div>
  )
}

export default function SocialPages({ connected, posts, setPosts, onBoost, onManage }) {
  const { toast } = useCrmUI()
  const [boosting, setBoosting] = useState(null)

  const doBoost = (post, budget, days) => {
    setPosts((ps) => ps.map((p) => (p.id === post.id ? { ...p, boosted: true } : p)))
    onBoost?.(post, budget, days)
    setBoosting(null)
    toast(`Post boosted 🚀 — ₹${formatINR(budget)}/day, ${days} din ke liye LIVE`, 'success')
  }

  return (
    <div className="space-y-5">
      {/* Connected accounts */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-[14px] font-extrabold tracking-tight text-slate-700"><Link2 size={16} className="text-[#1877F2]" /> Connected Accounts</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {connected.map((acc, i) => <AccountCard key={acc.id} acc={acc} index={i} onManage={onManage} />)}
          <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: connected.length * 0.06 }}
            whileHover={{ y: -4 }} onClick={onManage}
            className="glass flex min-h-[172px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-slate-300/70 p-5 text-slate-400 transition-colors hover:border-[#1877F2]/50 hover:text-[#1877F2]">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-slate-500/8"><Plus size={22} /></div>
            <p className="text-[12.5px] font-bold">Connect Page / IG</p>
          </motion.button>
        </div>
      </div>

      {/* Recent posts */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[14px] font-extrabold tracking-tight text-slate-700"><TrendingUp size={16} className="text-[#1877F2]" /> Recent Posts</h3>
          <span className="text-[12px] font-semibold text-slate-400">Boost karke reach badhao</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {posts.map((post, i) => {
            const PIcon = POST_ICON[post.type] || Camera
            return (
              <motion.div key={post.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: i * 0.05 }}
                whileHover={{ y: -4 }} className="glass-strong glass-sheen depth-1 group flex flex-col overflow-hidden rounded-3xl">
                {/* media */}
                <div className={`relative grid h-36 place-items-center bg-gradient-to-br ${post.gradient}`}>
                  <span className="text-[52px] drop-shadow-lg">{post.emoji}</span>
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.3),transparent_55%)]" />
                  <span className="absolute left-3 top-3 flex items-center gap-1 rounded-lg bg-black/30 px-2 py-1 text-[10.5px] font-bold text-white backdrop-blur"><PIcon size={12} /> {post.type}</span>
                  {post.boosted && (
                    <span className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-[10.5px] font-extrabold text-[#1877F2] shadow-sm"><Zap size={11} /> Boosted</span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                    {post.page.includes('firstowner.media') ? <Instagram size={13} className="text-rose-500" /> : <Facebook size={13} className="text-[#1877F2]" />}
                    {post.page} · {post.date}
                  </div>
                  <p className="text-[12.5px] font-medium leading-snug text-slate-700 line-clamp-2">{post.caption}</p>

                  <div className="mt-3 flex items-center gap-3 text-[11.5px] font-bold text-slate-500">
                    <span className="flex items-center gap-1"><Heart size={13} className="text-rose-500" /> {compactINR(post.likes)}</span>
                    <span className="flex items-center gap-1"><MessageCircle size={13} className="text-sky-500" /> {post.comments}</span>
                    <span className="flex items-center gap-1"><Share2 size={13} className="text-emerald-500" /> {post.shares}</span>
                    <span className="ml-auto flex items-center gap-1 text-slate-400"><Eye size={13} /> {compactINR(post.reach)}</span>
                  </div>

                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.96 }} onClick={() => setBoosting(post)} disabled={post.boosted}
                    className={`mt-3.5 flex items-center justify-center gap-2 rounded-2xl py-2.5 text-[12.5px] font-bold text-white shadow-md transition-all ${post.boosted ? 'cursor-default bg-slate-400' : 'shine bg-gradient-to-r from-[#1877F2] to-violet-500'}`}
                    style={post.boosted ? undefined : { boxShadow: '0 8px 20px rgba(24,119,242,0.35)' }}>
                    {post.boosted ? <><Check size={15} /> Already Boosted</> : <><Rocket size={15} strokeWidth={2.3} /> Boost Post</>}
                  </motion.button>
                </div>
              </motion.div>
            )
          })}
        </div>
      </div>

      <AnimatePresence>{boosting && <BoostModal post={boosting} onBoost={doBoost} onClose={() => setBoosting(null)} />}</AnimatePresence>
    </div>
  )
}
