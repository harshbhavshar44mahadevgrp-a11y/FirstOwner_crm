// ─────────────────────────────────────────────────────────────────────────────
// PasskeySection.jsx — "Face / Fingerprint Login" — My Profile ka block.
//
//   • Is device par Face login chalu karo (password confirm karke, ek baar)
//   • Jin devices par chalu hai unki list — kab bana, kab last use hua
//   • Kisi bhi device ka access ek click me hatao
//
// Employee ka face / fingerprint SERVER PAR KABHI NAHI JATA. Wo device ke
// security chip (TPM / Secure Enclave) me hi rehta hai. Server ke paas sirf ek
// public key hoti hai, jisse kuch chura nahi ja sakta.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import {
  ScanFace, ShieldCheck, Trash2, Plus, Loader2, Check, Eye, EyeOff,
  Laptop, Smartphone, AlertTriangle,
} from 'lucide-react'
import { useAuth } from '../../context/Auth'
import { useCrmUI } from '../../context/CrmUI'
import {
  supportsPasskey, deviceHasBuiltInUnlock, registerPasskey, listPasskeys, deletePasskey,
} from '../../lib/passkeyApi'

const fmt = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

const iconFor = (label = '') => (/iphone|ipad|android|phone/i.test(label) ? Smartphone : Laptop)

export default function PasskeySection() {
  const { currentUser } = useAuth()
  const { toast, confirm } = useCrmUI()

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [hasBuiltIn, setHasBuiltIn] = useState(true)

  const supported = supportsPasskey()
  const userId = currentUser?.id

  const load = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    try {
      setRows(await listPasskeys(userId))
    } catch (e) {
      setErr(e.message || 'Passkeys load nahi ho payi.')
    }
    setLoading(false)
  }, [userId])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    let dead = false
    ;(async () => {
      if (!supported) return
      const ok = await deviceHasBuiltInUnlock()
      if (!dead) setHasBuiltIn(ok)
    })()
    return () => { dead = true }
  }, [supported])

  const add = async () => {
    if (!password.trim()) { setErr('Apna password daalo — pehchaan pakki karne ke liye.'); return }
    setBusy(true); setErr('')
    try {
      await registerPasskey({ userId, password: password.trim() })
      setPassword(''); setAdding(false)
      await load()
      toast('Ho gaya — ab Face / Fingerprint se login kar sakte ho', 'success')
    } catch (e) {
      setErr(e.message || 'Passkey banayi nahi ja saki.')
    }
    setBusy(false)
  }

  const remove = async (row) => {
    const ok = await confirm({
      title: 'Ye device hatayein?',
      message: `"${row.deviceLabel}" se Face / Fingerprint login band ho jayega. Password se login phir bhi chalega.`,
      confirmLabel: 'Hatao',
    })
    if (!ok) return
    try {
      await deletePasskey({ userId, id: row.id })
      await load()
      toast('Device hata diya', 'success')
    } catch (e) {
      // Session na ho to server password maangta hai — saaf-saaf bata dete hain.
      toast(e.message || 'Hataya nahi ja saka', 'error')
    }
  }

  if (!currentUser) return null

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
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Face / Fingerprint Login</h3>
          <p className="mt-0.5 text-[12px] font-medium text-slate-500">
            Password type kiye bina login — device khud pehchan leta hai.
          </p>
        </div>
        {rows.length > 0 && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand-500/12 px-2.5 py-1 text-[11px] font-bold text-brand-600 ring-1 ring-brand-500/25">
            <ShieldCheck size={12} /> {rows.length} device
          </span>
        )}
      </div>

      {/* Browser support nahi */}
      {!supported && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-500/10 px-3.5 py-3 text-[12px] font-semibold text-amber-700">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          Is browser me Face / Fingerprint login support nahi hai. Chrome ya Edge me kholo.
          Passkey sirf HTTPS site par chalti hai (localhost par bhi chalti hai).
        </p>
      )}

      {/* Is laptop me Hello / Touch ID nahi hai — par phone se ho sakta hai */}
      {supported && !hasBuiltIn && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-500/10 px-3.5 py-3 text-[12px] font-semibold text-amber-700">
          <Smartphone size={15} className="mt-0.5 shrink-0" />
          Is laptop me Windows Hello / fingerprint set nahi hai — koi baat nahi,{' '}
          <b className="font-extrabold">phone se ho jayega</b>. Neeche wala button dabao, screen par
          QR aayega; use apne phone se scan karke Face ID / fingerprint lagao. Aage se laptop par
          bhi wahi phone se login ho jayega.
        </p>
      )}

      {/* Registered devices */}
      <div className="mt-4 space-y-2">
        {loading && <p className="text-[12.5px] font-semibold text-slate-400">Load ho raha hai…</p>}

        {!loading && rows.length === 0 && (
          <p className="rounded-2xl border border-dashed border-slate-300/70 px-3.5 py-4 text-center text-[12.5px] font-semibold text-slate-400">
            Abhi kisi device par chalu nahi hai
          </p>
        )}

        {rows.map((r) => {
          const Icon = iconFor(r.deviceLabel)
          return (
            <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/50 px-3.5 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-500/12 text-brand-600">
                <Icon size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold text-slate-800">{r.deviceLabel}</p>
                <p className="text-[11px] font-medium text-slate-400">
                  Bana: {fmt(r.createdAt)}
                  {r.lastUsedAt ? ` · Last use: ${fmt(r.lastUsedAt)}` : ' · abhi use nahi hua'}
                </p>
              </div>
              <button
                onClick={() => remove(r)}
                title="Is device se hatao"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-500"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )
        })}
      </div>

      {/* Add */}
      {supported && (
        <div className="mt-4">
          {!adding ? (
            <motion.button
              whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
              onClick={() => { setAdding(true); setErr('') }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand-500/25 bg-brand-500/[0.06] px-5 py-3 text-[13.5px] font-extrabold text-brand-600 transition-colors hover:border-brand-500/50 hover:bg-brand-500/12"
            >
              <Plus size={16} /> Naya device jodo (laptop ya phone)
            </motion.button>
          ) : (
            <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4">
              <p className="text-[12.5px] font-bold text-slate-700">Pehchaan pakki karo</p>
              <p className="mt-0.5 text-[11.5px] font-medium text-slate-500">
                Apna CRM password ek baar daalo. Phir browser poochega — is laptop ka
                Windows Hello / fingerprint use karna hai, ya phone se QR scan karna hai.
              </p>

              <div className="relative mt-3">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setErr('') }}
                  onKeyDown={(e) => e.key === 'Enter' && !busy && add()}
                  placeholder="Apna password"
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-200/80 bg-white/70 px-3.5 py-2.5 pr-10 text-[13px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-400/50"
                />
                <button type="button" onClick={() => setShowPass((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {err && (
                <p className="mt-2.5 rounded-xl bg-rose-500/10 px-3 py-2 text-[12px] font-semibold text-rose-600">{err}</p>
              )}

              <div className="mt-3 flex gap-2.5">
                <button
                  onClick={() => { setAdding(false); setPassword(''); setErr('') }}
                  disabled={busy}
                  className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-500 transition-colors hover:text-slate-700 disabled:opacity-50"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={busy ? undefined : { y: -2 }} whileTap={busy ? undefined : { scale: 0.96 }}
                  onClick={add} disabled={busy}
                  className="shine flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-5 py-2.5 text-[13px] font-extrabold text-white shadow-lg disabled:opacity-60"
                >
                  {busy
                    ? <><Loader2 size={15} className="animate-spin" /> Device se pooch rahe hain…</>
                    : <><Check size={15} /> Chalu Karo</>}
                </motion.button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Kaunsa tarika milega — ye device ka hardware decide karta hai, CRM nahi.
          Bina iske log sochte hain ki "face" option kahin chhupa hua hai. */}
      <div className="mt-4 rounded-2xl border border-slate-200/70 bg-white/50 p-3.5">
        <p className="text-[11.5px] font-extrabold uppercase tracking-wide text-slate-500">
          Kis device par kya milega
        </p>
        <div className="mt-2 space-y-1.5 text-[11.5px] font-medium text-slate-600">
          <p className="flex gap-2">
            <Smartphone size={14} className="mt-0.5 shrink-0 text-brand-500" />
            <span><b className="font-bold text-slate-700">Phone</b> — Face ID / face unlock ya fingerprint.
              Laptop par QR aayega, phone se scan karke chehra dikha do.</span>
          </p>
          <p className="flex gap-2">
            <Laptop size={14} className="mt-0.5 shrink-0 text-brand-500" />
            <span><b className="font-bold text-slate-700">Laptop</b> — face tabhi jab usme
              <b className="font-bold text-slate-700"> IR camera</b> ho (Windows Hello ki zarurat).
              Normal webcam se face nahi hota. Fingerprint reader ho to wo chalega, warna PIN.</span>
          </p>
        </div>
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-slate-400">
        <ShieldCheck size={13} className="mt-0.5 shrink-0 text-brand-400" />
        Face, fingerprint ya PIN — kuch bhi ho, wo server par kabhi nahi jata. Sab device ke
        security chip me hi rehta hai; server ke paas sirf ek public key hoti hai. Password se
        login hamesha chalta rahega, isliye device kho jaye to bhi aap bahar nahi honge.
      </p>
    </motion.div>
  )
}
