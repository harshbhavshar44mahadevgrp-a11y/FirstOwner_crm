import { useState } from 'react'
import { motion } from 'motion/react'
import { Lock, User, MailCheck, ArrowRight, ShieldCheck } from 'lucide-react'
import { apiForgotPassword, apiResetPassword } from '../../lib/authApi'

/*
 * Super Admin ka Forgot Password — Login screen ke andar do step.
 *
 *   1) username  → reset code pehle se tay email par jata hai
 *   2) code + naya password → password badal jata hai, saari purani session
 *      mar jaati hain, aur user wapas login karta hai.
 *
 * Email yahan se nahi jaata (na dikhaya jaata, na bheja jaata) — server apne
 * paas rakhe address par hi bhejta hai, warna jo bhi ye form khole wo code
 * apne inbox me mangwa leta.
 */

const Field = ({ icon: Icon, label, children }) => (
  <div>
    <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-slate-600">
      <Icon size={14} className="text-[#2D6795]" /> {label}
    </label>
    <div className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm transition-all focus-within:border-[#2D6795] focus-within:ring-4 focus-within:ring-[#2D6795]/15">
      {children}
    </div>
  </div>
)

const input = 'w-full bg-transparent text-[14px] font-bold text-slate-800 placeholder:font-medium placeholder:text-slate-400 focus:outline-none'

export default function ForgotPassword({ onBack }) {
  const [step, setStep] = useState('ask')     // ask → code → done
  const [username, setUsername] = useState('')
  const [sent, setSent] = useState(null)      // { challengeId, masked }
  const [code, setCode] = useState('')
  const [pwd, setPwd] = useState('')
  const [pwd2, setPwd2] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const requestCode = async (e) => {
    e.preventDefault()
    if (!username.trim()) return setError('Username likhein')
    setError(''); setLoading(true)
    try {
      setSent(await apiForgotPassword(username.trim()))
      setStep('code')
      setCode('')
    } catch (err) {
      setError(err.message || 'Code bhej nahi paye')
    }
    setLoading(false)
  }

  const submitReset = async (e) => {
    e.preventDefault()
    if (pwd.length < 8) return setError('Naya password kam se kam 8 character ka ho')
    if (pwd !== pwd2) return setError('Dono password ek jaise nahi hain')
    // challengeId nahi mili — matlab is username ka reset nahi ban sakta. Server
    // ye farq nahi batata, isliye yahan bhi wahi generic error.
    if (!sent?.challengeId) return setError('Galat code. Dubara code mangwaein.')
    setError(''); setLoading(true)
    try {
      await apiResetPassword(sent.challengeId, code, pwd)
      setStep('done')
    } catch (err) {
      setError(err.message || 'Password reset nahi hua')
    }
    setLoading(false)
  }

  const Err = () => error ? (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-3.5 text-[12.5px] font-bold text-rose-700 shadow-sm"
    >
      <p>{error}</p>
    </motion.div>
  ) : null

  const Back = ({ label = '← Wapas login par', onClick = onBack }) => (
    <button type="button" onClick={onClick} className="w-full text-center text-[11.5px] font-bold text-slate-400 hover:text-slate-600">
      {label}
    </button>
  )

  if (step === 'done') {
    return (
      <div className="mt-7 space-y-4.5">
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.08] p-4">
          <p className="flex items-center gap-2 text-[13px] font-extrabold text-emerald-700">
            <ShieldCheck size={16} /> Password badal gaya
          </p>
          <p className="mt-1 text-[12px] font-medium leading-relaxed text-slate-600">
            Naye password se login karein. Jo device pehle se logged in the, wo
            sab logout ho gaye hain.
          </p>
        </div>
        <Back label="Login par jaayein" />
      </div>
    )
  }

  if (step === 'code') {
    return (
      <form onSubmit={submitReset} className="mt-7 space-y-4.5" autoComplete="off">
        <div className="rounded-2xl border border-[#2D6795]/20 bg-[#2D6795]/[0.06] p-4">
          <p className="flex items-center gap-2 text-[13px] font-extrabold text-[#1C4364]">
            <MailCheck size={16} className="text-[#2D6795]" /> Email par code gaya
          </p>
          <p className="mt-1 text-[12px] font-medium leading-relaxed text-slate-600">
            6 digit ka code <b className="font-extrabold">{sent?.masked || 'registered email'}</b> par
            bheja gaya hai. 15 minute me expire ho jayega.
          </p>
        </div>

        <Field icon={Lock} label="Reset Code">
          <input
            autoFocus
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
            placeholder="------"
            inputMode="numeric"
            autoComplete="one-time-code"
            className="tnum w-full bg-transparent text-center text-[22px] font-extrabold tracking-[0.5em] text-slate-800 placeholder:tracking-[0.4em] placeholder:text-slate-300 focus:outline-none"
          />
        </Field>

        <Field icon={Lock} label="Naya Password">
          <input
            type="password" value={pwd} autoComplete="new-password"
            onChange={(e) => { setPwd(e.target.value); setError('') }}
            placeholder="Kam se kam 8 character" className={input}
          />
        </Field>

        <Field icon={Lock} label="Naya Password Dobara">
          <input
            type="password" value={pwd2} autoComplete="new-password"
            onChange={(e) => { setPwd2(e.target.value); setError('') }}
            placeholder="Wahi password dobara" className={input}
          />
        </Field>

        <Err />

        <motion.button
          type="submit"
          disabled={loading || code.length !== 6}
          whileHover={{ y: -2, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2D6795] to-[#1C4364] px-6 py-3.5 text-[14.5px] font-extrabold text-white shadow-lg disabled:opacity-50"
        >
          {loading ? 'Set ho raha hai…' : <>Password Reset Karein <ArrowRight size={18} /></>}
        </motion.button>

        <Back label="← Code dobara mangwaana hai" onClick={() => { setStep('ask'); setError('') }} />
      </form>
    )
  }

  return (
    <form onSubmit={requestCode} className="mt-7 space-y-4.5" autoComplete="off">
      <div className="rounded-2xl border border-[#2D6795]/20 bg-[#2D6795]/[0.06] p-4">
        <p className="flex items-center gap-2 text-[13px] font-extrabold text-[#1C4364]">
          <ShieldCheck size={16} className="text-[#2D6795]" /> Super Admin password reset
        </p>
        <p className="mt-1 text-[12px] font-medium leading-relaxed text-slate-600">
          Reset code Super Admin ke registered email par hi jata hai. Baaki
          sabka password Super Admin → User Management se badalta hai.
        </p>
      </div>

      <Field icon={User} label="Super Admin Username">
        <input
          autoFocus value={username} autoComplete="off"
          onChange={(e) => { setUsername(e.target.value); setError('') }}
          placeholder="Enter username" className={input}
        />
      </Field>

      <Err />

      <motion.button
        type="submit"
        disabled={loading}
        whileHover={{ y: -2, scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2D6795] to-[#1C4364] px-6 py-3.5 text-[14.5px] font-extrabold text-white shadow-lg disabled:opacity-50"
      >
        {loading ? 'Code bheja ja raha hai…' : <>Reset Code Bhejein <ArrowRight size={18} /></>}
      </motion.button>

      <Back />
    </form>
  )
}
