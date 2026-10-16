import { useState } from 'react'
import { motion } from 'motion/react'
import {
  User, Lock, ArrowRight, Eye, EyeOff, ShieldCheck,
  BarChart3, FileText, MessageSquare, ShieldAlert, Sparkles, CheckCircle2, Globe, HelpCircle
} from 'lucide-react'
import { useAuth } from '../context/Auth'
import { LogoMark } from '../components/Logo'
import RoleSelect from '../components/ui/RoleSelect'
import { portalLogin } from '../lib/crmApi'
import ForgotPassword from '../components/account/ForgotPassword'

export default function Login({ onPortal }) {
  const { login, verifyLoginOtp } = useAuth()
  const [selectedRole, setSelectedRole] = useState('')
  const [creds, setCreds] = useState({ user: '', pass: '' })
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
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
      try { await portalLogin(creds.user, creds.pass); onPortal?.() }
      catch (err) { setError(err.message) }
      return setLoading(false)
    }
    const res = await login(creds.user, creds.pass)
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
    if (!res.ok) setError(res.error || 'Code verify nahi hua')
  }

  const backToPassword = () => {
    setOtp(null); setCode(''); setError('')
    setCreds((c) => ({ ...c, pass: '' }))
  }

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-slate-950 font-sans">
      {/* Background Animated Gradient Mesh */}
      <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#1C4364] via-[#0F2438] to-[#08121B]" />

      <div className="relative z-10 grid h-full w-full overflow-hidden lg:grid-cols-[1.15fr_1fr]">
        
        {/* ============================================================
           LEFT BRAND PANEL — Steel Ocean Blue & Feature Showcase
           ============================================================ */}
        <div className="relative hidden h-full overflow-hidden bg-gradient-to-br from-[#2D6795] via-[#1C4364] to-[#0F2438] p-12 text-white lg:flex lg:flex-col justify-between border-r border-white/10">
          
          {/* Decorative Glowing Orbs */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-96 w-96 rounded-full bg-[#5993BF]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-12 h-80 w-80 rounded-full bg-[#2D6795]/30 blur-3xl" />
          <div className="pointer-events-none absolute top-1/2 left-1/3 h-64 w-64 rounded-full bg-cyan-400/10 blur-2xl" />

          {/* Top Brand Header */}
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 shadow-lg">
                <LogoMark variant="light" style={{ width: 30 }} />
              </div>
              <div>
                <p className="text-[22px] font-extrabold leading-none tracking-tight">
                  First Owner <span className="text-[#8EB6D4]">Tech</span>
                </p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.22em] text-white/70">
                  Media Command Center
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold backdrop-blur-md border border-white/15 text-white">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>v2.0 Live System</span>
            </div>
          </div>

          {/* Center Main Headline & Feature Cards Grid */}
          <div className="relative my-auto py-8">
            <div className="inline-flex items-center gap-2 rounded-full bg-cyan-400/15 px-4 py-1.5 text-xs font-extrabold text-cyan-200 backdrop-blur-md border border-cyan-400/30 mb-5">
              <Sparkles size={14} className="text-cyan-300" />
              <span>ALL-IN-ONE ENTERPRISE CRM</span>
            </div>

            <h2 className="text-[38px] font-extrabold leading-[1.18] tracking-tight text-white max-w-xl">
              We Build <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#8EB6D4] to-cyan-200">Creative Businesses</span>,<br />
              One System at a Time.
            </h2>
            
            <p className="mt-4 max-w-lg text-[14.5px] font-medium leading-relaxed text-slate-200/90">
              Control client inquiries, Meta Ads leads, developer workflows, brochures, and finances from one unified secure portal.
            </p>

            {/* Feature Cards Grid (Replaces Empty Space with Premium Visuals) */}
            <div className="mt-8 grid grid-cols-2 gap-4 max-w-xl">
              <div className="group rounded-2xl bg-white/10 p-4 backdrop-blur-md border border-white/15 transition-all hover:bg-white/15 hover:border-white/30">
                <div className="mb-2.5 grid h-9 w-9 place-items-center rounded-xl bg-[#2D6795] text-white shadow-md">
                  <BarChart3 size={18} />
                </div>
                <h4 className="text-[13.5px] font-extrabold text-white">Meta Ads Manager</h4>
                <p className="mt-1 text-[11.5px] font-medium text-slate-300/80">Real-time spend & lead conversion tracking</p>
              </div>

              <div className="group rounded-2xl bg-white/10 p-4 backdrop-blur-md border border-white/15 transition-all hover:bg-white/15 hover:border-white/30">
                <div className="mb-2.5 grid h-9 w-9 place-items-center rounded-xl bg-cyan-600 text-white shadow-md">
                  <FileText size={18} />
                </div>
                <h4 className="text-[13.5px] font-extrabold text-white">Brochure Studio</h4>
                <p className="mt-1 text-[11.5px] font-medium text-slate-300/80">Instant PDF brochure creation engine</p>
              </div>

              <div className="group rounded-2xl bg-white/10 p-4 backdrop-blur-md border border-white/15 transition-all hover:bg-white/15 hover:border-white/30">
                <div className="mb-2.5 grid h-9 w-9 place-items-center rounded-xl bg-emerald-600 text-white shadow-md">
                  <MessageSquare size={18} />
                </div>
                <h4 className="text-[13.5px] font-extrabold text-white">WhatsApp Agent</h4>
                <p className="mt-1 text-[11.5px] font-medium text-slate-300/80">Automated lead qualification & chat</p>
              </div>

              <div className="group rounded-2xl bg-white/10 p-4 backdrop-blur-md border border-white/15 transition-all hover:bg-white/15 hover:border-white/30">
                <div className="mb-2.5 grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-md">
                  <ShieldAlert size={18} />
                </div>
                <h4 className="text-[13.5px] font-extrabold text-white">Secure Login</h4>
                <p className="mt-1 text-[11.5px] font-medium text-slate-300/80">Secure login + encrypted session</p>
              </div>
            </div>
          </div>

          {/* Bottom Footer Details */}
          <div className="relative pt-6 border-t border-white/15 flex items-center justify-between text-xs font-semibold text-slate-300/80">
            <span>First Owner Media Pvt. Ltd. &middot; All Rights Reserved</span>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-400" />
              <span>SSL 256-bit Encrypted</span>
            </div>
          </div>
        </div>


        {/* ============================================================
           RIGHT LOGIN PANEL — Soft Ice-Blue Gradient Canvas & Glass Card
           ============================================================ */}
        <div className="relative flex h-full w-full items-center justify-center p-6 sm:p-12 overflow-y-auto bg-gradient-to-br from-[#F2F6FA] via-[#E6EEF5] to-[#DCE7F0]">
          
          {/* Soft Background Orbs behind card */}
          <div className="pointer-events-none absolute top-10 right-10 h-72 w-72 rounded-full bg-[#2D6795]/15 blur-3xl" />
          <div className="pointer-events-none absolute bottom-10 left-10 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />

          {/* Floating Glassmorphic Login Card Container */}
          <div className="relative w-full max-w-md">
            
            {/* Main Card */}
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="relative overflow-hidden rounded-[2.5rem] border border-white/80 bg-white/80 p-8 sm:p-10 shadow-2xl backdrop-blur-2xl"
              style={{ boxShadow: '0 25px 60px -15px rgba(28, 67, 100, 0.18)' }}
            >
              {/* Card Sheen Edge */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/60 to-transparent opacity-70" />

              <div className="relative z-10">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-[28px] font-extrabold tracking-tight text-slate-900">
                      Welcome <span className="text-[#2D6795]">back</span> 👋
                    </h1>
                    <p className="mt-1 text-[13.5px] font-semibold text-slate-500">
                      Select role, username aur password enter karein
                    </p>
                  </div>
                </div>

                {/* Password bhool gaye (super admin) — email par reset code */}
                {forgot ? (
                <ForgotPassword onBack={() => { setForgot(false); setError('') }} />
                ) : otp ? (
                <form onSubmit={submitOtp} className="mt-7 space-y-4.5" autoComplete="off">
                  <div className="rounded-2xl border border-[#2D6795]/20 bg-[#2D6795]/[0.06] p-4">
                    <p className="flex items-center gap-2 text-[13px] font-extrabold text-[#1C4364]">
                      <ShieldCheck size={16} className="text-[#2D6795]" /> Mobile verification
                    </p>
                    <p className="mt-1 text-[12px] font-medium leading-relaxed text-slate-600">
                      {otp.masked
                        ? <>6 digit ka code <b className="font-extrabold tnum">{otp.masked}</b> par bheja gaya hai. 5 minute me expire ho jayega.</>
                        : <>Aapke registered mobile par 6 digit ka code bheja gaya hai.</>}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-slate-600">
                      <Lock size={14} className="text-[#2D6795]" /> Verification Code
                    </label>
                    <div className="flex items-center rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm transition-all focus-within:border-[#2D6795] focus-within:ring-4 focus-within:ring-[#2D6795]/15">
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
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2D6795] to-[#1C4364] px-6 py-3.5 text-[14.5px] font-extrabold text-white shadow-lg disabled:opacity-50"
                  >
                    {loading ? 'Verify ho raha hai…' : <>Verify &amp; Sign In <ArrowRight size={18} /></>}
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
                      <ShieldCheck size={14} className="text-[#2D6795]" /> Select Role
                    </label>
                    <RoleSelect value={selectedRole} onChange={handleRoleSelect} />
                  </div>

                  {/* Username Field */}
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider text-slate-600">
                      <User size={14} className="text-[#2D6795]" /> Username
                    </label>
                    <div className="group flex items-center rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm transition-all focus-within:border-[#2D6795] focus-within:ring-4 focus-within:ring-[#2D6795]/15 hover:border-slate-300">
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
                      <Lock size={14} className="text-[#2D6795]" /> Password
                    </label>
                    <div className="group flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/90 px-4 py-3 shadow-sm transition-all focus-within:border-[#2D6795] focus-within:ring-4 focus-within:ring-[#2D6795]/15 hover:border-slate-300">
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
                    className="shine relative flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2D6795] via-[#24547C] to-[#1C4364] px-6 py-4 text-[15px] font-extrabold text-white shadow-xl transition-all"
                    style={{ boxShadow: '0 14px 32px rgba(45, 103, 149, 0.40)' }}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Logging in...
                      </span>
                    ) : (
                      <>
                        <span>Sign In to CRM</span>
                        <ArrowRight size={18} />
                      </>
                    )}
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => { setForgot(true); setError('') }}
                    className="w-full text-center text-[11.5px] font-bold text-slate-400 hover:text-[#2D6795]"
                  >
                    Password bhool gaye? (Super Admin)
                  </button>

                </form>
                )}

                {/* Security Helper Note */}
                <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#2D6795]/15 bg-[#2D6795]/[0.06] p-4">
                  <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#2D6795]" />
                  <p className="text-[12px] font-semibold leading-relaxed text-slate-600">
                    User accounts, roles aur passwords <span className="font-bold text-[#2D6795]">Super Admin → User Management</span> se
                    manage hote hain. Login help chahiye? Admin se contact karein.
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
                className="flex items-center gap-1.5 hover:text-[#2D6795] transition-colors cursor-pointer"
              >
                <Globe size={14} /> firstonwertech.com
              </a>
              <span className="flex items-center gap-1.5 hover:text-[#2D6795] cursor-pointer">
                <HelpCircle size={14} /> Help Support
              </span>
            </div>

          </div>
        </div>

      </div>
    </div>
  )
}
