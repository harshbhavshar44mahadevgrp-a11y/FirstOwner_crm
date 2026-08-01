import { useState, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import { KeyRound, Eye, EyeOff, Check, ShieldCheck, History, Monitor } from 'lucide-react'
import { useAuth } from '../../context/Auth'
import { useCrmUI } from '../../context/CrmUI'
import { apiChangePassword, apiLoginHistory } from '../../lib/authApi'

/*
 * SecuritySection — My Profile ka "Security" block.
 *   • Password change (purana verify karke)
 *   • Login history (apne last logins — device + time)
 */

const deviceOf = (ua = '') => {
  if (/mobile|android|iphone/i.test(ua)) return 'Mobile'
  if (/tablet|ipad/i.test(ua)) return 'Tablet'
  return 'Computer'
}
const browserOf = (ua = '') => {
  if (/edg/i.test(ua)) return 'Edge'
  if (/chrome/i.test(ua)) return 'Chrome'
  if (/firefox/i.test(ua)) return 'Firefox'
  if (/safari/i.test(ua)) return 'Safari'
  return 'Browser'
}
const fmt = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function PwdInput({ value, onChange, placeholder }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200/80 bg-white/70 px-3.5 py-2.5 pr-10 text-[13px] font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-400/50" />
      <button type="button" onClick={() => setShow((s) => !s)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
        {show ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  )
}

export default function SecuritySection() {
  const { currentUser } = useAuth()
  const { toast } = useCrmUI()
  const [oldP, setOldP] = useState('')
  const [newP, setNewP] = useState('')
  const [confirmP, setConfirmP] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState([])

  const loadHistory = useCallback(async () => {
    if (!currentUser?.id) return
    try { setHistory(await apiLoginHistory(currentUser.id)) } catch { /* ignore */ }
  }, [currentUser])

  useEffect(() => { loadHistory() }, [loadHistory])

  const change = async () => {
    if (newP.length < 6) { toast('Naya password kam se kam 6 character ka ho', 'error'); return }
    if (newP !== confirmP) { toast('Naya password aur confirm match nahi kar rahe', 'error'); return }
    setBusy(true)
    try {
      await apiChangePassword(currentUser.id, oldP, newP)
      setOldP(''); setNewP(''); setConfirmP('')
      toast('Password badal gaya ✅ — agli baar naye password se login karein', 'success')
    } catch (e) { toast(e.message, 'error') }
    setBusy(false)
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Change password */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-sm"><KeyRound size={16} /></div>
          <div>
            <h3 className="text-[14.5px] font-extrabold text-slate-800">Password Change</h3>
            <p className="text-[11.5px] font-medium text-slate-500">Apna password khud badlo — surakshit rahо</p>
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[12px] font-bold text-slate-600">Purana password</label>
            <PwdInput value={oldP} onChange={(e) => setOldP(e.target.value)} placeholder="Abhi ka password" />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-bold text-slate-600">Naya password</label>
            <PwdInput value={newP} onChange={(e) => setNewP(e.target.value)} placeholder="Kam se kam 6 character" />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-bold text-slate-600">Naya password dobara</label>
            <PwdInput value={confirmP} onChange={(e) => setConfirmP(e.target.value)} placeholder="Confirm" />
          </div>
          <motion.button whileTap={{ scale: 0.97 }} onClick={change} disabled={busy || !oldP || !newP}
            className="shine flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg disabled:opacity-50">
            <Check size={15} /> {busy ? 'Badal raha hai…' : 'Password Update Karo'}
          </motion.button>
        </div>
      </motion.div>

      {/* Login history */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.05 }}
        className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm"><History size={16} /></div>
          <div>
            <h3 className="text-[14.5px] font-extrabold text-slate-800">Login History</h3>
            <p className="text-[11.5px] font-medium text-slate-500">Aapke recent logins — koi anjaan dikhe to password badlein</p>
          </div>
        </div>
        {history.length === 0 ? (
          <p className="py-6 text-center text-[12.5px] font-medium text-slate-400">Abhi koi login record nahi.</p>
        ) : (
          <div className="scroll-area max-h-64 space-y-1.5 overflow-y-auto">
            {history.map((h, i) => (
              <div key={h.id || i} className="flex items-center gap-3 rounded-2xl bg-white/45 px-3.5 py-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-500/12 text-slate-500"><Monitor size={14} /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold text-slate-800">{deviceOf(h.ua)} · {browserOf(h.ua)}</p>
                  <p className="text-[11px] font-semibold text-slate-500">{fmt(h.at)}</p>
                </div>
                {i === 0 && <span className="flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-600"><ShieldCheck size={11} /> Latest</span>}
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  )
}
