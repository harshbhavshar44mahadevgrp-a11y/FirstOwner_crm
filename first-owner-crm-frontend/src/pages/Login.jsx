import { useState } from 'react'
import { motion } from 'motion/react'
import {
  User, Lock, ArrowRight, Eye, EyeOff, ShieldCheck,
  CheckCircle2, Globe, HelpCircle
} from 'lucide-react'
import { useAuth } from '../context/Auth'
import { LogoMark } from '../components/Logo'
import RoleSelect from '../components/ui/RoleSelect'
import { portalLogin } from '../lib/crmApi'
import ForgotPassword from '../components/account/ForgotPassword'

export default function Login({ onPortal }) {
  const { login, verifyLoginOtp, authError } = useAuth()
  const [selectedRole, setSelectedRole] = useState('')
  const [creds, setCreds] = useState({ user: '', pass: '' })
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState(authError || '')
  const [loading, setLoading] = useState(false)
  // Password sahi hone ke baad ka doosra step — mobile par aaya 6 digit code.
  // Jab tak ye null hai, CRM khula hi nahi hai.
  const [otp, setOtp] = useState(null)   // { challengeId, masked }
  const [code, setCode] = useState('')
  // Super admin ka password reset — email par code.
  const [forgot, setForgot] = useState(false)
  const handleRoleSelect = (roleId) => {
    setSelectedRole(roleId)
    setError('')
    setCreds((c) => ({ ...c, user: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    // Attendance Portal ka apna ek login hai — CRM account nahi
    if (selectedRole === 'attendance') {
      try { await portalLogin(creds.user.trim(), creds.pass.trim()); onPortal?.() }
      catch (err) { setError(err.message) }
      return setLoading(false)
    }
    // Leading/trailing spaces are almost always a copy-paste accident — ignore them.
    const res = await login(creds.user.trim(), creds.pass.trim())
    setLoading(false)
    if (!res.ok) return setError(res.error || 'Login failed')
    // Code maanga gaya hai — abhi andar nahi jaana.
    if (res.needsOtp) { setOtp({ challengeId: res.challengeId, masked: res.masked }); setCode('') }
  }

  const submitOtp = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const res = await verifyLoginOtp(otp.challengeId, code)
    setLoading(false)
    if (!res.ok) setError(res.error || 'Code verification failed')
  }

  const backToPassword = () => {
    setOtp(null); setCode(''); setError('')
    setCreds((c) => ({ ...c, pass: '' }))
  }

  // Greeting follows the clock, so the first screen of the day feels different each time
  const hr = new Date().getHours()
  const hello = hr < 12 ? 'GOOD MORNING.' : hr < 17 ? 'GOOD AFTERNOON.' : 'GOOD EVENING.'
  const MODULES = ['Leads', 'Sales Portal', 'Follow-ups', 'Meta Ads', 'Brochures', 'Invoices', 'Attendance', 'Team']

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-cream font-sans">
      <div className="relative z-10 grid h-full w-full overflow-hidden lg:grid-cols-[1.15fr_1fr]">

        {/* LEFT — website hero style: lilac canvas, giant uppercase greeting */}
        <div className="relative hidden h-full flex-col justify-between overflow-hidden bg-lilac p-12 text-ink lg:flex">
          <div className="pointer-events-none absolute -right-32 top-1/3 h-[28rem] w-[28rem] rounded-full bg-white/40 blur-3xl" />

          <div className="relative flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#393a3c] shadow-lg">
              <LogoMark variant="light" style={{ width: 28 }} />
            </div>
            <div>
              <p className="font-brand text-[19px] font-extrabold leading-none tracking-tight">
                FIRST OWNER <span className="text-logo-teal">MEDIA</span>
              </p>
              <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.24em] text-ink/60">Ideas × Tech × Growth</p>
            </div>
          </div>

          <div className="relative">
            <motion.h2
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="text-[clamp(56px,6.4vw,96px)] font-medium uppercase leading-[0.92] tracking-[-0.035em]"
            >
              {hello}<br /><span className="text-wine">LET'S GROW.</span>
            </motion.h2>
            <p className="mt-6 max-w-md text-[16px] leading-relaxed text-ink-500">
              Leads, follow-ups, meetings and the whole team — one place, from wherever you work today.
            </p>
            <div className="mt-8 flex max-w-xl flex-wrap gap-2">
              {MODULES.map((m, i) => (
                <motion.span key={m}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 + i * 0.05 }}
                  className="rounded-full bg-white px-4 py-2 text-[13.5px] font-semibold text-ink shadow-sm">
                  {m}
                </motion.span>
              ))}
            </div>
          </div>

          <div className="relative flex items-center justify-between text-[12px] font-semibold text-ink/60">
            <span>First Owner Media LLP · Internal CRM</span>
            <span className="flex items-center gap-2"><CheckCircle2 size={14} className="text-logo-teal" /> Secure sign-in</span>
          </div>
        </div>

        {/* RIGHT — cream canvas, white card */}
        <div className="relative flex h-full w-full items-center justify-center overflow-y-auto bg-cream p-6 sm:p-12">
          {/* Floating Glassmorphic Login Card Container */}
          <div className="relative w-full max-w-md">
            
            {/* Main Card */}
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="relative overflow-hidden rounded-[28px] bg-white p-8 sm:p-10"
              style={{ boxShadow: '0 30px 60px -30px rgba(26, 11, 18, 0.25)' }}
            >
              {/* Card Sheen Edge */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/60 to-transparent opacity-70" />

              <div className="relative z-10">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div>
                    {/* Mobile has no left panel — show the wordmark here */}
                    <p className="mb-5 font-brand text-[15px] font-extrabold tracking-tight text-ink lg:hidden">FIRST OWNER <span className="text-logo-teal">MEDIA</span></p>
                    <h1 className="text-[34px] font-medium uppercase leading-none tracking-[-0.03em] text-ink">
                      Sign <span className="text-orange-ink">in.</span>
                    </h1>
                    <p className="mt-1 text-[13.5px] font-semibold text-slate-500">
                      Pick your role, then your username and password.
                    </p>
                  </div>
                </div>

                {/* Password bhool gaye (super admin) — email par reset code */}
                {forgot ? (
                <ForgotPassword onBack={() => { setForgot(false); setError('') }} />
                ) : otp ? (
                <form onSubmit={submitOtp} className="mt-7 space-y-4.5" autoComplete="off">
                  <div className="rounded-2xl border border-[#7b3ff2]/20 bg-[#7b3ff2]/[0.06] p-4">
                    <p className="flex items-center gap-2 text-[13px] font-extrabold text-[#5020ab]">
                      <ShieldCheck size={16} className="text-[#7b3ff2]" /> Mobile verification
                    </p>
                    <p className="mt-1 text-[12px] font-medium leading-relaxed text-slate-600">
                      {otp.masked
                        ? <>A 6-digit code was sent to <b className="font-extrabold tnum">{otp.masked}</b>. It expires in 5 minutes.</>
                        : <>A 6-digit code was sent to your registered mobile.</>}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-slate-600">
                      <Lock size={14} className="text-[#7b3ff2]" /> Verification Code
                    </label>
                    <div className="flex items-center rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm transition-all focus-within:border-[#7b3ff2] focus-within:ring-4 focus-within:ring-[#7b3ff2]/15">
                      <input
                        autoFocus
                        value={code}
                        onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }}
                        placeholder="------"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        className="tnum w-full bg-transparent text-center text-[22px] font-extrabold tracking-[0.5em] text-slate-800 placeholder:tracking-[0.4em] placeholder:text-slate-300 focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-3.5 text-[12.5px] font-bold text-rose-700 shadow-sm"
                    >
                      <p>{error}</p>
                    </motion.div>
                  )}

                  <motion.button
                    type="submit"
                    disabled={loading || code.length !== 6}
                    whileHover={{ y: -2, scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#7b3ff2] to-[#5020ab] px-6 py-3.5 text-[14.5px] font-extrabold text-white shadow-lg disabled:opacity-50"
                  >
                    {loading ? 'Verifying…' : <>Verify &amp; Sign In <ArrowRight size={18} /></>}
                  </motion.button>

                  <button
                    type="button"
                    onClick={backToPassword}
                    className="w-full text-center text-[11.5px] font-bold text-slate-400 hover:text-slate-600"
                  >
                    ← Wapas password par
                  </button>
                </form>
                ) : (
                <form onSubmit={submit} className="mt-7 space-y-4.5" autoComplete="off">
                  <input type="text" name="fakeuser" autoComplete="off" className="hidden" tabIndex={-1} aria-hidden />
                  <input type="password" name="fakepass" autoComplete="new-password" className="hidden" tabIndex={-1} aria-hidden />

                  {/* Role Selector */}
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-slate-600">
                      <ShieldCheck size={14} className="text-[#7b3ff2]" /> Select Role
                    </label>
                    <RoleSelect value={selectedRole} onChange={handleRoleSelect} />
                  </div>

                  {/* Username Field */}
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-slate-600">
                      <User size={14} className="text-[#7b3ff2]" /> Username
                    </label>
                    <div className="group flex items-center rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm transition-all focus-within:border-[#7b3ff2] focus-within:ring-4 focus-within:ring-[#7b3ff2]/15 hover:border-slate-300">
                      <input
                        value={creds.user}
                        onChange={(e) => { setCreds((c) => ({ ...c, user: e.target.value })); setError('') }}
                        placeholder="Enter username"
                        autoComplete="off"
                        name="first-owner-username"
                        className="w-full bg-transparent text-[14px] font-bold text-slate-800 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Password Field */}
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-slate-600">
                      <Lock size={14} className="text-[#7b3ff2]" /> Password
                    </label>
                    <div className="group flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm transition-all focus-within:border-[#7b3ff2] focus-within:ring-4 focus-within:ring-[#7b3ff2]/15 hover:border-slate-300">
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={creds.pass}
                        onChange={(e) => { setCreds((c) => ({ ...c, pass: e.target.value })); setError('') }}
                        placeholder="Enter password"
                        autoComplete="new-password"
                        name="first-owner-password"
                        className="w-full bg-transparent text-[14px] font-bold text-slate-800 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((s) => !s)}
                        className="text-slate-400 hover:text-slate-700 transition-colors"
                      >
                        {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* Error Notification */}
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl bg-rose-500/10 p-3.5 text-[12.5px] font-bold text-rose-700 border border-rose-500/20 shadow-sm"
                    >
                      <p>{error}</p>
                    </motion.div>
                  )}

                  {/* Submit Button */}
                  <motion.button
                    type="submit"
                    whileHover={{ y: -2, scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={loading}
                    className="relative flex w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-4 text-[15px] font-semibold text-cream shadow-[0_14px_30px_-12px_rgba(26,11,18,0.6)] transition-all hover:bg-[#2b1c23]"
                    style={{ boxShadow: '0 14px 32px rgba(123, 63, 242, 0.40)' }}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Logging in...
                      </span>
                    ) : (
                      <>
                        <span>Sign in to CRM</span>
                        <ArrowRight size={18} />
                      </>
                    )}
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => { setForgot(true); setError('') }}
                    className="w-full text-center text-[11.5px] font-bold text-slate-400 hover:text-[#7b3ff2]"
                  >
                    Forgot password? (Super Admin)
                  </button>

                </form>
                )}

                {/* Security Helper Note */}
                <div className="mt-6 flex items-start gap-3 rounded-2xl bg-cream p-4">
                  <ShieldCheck size={18} className="mt-0.5 shrink-0 text-logo-teal" />
                  <p className="text-[12px] font-semibold leading-relaxed text-slate-600">
                    User accounts, roles and passwords are managed in <span className="font-bold text-[#7b3ff2]">Super Admin → User Management</span>.
                    Need login help? Contact your admin.
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Bottom Links */}
            <div className="mt-6 flex items-center justify-between px-2 text-xs font-bold text-slate-500">
              <a
                href="https://firstonwertech.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-[#7b3ff2] transition-colors cursor-pointer"
              >
                <Globe size={14} /> firstonwertech.com
              </a>
              <span className="flex items-center gap-1.5 hover:text-[#7b3ff2] cursor-pointer">
                <HelpCircle size={14} /> Help Support
              </span>
            </div>

          </div>
        </div>

      </div>
    </div>
  )
}
