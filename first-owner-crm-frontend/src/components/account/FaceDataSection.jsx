// ─────────────────────────────────────────────────────────────────────────────
// FaceDataSection.jsx — "Mera Face Data" — My Profile ka block.
//
// Face data employee ka apna hai. DPDP Act 2023 me ye "sensitive personal data"
// hai, matlab har employee ko ye haq hai ki:
//   • use pata ho ki uska data rakha gaya hai
//   • wo jab chahe use hata sake
//
// Isliye ye block sirf dikhawa nahi hai — delete button sach me server se
// embedding hata deta hai, aur uske baad camera use pehchanna band kar deta hai.
// Password se login aur manual attendance phir bhi chalti rehti hai.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import { ScanFace, Trash2, ShieldCheck, CheckCircle2, Info } from 'lucide-react'
import { useAuth } from '../../context/Auth'
import { useCrmUI } from '../../context/CrmUI'
import { listFaceProfiles, deleteFaceProfile } from '../../lib/faceApi'

const fmt = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export default function FaceDataSection() {
  const { currentUser } = useAuth()
  const { toast, confirm } = useCrmUI()
  const [mine, setMine] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!currentUser?.id) return
    setLoading(true)
    try {
      const all = await listFaceProfiles()
      setMine(all.find((p) => String(p.userId) === String(currentUser.id)) || null)
    } catch { /* चुपचाप — ye block optional hai */ }
    setLoading(false)
  }, [currentUser])

  useEffect(() => { load() }, [load])

  const remove = async () => {
    const ok = await confirm({
      title: 'Apna face data delete karein?',
      message: 'Camera se attendance lagna band ho jayegi. Password login aur manual attendance pehle jaisa chalta rahega. Baad me dobara enroll karwa sakte ho.',
      confirmLabel: 'Delete karo',
    })
    if (!ok) return
    try {
      await deleteFaceProfile({ actorId: currentUser.id, userId: currentUser.id })
      setMine(null)
      toast('Aapka face data delete ho gaya', 'success')
    } catch (e) {
      toast(e.message || 'Delete nahi ho paya', 'error')
    }
  }

  if (!currentUser || loading) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
      className="glass-strong glass-sheen depth-1 rounded-3xl p-5"
    >
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-lg">
          <ScanFace size={21} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Mera Face Data</h3>
          <p className="mt-0.5 text-[12px] font-medium text-slate-500">
            Camera se attendance lagane ke liye rakha gaya data — aapka apna hai.
          </p>
        </div>
        {mine && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand-500/12 px-2.5 py-1 text-[11px] font-bold text-brand-600 ring-1 ring-brand-500/25">
            <CheckCircle2 size={12} /> Enrolled
          </span>
        )}
      </div>

      {mine ? (
        <>
          <div className="mt-4 rounded-2xl border border-slate-200/70 bg-white/50 px-3.5 py-3">
            <p className="text-[12.5px] font-bold text-slate-700">{mine.samples} angle registered</p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
              Enroll: {fmt(mine.createdAt)}
              {mine.enrolledBy ? ` · by ${mine.enrolledBy}` : ''}
            </p>
          </div>

          <button
            onClick={remove}
            className="mt-3 flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold text-slate-500 ring-1 ring-slate-300/50 transition-colors hover:bg-rose-500/10 hover:text-rose-600 hover:ring-rose-400/40"
          >
            <Trash2 size={14} /> Mera face data delete karo
          </button>
        </>
      ) : (
        <p className="mt-4 flex items-start gap-2 rounded-2xl border border-dashed border-slate-300/70 px-3.5 py-3 text-[12px] font-medium text-slate-500">
          <Info size={15} className="mt-0.5 shrink-0 text-slate-400" />
          Aapka face abhi register nahi hua. Chahiye to Admin se bolo — Face Attendance
          section se 30 second me ho jata hai. Ye poori tarah aapki marzi par hai.
        </p>
      )}

      <p className="mt-3.5 flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-slate-400">
        <ShieldCheck size={13} className="mt-0.5 shrink-0 text-brand-400" />
        Aapki photo nahi rakhi jaati — sirf chehre ke numbers, jinse chehra wapas nahi banaya
        ja sakta. Ye numbers kabhi kisi doosre employee ke device par nahi jaate. Attendance
        ke waqt li gayi photo sirf Admin ke record me rehti hai.
      </p>
    </motion.div>
  )
}
