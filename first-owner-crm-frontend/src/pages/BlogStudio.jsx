import { useState, useEffect, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  PenLine, Sparkles, Send, Check, X, Eye, Trash2, RefreshCw,
  Clock, BadgeCheck, Ban, ExternalLink, Loader2,
} from 'lucide-react'
import { useAuth } from '../context/Auth'
import { useCrmUI } from '../context/CrmUI'
import {
  aiWriteBlog, submitBlog, listBlogs, approveBlog, rejectBlog, deleteBlog, blogLiveUrl,
} from '../lib/blogApi'
import Select from '../components/ui/Select'

/*
 * Blog Studio — the CRM's blog creation + approval workflow.
 *   Employee : AI se blog likhwao → review → "Approval ke liye bhejo"
 *   Super Admin : pending blogs padho → Approve (website pe live) / Reject
 * Data lives on the SERVER (main website), so both roles see the same queue.
 */

const CATEGORIES = ['Client Case Studies', 'Web & App Development', 'Digital Marketing', 'AI & Automation', 'Video & Content', 'SEO Tips']

const statusTone = {
  pending:  'bg-amber-500/12 text-amber-600',
  approved: 'bg-emerald-500/12 text-emerald-600',
  rejected: 'bg-rose-500/12 text-rose-600',
}
const statusLabel = { pending: 'Pending', approved: 'Published', rejected: 'Rejected' }

export default function BlogStudio() {
  const { currentUser, roleId } = useAuth()
  const { toast, confirm } = useCrmUI()
  const isSuperAdmin = roleId === 'super-admin'

  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState('')

  const [topic, setTopic] = useState('')
  const [category, setCategory] = useState('')
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState('')          // '' | 'ai' | 'submit' | id
  const [preview, setPreview] = useState(null)  // post being read in the modal

  // Super-admin sees every submission; an employee only sees their own.
  const load = useCallback(async () => {
    setLoading(true); setLoadErr('')
    try {
      const rows = await listBlogs(isSuperAdmin ? {} : { authorId: currentUser?.id })
      setPosts(rows)
    } catch (e) { setLoadErr(e.message || 'Load nahi ho paya.') }
    setLoading(false)
  }, [isSuperAdmin, currentUser?.id])

  useEffect(() => { load() }, [load])

  const counts = useMemo(() => ({
    pending: posts.filter((p) => p.status === 'pending').length,
    approved: posts.filter((p) => p.status === 'approved').length,
    rejected: posts.filter((p) => p.status === 'rejected').length,
  }), [posts])

  const generate = async () => {
    if (!topic.trim()) return toast('Pehle koi topic ya keyword likho', 'warn')
    setBusy('ai')
    try {
      const post = await aiWriteBlog(topic.trim(), category || undefined)
      setDraft(post)
      toast('AI ne blog likh diya — ab review karo', 'success')
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const submit = async () => {
    if (!draft?.title?.trim()) return toast('Draft khaali hai', 'warn')
    setBusy('submit')
    try {
      await submitBlog(draft, { id: currentUser?.id, name: currentUser?.name })
      setDraft(null); setTopic(''); setCategory('')
      toast('Blog Super Admin ko approval ke liye bhej diya', 'success')
      load()
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const decide = async (row, action) => {
    if (action === 'reject') {
      const ok = await confirm({
        title: `"${row.title}" reject karein?`,
        message: 'Ye blog website pe publish nahi hoga. Employee ko rejected dikhega.',
        confirmLabel: 'Reject', tone: 'rose',
      })
      if (!ok) return
    }
    setBusy(row.id)
    try {
      if (action === 'approve') {
        await approveBlog(row.id, currentUser?.name || 'Super Admin')
        toast('Approved — blog website pe live ho gaya', 'success')
      } else {
        await rejectBlog(row.id, currentUser?.name || 'Super Admin', '')
        toast('Blog reject kar diya', 'warn')
      }
      load()
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const remove = async (row) => {
    const ok = await confirm({
      title: `"${row.title}" delete karein?`,
      message: 'Ye poori tarah hat jayega — website se bhi.',
      confirmLabel: 'Delete', tone: 'rose',
    })
    if (!ok) return
    setBusy(row.id)
    try { await deleteBlog(row.id); toast('Delete ho gaya', 'warn'); load() }
    catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12"
    >
      {/* heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="flex items-center gap-3 pt-1"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <PenLine size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Blog &amp; <span className="text-gradient">Case Studies</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            {isSuperAdmin
              ? 'Employees ke bheje hue blogs approve karo — approve karte hi website pe live.'
              : 'AI se blog likhwao aur Super Admin ko approval ke liye bhejo.'}
          </p>
        </div>
      </motion.div>

      {/* stat cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { k: 'pending',  label: 'Pending',   n: counts.pending,  icon: Clock,      grad: 'from-amber-500 to-orange-400' },
          { k: 'approved', label: 'Published', n: counts.approved, icon: BadgeCheck, grad: 'from-emerald-500 to-teal-400' },
          { k: 'rejected', label: 'Rejected',  n: counts.rejected, icon: Ban,        grad: 'from-rose-500 to-pink-400' },
        ].map((c) => (
          <div key={c.k} className="glass-strong glass-sheen depth-1 rounded-3xl p-4 flex items-center gap-3">
            <div className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br ${c.grad} text-white shadow`}>
              <c.icon size={19} strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-[22px] font-extrabold tracking-tight text-slate-800 tnum">{c.n}</div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{c.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── employee: AI writer ── */}
      {!isSuperAdmin && (
        <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles size={17} className="text-brand-600" />
            <h2 className="text-[16px] font-extrabold text-slate-800">AI se naya blog likhwao</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Topic / Keyword</label>
              <input
                className="w-full rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-[13.5px] font-medium text-slate-700 outline-none focus:border-brand-400"
                placeholder="e.g. Spiti Valley me winter service kaise plan karein"
                value={topic} onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !busy) generate() }}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Category</label>
              <Select
                className="w-full rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-[13.5px] font-medium text-slate-700 outline-none focus:border-brand-400"
                value={category} onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">AI khud chun le</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
          </div>
          <motion.button
            whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
            onClick={generate} disabled={busy === 'ai'}
            className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg disabled:opacity-60"
          >
            {busy === 'ai' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {busy === 'ai' ? 'AI likh raha hai…' : 'AI se likhwao'}
          </motion.button>
        </div>
      )}

      {/* ── employee: draft review + submit ── */}
      <AnimatePresence>
        {draft && (
          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            className="glass-strong glass-sheen depth-2 rounded-3xl p-5 ring-1 ring-emerald-400/30"
          >
            <h2 className="mb-3 text-[16px] font-extrabold text-slate-800">📝 Review karo, phir bhejo</h2>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Title</label>
                <input
                  className="w-full rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-[13.5px] font-bold text-slate-800 outline-none focus:border-brand-400"
                  value={draft.title || ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Category</label>
                  <input className="w-full rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-[13.5px] font-medium text-slate-700 outline-none focus:border-brand-400"
                    value={draft.category || ''} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Location</label>
                  <input className="w-full rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-[13.5px] font-medium text-slate-700 outline-none focus:border-brand-400"
                    value={draft.loc || ''} onChange={(e) => setDraft({ ...draft, loc: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Excerpt</label>
                <textarea rows={2}
                  className="w-full rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-[13.5px] font-medium text-slate-700 outline-none focus:border-brand-400"
                  value={draft.excerpt || ''} onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })} />
              </div>
              <div className="scroll-area max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white/50 p-4">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Content preview — {(draft.body || []).length} blocks · {(draft.faq || []).length} FAQ
                </div>
                {(draft.body || []).map((b, i) => (
                  <div key={i} className="mb-2 text-[13px] leading-relaxed text-slate-600">
                    {b.type === 'h2' ? <b className="text-slate-800">{b.text}</b>
                      : b.type === 'list' ? <ul className="list-disc pl-5">{(b.items || []).map((it, j) => <li key={j}>{it}</li>)}</ul>
                      : b.type === 'tip' ? <span className="text-brand-600">💡 {b.text}</span>
                      : b.type === 'quote' ? <em className="text-slate-500">“{b.text}”</em>
                      : <span>{b.text}</span>}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
                onClick={submit} disabled={busy === 'submit'}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg disabled:opacity-60"
              >
                {busy === 'submit' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                Approval ke liye bhejo
              </motion.button>
              <button onClick={() => setDraft(null)}
                className="rounded-2xl border border-slate-200 px-5 py-2.5 text-[13.5px] font-bold text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── list ── */}
      <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[16px] font-extrabold text-slate-800">
            {isSuperAdmin ? 'Saare blogs' : 'Mere blogs'}
          </h2>
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[12.5px] font-bold text-slate-600 hover:bg-slate-50">
            <RefreshCw size={14} /> Refresh
          </motion.button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-[13px] font-medium text-slate-500">
            <Loader2 size={20} className="mx-auto mb-2 animate-spin text-brand-500" /> Load ho raha hai…
          </div>
        ) : loadErr ? (
          <div className="rounded-2xl bg-rose-500/8 p-4 text-[13px] font-medium text-rose-600">{loadErr}</div>
        ) : !posts.length ? (
          <div className="py-10 text-center">
            <div className="mb-2 text-3xl">📝</div>
            <div className="text-[13.5px] font-bold text-slate-700">Abhi koi blog nahi</div>
            <div className="text-[12.5px] text-slate-500">
              {isSuperAdmin ? 'Jab employee blog bhejenge, yahan dikhenge.' : 'Upar topic daal ke AI se blog banao.'}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {posts.map((p) => (
              <motion.div key={p.id} layout
                className="row-glow flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/60 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-extrabold text-slate-800">{p.title}</div>
                  <div className="text-[12px] font-medium text-slate-500">
                    {p.category}{p.loc ? ` · ${p.loc}` : ''}
                    {isSuperAdmin && p.authorName ? ` · ✍️ ${p.authorName}` : ''}
                  </div>
                </div>
                <span className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${statusTone[p.status] || 'bg-slate-500/10 text-slate-600'}`}>
                  {statusLabel[p.status] || p.status}
                </span>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => setPreview(p)} title="Padho"
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                    <Eye size={15} />
                  </button>
                  {p.status === 'approved' && (
                    <a href={blogLiveUrl(p.slug)} target="_blank" rel="noreferrer" title="Website pe dekho"
                      className="rounded-lg border border-slate-200 p-2 text-emerald-600 hover:bg-emerald-50">
                      <ExternalLink size={15} />
                    </a>
                  )}
                  {isSuperAdmin && p.status === 'pending' && (
                    <>
                      <motion.button whileTap={{ scale: 0.95 }} onClick={() => decide(p, 'approve')} disabled={busy === p.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-[12.5px] font-bold text-white disabled:opacity-60">
                        {busy === p.id ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Approve
                      </motion.button>
                      <motion.button whileTap={{ scale: 0.95 }} onClick={() => decide(p, 'reject')} disabled={busy === p.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 px-3 py-2 text-[12.5px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60">
                        <X size={14} /> Reject
                      </motion.button>
                    </>
                  )}
                  {isSuperAdmin && (
                    <button onClick={() => remove(p)} title="Delete"
                      className="rounded-lg border border-slate-200 p-2 text-rose-500 hover:bg-rose-50">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* read modal */}
      <AnimatePresence>
        {preview && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setPreview(null)}
            className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-6 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="scroll-area max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-1 flex items-start justify-between gap-4">
                <h3 className="text-[19px] font-extrabold text-slate-800">{preview.title}</h3>
                <button onClick={() => setPreview(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                  <X size={18} />
                </button>
              </div>
              <div className="mb-4 text-[12.5px] font-medium text-slate-500">
                {preview.category}{preview.loc ? ` · ${preview.loc}` : ''}
                {preview.authorName ? ` · ✍️ ${preview.authorName}` : ''}
              </div>
              {preview.excerpt && <p className="mb-4 rounded-2xl bg-brand-500/8 p-3 text-[13px] font-medium text-slate-600">{preview.excerpt}</p>}
              {(preview.body || []).map((b, i) => (
                <div key={i} className="mb-3 text-[13.5px] leading-relaxed text-slate-600">
                  {b.type === 'h2' ? <b className="text-[15px] text-slate-800">{b.text}</b>
                    : b.type === 'list' ? <ul className="list-disc pl-5">{(b.items || []).map((it, j) => <li key={j}>{it}</li>)}</ul>
                    : b.type === 'tip' ? <span className="text-brand-600">💡 {b.text}</span>
                    : b.type === 'quote' ? <em className="text-slate-500">“{b.text}”</em>
                    : <span>{b.text}</span>}
                </div>
              ))}
              {(preview.faq || []).length > 0 && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">FAQ</div>
                  {preview.faq.map((f, i) => (
                    <div key={i} className="mb-2.5">
                      <div className="text-[13.5px] font-bold text-slate-700">{f.q}</div>
                      <div className="text-[13px] text-slate-600">{f.a}</div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
