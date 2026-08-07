// ─────────────────────────────────────────────────────────────────────────────
// FaceAttendance.jsx — "Face Attendance" section. SIRF SUPER ADMIN.
//
// Kaam ka tareeka:
//   1. Super Admin ek baar sabke chehre enroll karta hai (Face Enroll tab)
//   2. Roz subah ek laptop par "Camera (Kiosk)" tab khula rakha jaata hai
//   3. Employee aa kar chehra dikhata hai → uski attendance lag jaati hai,
//      aur wo seedha usi employee ki Attendance me dikhne lagti hai
//   4. "Aaj ka Record" me har entry ki photo + match % — audit ke liye
//
// Employee/Admin ke nav me ye section hai hi nahi (roles.js) — sirf Super Admin
// ke laptop par khulta hai, isliye koi apne aap enroll ya chhed-chhad nahi kar
// sakta.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  ScanFace, UserCheck, Camera, Trash2, ShieldCheck, Users, Clock,
  AlertTriangle, CheckCircle2, LogIn, LogOut, RefreshCw,
} from 'lucide-react'
import StatCards from '../components/staff/StatCards'
import UserAvatar from '../components/ui/UserAvatar'
import FaceCheckIn from '../components/face/FaceCheckIn'
import FaceEnrollModal from '../components/face/FaceEnrollModal'
import { useAuth } from '../context/Auth'
import { useCrmUI } from '../context/CrmUI'
import { useCrmCollection } from '../lib/useCrmCollection'
import { listFaceProfiles, deleteFaceProfile, facePhotoSrc } from '../lib/faceApi'
import { todayISO, timeLabel } from '../lib/employeeRules'

const TABS = [
  { id: 'kiosk',  label: 'Camera (Kiosk)', icon: Camera },
  { id: 'enroll', label: 'Face Enroll',    icon: UserCheck },
  { id: 'record', label: 'Aaj ka Record',  icon: Clock },
]

export default function FaceAttendance() {
  const { users, currentUser, roleId } = useAuth()
  const { toast, confirm } = useCrmUI()
  // Page hi sirf super-admin ke nav me hai; server bhi enroll par role check
  // karta hai, isliye ye do-tarfa taala hai.
  const isAdmin = roleId === 'super-admin' || roleId === 'admin'

  const [tab, setTab] = useState('kiosk')
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [enrollFor, setEnrollFor] = useState(null)

  const { rows: attendance, reload: reloadAttendance } = useCrmCollection('attendance')

  const loadProfiles = useCallback(async () => {
    setLoading(true)
    try { setProfiles(await listFaceProfiles()) }
    catch (e) { toast(e.message || 'Face list load nahi hui', 'error') }
    setLoading(false)
  }, [toast])

  useEffect(() => { loadProfiles() }, [loadProfiles])

  /* Jinka chehra register ho sakta hai */
  const staff = useMemo(
    () => (users || []).filter((u) => u.status === 'Active' && (u.role === 'employee' || u.role === 'admin')),
    [users],
  )
  const enrolledIds = useMemo(() => new Set(profiles.map((p) => String(p.userId))), [profiles])

  /* Aaj ke face check-in */
  const today = todayISO()
  const todayFace = useMemo(() => (attendance || [])
    .filter((r) => r.date === today && (r.inFace || r.outFace))
    .sort((a, b) => String(b.markedAt || '').localeCompare(String(a.markedAt || ''))),
    [attendance, today])

  const cards = [
    { id: 'enrolled', label: 'Face Enrolled', value: profiles.length,
      icon: ScanFace, grad: 'from-brand-500 to-accent-500', glow: 'rgba(45,103,149,0.32)' },
    { id: 'pending', label: 'Enroll Baaki', value: Math.max(0, staff.length - profiles.length),
      icon: Users, grad: 'from-amber-500 to-orange-500', glow: 'rgba(179,154,99,0.32)' },
    { id: 'today', label: 'Aaj Face se Aaye', value: todayFace.length,
      icon: CheckCircle2, grad: 'from-brand-500 to-brand-700', glow: 'rgba(45,103,149,0.32)' },
  ]

  const removeFace = async (p) => {
    const ok = await confirm({
      title: 'Face data hatayein?',
      message: `${p.name} ka face data delete ho jayega. Wo camera se attendance nahi laga payenge (manual check-in chalta rahega).`,
      confirmLabel: 'Delete',
    })
    if (!ok) return
    try {
      await deleteFaceProfile({ actorId: currentUser?.id, userId: p.userId })
      await loadProfiles()
      toast('Face data delete ho gaya', 'success')
    } catch (e) { toast(e.message || 'Delete nahi ho paya', 'error') }
  }

  const visibleTabs = TABS

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-5">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="flex flex-wrap items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-lg">
            <ScanFace size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] font-extrabold tracking-tight text-slate-800">Face Attendance</h2>
            <p className="mt-0.5 text-[12.5px] font-medium text-slate-500">
              Camera ke saamne aao, aankh jhapko — attendance lag jayegi. Pehli baar Check-In, dusri baar Check-Out.
            </p>
          </div>
          {isAdmin && (
            <button onClick={() => { loadProfiles(); reloadAttendance?.() }}
              className="glass flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-[12.5px] font-bold text-brand-600">
              <RefreshCw size={14} /> Refresh
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {visibleTabs.map((t) => {
            const on = tab === t.id
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold transition-all ${
                  on ? 'bg-gradient-to-r from-brand-600 to-accent-500 text-white shadow-lg'
                     : 'glass text-slate-600 hover:text-slate-800'
                }`}>
                <t.icon size={15} /> {t.label}
              </button>
            )
          })}
        </div>
      </motion.div>

      {isAdmin && <StatCards cards={cards} />}

      <AnimatePresence mode="wait">
        {/* ══ KIOSK ══════════════════════════════════════════════════════ */}
        {tab === 'kiosk' && (
          <motion.div key="kiosk" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <FaceCheckIn
              enrolledCount={loading ? null : profiles.length}
              onGoToEnroll={() => setTab('enroll')}
            />

            <div className="glass-strong depth-1 rounded-3xl p-5">
              <h3 className="text-[14.5px] font-extrabold text-slate-800">Kaise use karein</h3>
              <ol className="mt-3 space-y-2.5 text-[12.5px] font-medium text-slate-600">
                {[
                  'Roz subah ek laptop par ye tab khula rakho (Super Admin login rahega).',
                  'Employee camera ke saamne aaye — chehre ka ghera hara ho jayega.',
                  'Do baar aankh jhapke — isse pata chalta hai ki asli insaan hai, photo nahi.',
                  'Naam aur time screen par aayega, aur wahi attendance us employee ki Attendance me dikhne lagegi.',
                  'Shaam ko dobara chehra dikhaye to Check-Out ho jayega (ghante bhi count honge).',
                ].map((s, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-lg bg-brand-500/12 text-[10.5px] font-extrabold text-brand-600">
                      {i + 1}
                    </span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>

              {profiles.length === 0 && !loading && (
                <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-500/10 px-3.5 py-3 text-[12px] font-semibold text-amber-700">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  Abhi kisi ka chehra register nahi hua. Pehle <b className="font-extrabold">Face Enroll</b> tab
                  se sabka chehra add karo, tabhi camera pehchanega.
                </p>
              )}

              <p className="mt-4 flex items-start gap-1.5 border-t border-slate-200/70 pt-3 text-[11px] font-medium leading-relaxed text-slate-400">
                <ShieldCheck size={13} className="mt-0.5 shrink-0 text-brand-400" />
                Chehra pehchanne ka faisla server par hota hai — kisi ka face data doosre ke
                laptop par nahi jata. Har check-in ki photo record hoti hai.
              </p>
            </div>
          </motion.div>
        )}

        {/* ══ ENROLL ═════════════════════════════════════════════════════ */}
        {tab === 'enroll' && isAdmin && (
          <motion.div key="enroll" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="glass-strong depth-1 rounded-3xl p-5">
            <p className="text-[12.5px] font-medium text-slate-500">
              Har employee ka chehra ek baar register karo — 4 angle se, 30 second ka kaam.
              <b className="text-slate-700"> Employee ki marzi zaroori hai</b> (face data unka apna hai;
              wo kabhi bhi My Profile se hata sakte hain).
            </p>

            <div className="mt-4 space-y-2">
              {loading && <p className="text-[12.5px] font-semibold text-slate-400">Load ho raha hai…</p>}

              {!loading && staff.length === 0 && (
                <p className="rounded-2xl border border-dashed border-slate-300/70 py-6 text-center text-[12.5px] font-semibold text-slate-400">
                  Koi active employee nahi mila
                </p>
              )}

              {staff.map((u) => {
                const p = profiles.find((x) => String(x.userId) === String(u.id))
                return (
                  <div key={u.id}
                    className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 transition-colors ${
                      p ? 'border-brand-500/25 bg-brand-500/[0.05]' : 'border-slate-200/70 bg-white/50'
                    }`}>
                    <UserAvatar user={u} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-slate-800">{u.name}</p>
                      <p className="text-[11px] font-medium text-slate-400">
                        {p
                          ? `${p.samples} angle registered · ${new Date(p.updatedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`
                          : 'Abhi register nahi hua'}
                      </p>
                    </div>

                    {p ? (
                      <>
                        <span className="flex items-center gap-1 rounded-full bg-brand-500/12 px-2.5 py-1 text-[11px] font-bold text-brand-600 ring-1 ring-brand-500/25">
                          <CheckCircle2 size={12} /> Ready
                        </span>
                        <button onClick={() => setEnrollFor(u)}
                          className="rounded-xl px-3 py-1.5 text-[12px] font-bold text-slate-500 hover:text-brand-600">
                          Dobara
                        </button>
                        <button onClick={() => removeFace(p)} title="Face data hatao"
                          className="grid h-8 w-8 place-items-center rounded-xl text-slate-400 hover:bg-rose-500/10 hover:text-rose-500">
                          <Trash2 size={15} />
                        </button>
                      </>
                    ) : (
                      <button onClick={() => setEnrollFor(u)}
                        className="flex items-center gap-1.5 rounded-xl bg-brand-500/12 px-3.5 py-2 text-[12.5px] font-bold text-brand-600 ring-1 ring-brand-500/25 transition-colors hover:bg-brand-500/20">
                        <ScanFace size={14} /> Face Enroll
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </motion.div>
        )}

        {/* ══ RECORD ═════════════════════════════════════════════════════ */}
        {tab === 'record' && isAdmin && (
          <motion.div key="record" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="glass-strong depth-1 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[14.5px] font-extrabold text-slate-800">Aaj ki Face Check-Ins</h3>
                <p className="mt-0.5 text-[12px] font-medium text-slate-500">
                  Har entry ki photo — ek nazar me dekh lo kaun asli hai
                </p>
              </div>
              <span className="tnum rounded-full bg-brand-500/12 px-3 py-1 text-[12px] font-extrabold text-brand-600">
                {todayFace.length}
              </span>
            </div>

            {todayFace.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-slate-300/70 py-8 text-center text-[12.5px] font-semibold text-slate-400">
                Aaj abhi tak kisi ne face se attendance nahi lagayi
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {todayFace.map((r) => {
                  const f = r.outFace || r.inFace
                  const isOut = !!r.outFace
                  const score = Math.round((f?.faceScore || 0) * 100)
                  const low = score < 94
                  return (
                    <div key={r.id} className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white/60">
                      <div className="relative bg-slate-100" style={{ aspectRatio: '4/3' }}>
                        {f?.facePhoto ? (
                          <img src={facePhotoSrc(f.facePhoto)} alt={r.emp} loading="lazy"
                            className="h-full w-full object-cover" />
                        ) : (
                          <div className="grid h-full place-items-center text-slate-300"><Camera size={26} /></div>
                        )}
                        <span className={`absolute left-2 top-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white ${
                          isOut ? 'bg-slate-700/85' : 'bg-brand-600/90'
                        }`}>
                          {isOut ? <LogOut size={10} /> : <LogIn size={10} />} {isOut ? 'OUT' : 'IN'}
                        </span>
                        <span className={`absolute right-2 top-2 tnum rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                          low ? 'bg-amber-400 text-amber-950' : 'bg-white/90 text-slate-700'
                        }`}>
                          {score}%
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-[12.5px] font-bold text-slate-800">{r.emp}</p>
                        <p className="tnum text-[11px] font-semibold text-slate-400">
                          {timeLabel(isOut ? r.outTime : r.inTime)}
                          {low ? <span className="ml-1 font-extrabold text-amber-600">· check karo</span> : null}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <FaceEnrollModal
        open={!!enrollFor}
        user={enrollFor}
        actorId={currentUser?.id}
        onDone={() => { loadProfiles(); toast('Face register ho gaya', 'success') }}
        onClose={() => setEnrollFor(null)}
      />
    </motion.div>
  )
}
