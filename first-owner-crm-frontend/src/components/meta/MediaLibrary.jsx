import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X, UploadCloud, Image as ImageIcon, Film, Search, Trash2, Check,
  Loader2, RefreshCw, FolderOpen, HardDriveDownload,
} from 'lucide-react'
import { listMedia, uploadMedia, deleteMedia, mediaSrc, prettySize } from '../../lib/mediaApi'
import { useCrmUI } from '../../context/CrmUI'
import { useAuth } from '../../context/Auth'

/*
 * Server ki Media Library — photos + videos jo CRM ke uploads/ folder me rehte
 * hain. Kisi bhi machine se upload karo, har machine par dikhega.
 *
 * Props:
 *   open        — modal khula hai ya nahi
 *   onClose()   — band karo
 *   onSelect(m) — media chuna gaya (row: { id, name, url, kind, size, … })
 *   selectedId  — abhi kaunsa chuna hua hai (tick dikhane ke liye)
 *   accept      — 'all' | 'image' | 'video'
 *   folder      — naye uploads is folder me tag honge (e.g. 'Meta Ads')
 */

const FILTERS = [
  { id: 'all', label: 'Sab', icon: FolderOpen },
  { id: 'image', label: 'Photos', icon: ImageIcon },
  { id: 'video', label: 'Videos', icon: Film },
]

export default function MediaLibrary({
  open, onClose, onSelect, selectedId = '', accept = 'all', folder = '',
}) {
  const { toast } = useCrmUI()
  const { currentUser } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [kind, setKind] = useState(accept === 'all' ? 'all' : accept)
  const [q, setQ] = useState('')
  const [progress, setProgress] = useState(null)   // null | 0-100
  const [dragging, setDragging] = useState(false)
  const [busyId, setBusyId] = useState('')
  const fileRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await listMedia())
    } catch (e) {
      toast(e.message || 'Media load nahi hui', 'error')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { if (open) load() }, [open, load])

  // Esc se band ho — modal me expected behaviour hai.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return items
      .filter((m) => (accept === 'all' ? true : m.kind === accept))
      .filter((m) => (kind === 'all' ? true : m.kind === kind))
      .filter((m) => (!needle ? true : m.name.toLowerCase().includes(needle) || (m.folder || '').toLowerCase().includes(needle)))
  }, [items, kind, q, accept])

  const doUpload = async (files) => {
    const list = Array.from(files || [])
    if (!list.length) return
    setProgress(0)
    try {
      const { media, errors } = await uploadMedia(list, {
        uploadedBy: currentUser?.name || currentUser?.username || '',
        folder,
        onProgress: setProgress,
      })
      // Naya media list ke upar — server bhi newest-first hi bhejta hai.
      setItems((s) => [...media, ...s])
      if (media.length) toast(`${media.length} file server par upload ho gayi ✅`, 'success')
      errors?.forEach((err) => toast(err, 'warn'))
      // Ek hi file thi to seedha use select kar do — ek click bachta hai.
      if (media.length === 1 && (accept === 'all' || media[0].kind === accept)) onSelect?.(media[0])
    } catch (e) {
      toast(e.message || 'Upload fail ho gaya', 'error')
    } finally {
      setProgress(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const doDelete = async (m) => {
    if (!window.confirm(`"${m.name}" server se permanently delete kar dein?`)) return
    setBusyId(m.id)
    try {
      await deleteMedia(m.id)
      setItems((s) => s.filter((x) => x.id !== m.id))
      toast('Media delete ho gaya', 'success')
    } catch (e) {
      toast(e.message || 'Delete nahi hua', 'error')
    } finally {
      setBusyId('')
    }
  }

  const acceptAttr =
    accept === 'image' ? 'image/*' : accept === 'video' ? 'video/*' : 'image/*,video/*'

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] grid place-items-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />

          <motion.div
            initial={{ opacity: 0, y: 26, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); doUpload(e.dataTransfer.files) }}
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-brand-500/20 bg-slate-900/80 px-5 py-3.5 backdrop-blur">
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#1877F2] to-violet-500 text-white shadow-sm">
                  <HardDriveDownload size={16} strokeWidth={2.2} />
                </div>
                <div>
                  <h3 className="text-[15px] font-extrabold tracking-tight text-slate-100">Media Library</h3>
                  <p className="text-[11.5px] font-medium text-slate-400">
                    Server par rakhi photos &amp; videos — har machine par same
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={load} disabled={loading}
                  className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-700 transition-colors hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50">
                  <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                </button>
                <button onClick={onClose}
                  className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-700 transition-colors hover:bg-slate-800 hover:text-slate-200">
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-b border-slate-700/50 bg-slate-900/60 px-5 py-3">
              {accept === 'all' && (
                <div className="flex gap-1 rounded-xl bg-slate-800/70 p-1">
                  {FILTERS.map((f) => {
                    const Icon = f.icon
                    return (
                      <button key={f.id} onClick={() => setKind(f.id)}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition-all ${
                          kind === f.id ? 'bg-[#1877F2] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>
                        <Icon size={13} /> {f.label}
                      </button>
                    )
                  })}
                </div>
              )}

              <div className="field flex min-w-[180px] flex-1 items-center gap-2 rounded-xl px-3 py-2">
                <Search size={14} className="shrink-0 text-slate-500" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="File ka naam dhoondo…"
                  className="w-full bg-transparent text-[12.5px] font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none" />
              </div>

              <input ref={fileRef} type="file" multiple accept={acceptAttr} className="hidden"
                onChange={(e) => doUpload(e.target.files)} />
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                onClick={() => fileRef.current?.click()} disabled={progress !== null}
                className="shine flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1877F2] to-violet-500 px-4 py-2 text-[12.5px] font-extrabold text-white shadow-lg disabled:opacity-60"
                style={{ boxShadow: '0 10px 24px rgba(24,119,242,0.4)' }}>
                {progress !== null
                  ? <><Loader2 size={14} className="animate-spin" /> {progress}%</>
                  : <><UploadCloud size={15} strokeWidth={2.3} /> Upload</>}
              </motion.button>
            </div>

            {/* Upload progress */}
            {progress !== null && (
              <div className="h-1 w-full shrink-0 bg-slate-800">
                <motion.div className="h-full bg-gradient-to-r from-[#1877F2] to-violet-500"
                  animate={{ width: `${progress}%` }} transition={{ duration: 0.2 }} />
              </div>
            )}

            {/* Grid */}
            <div className="scroll-area relative flex-1 overflow-y-auto bg-slate-900/50 p-5">
              {dragging && (
                <div className="pointer-events-none absolute inset-3 z-10 grid place-items-center rounded-2xl border-2 border-dashed border-[#1877F2] bg-[#1877F2]/10 backdrop-blur-sm">
                  <p className="flex items-center gap-2 text-[14px] font-extrabold text-[#1877F2]">
                    <UploadCloud size={20} /> Files yahan chhod do
                  </p>
                </div>
              )}

              {loading && !items.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="aspect-square animate-pulse rounded-2xl bg-slate-800/70" />
                  ))}
                </div>
              ) : !shown.length ? (
                <button onClick={() => fileRef.current?.click()}
                  className="grid w-full place-items-center rounded-2xl border-2 border-dashed border-slate-700 py-14 transition-colors hover:border-[#1877F2] hover:bg-[#1877F2]/5">
                  <UploadCloud size={30} className="text-slate-600" />
                  <p className="mt-3 text-[13.5px] font-extrabold text-slate-300">
                    {items.length ? 'Is filter me kuch nahi mila' : 'Abhi library khaali hai'}
                  </p>
                  <p className="mt-1 text-[11.5px] font-medium text-slate-500">
                    Photos ya videos yahan drag karo, ya click karke choose karo
                  </p>
                  <p className="mt-2 text-[10.5px] font-semibold text-slate-600">
                    JPG · PNG · WEBP · GIF · AVIF (15 MB tak) · MP4 · MOV · WEBM (200 MB tak)
                  </p>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {shown.map((m) => {
                    const active = m.id === selectedId
                    return (
                      <motion.div key={m.id} layout whileHover={{ y: -3 }}
                        className={`group relative overflow-hidden rounded-2xl ring-2 transition-all ${
                          active ? 'ring-[#1877F2]' : 'ring-transparent hover:ring-slate-600'}`}>
                        <button onClick={() => { onSelect?.(m); onClose?.() }} className="block w-full text-left">
                          <div className="relative aspect-square w-full overflow-hidden bg-slate-800">
                            {m.kind === 'video' ? (
                              <>
                                {/* preload=metadata → poster ke liye pehla frame, poori video download kiye bina */}
                                <video src={mediaSrc(m.url)} preload="metadata" muted playsInline
                                  className="h-full w-full object-cover" />
                                <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[9.5px] font-bold text-white backdrop-blur">
                                  <Film size={9} /> VIDEO
                                </span>
                              </>
                            ) : (
                              <img src={mediaSrc(m.url)} alt={m.name} loading="lazy"
                                className="h-full w-full object-cover" />
                            )}
                            {active && (
                              <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-[#1877F2] text-white shadow-md">
                                <Check size={13} strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <div className="bg-slate-800/70 px-2 py-1.5">
                            <p className="truncate text-[10.5px] font-bold text-slate-200">{m.name}</p>
                            <p className="text-[9.5px] font-semibold text-slate-500">{prettySize(m.size)}</p>
                          </div>
                        </button>

                        <button onClick={() => doDelete(m)} disabled={busyId === m.id}
                          title="Server se delete karo"
                          className="absolute left-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-lg bg-slate-900/80 text-rose-300 opacity-0 backdrop-blur transition-opacity hover:bg-rose-500 hover:text-white group-hover:opacity-100">
                          {busyId === m.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                        </button>
                      </motion.div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-brand-500/20 bg-slate-900/80 px-5 py-3 backdrop-blur">
              <p className="text-[11.5px] font-semibold text-slate-400">
                {shown.length} file{shown.length === 1 ? '' : 's'} · server storage
              </p>
              <button onClick={onClose}
                className="glass rounded-2xl px-5 py-2 text-[12.5px] font-bold text-slate-300 transition-colors hover:text-slate-100">
                Band karo
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
