import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Link2, KeyRound, ShieldCheck, CheckCircle2, XCircle, Eye, EyeOff, Save,
  Facebook, Instagram, Plus, Trash2, BadgeCheck, Wallet, Server, Building2,
  Hash, Unplug, CircleDollarSign, RefreshCw, Info, ExternalLink, Sparkles,
} from 'lucide-react'
import { useCrmUI } from '../../context/CrmUI'
import { formatINR } from '../../lib/format'
import { saveAccountToServer, verifyTokenOnServer, disconnectOnServer } from '../../data/metaConfig'
import Select from '../ui/Select'

function Card({ icon: Icon, title, subtitle, grad, children, right }) {
  return (
    <div className="glass-strong glass-sheen depth-2 rounded-3xl p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${grad} text-white shadow-lg`}><Icon size={18} strokeWidth={2.1} /></div>
          <div>
            <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">{title}</h3>
            {subtitle && <p className="text-[12px] font-medium text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {right}
      </div>
      {children}
    </div>
  )
}

function Field({ label, icon: Icon, children, hint }) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {Icon && <Icon size={12} className="text-[#1877F2]" />} {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[11px] font-medium text-slate-400">{hint}</p>}
    </div>
  )
}

export default function Settings({ account, setAccount, connected, setConnected }) {
  const { toast, confirm } = useCrmUI()
  const [form, setForm] = useState(account)
  const [showToken, setShowToken] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  /* ---- REAL token verification — runs on the server (no CORS block) ---- */
  const verify = async () => {
    if (!form.accessToken?.trim() && !form.hasToken) { toast('Pehle apna Access Token daalo', 'warn'); return }
    setVerifying(true)
    try {
      const acc = await verifyTokenOnServer(form.accessToken?.trim())
      setForm(acc); setAccount(acc)
      toast(`Verified ✅ — connected as ${acc.verifiedName}`, 'success')
    } catch (e) {
      setForm((f) => ({ ...f, verified: false, verifiedName: '', verifiedId: '' }))
      toast(`Token invalid: ${e.message}`, 'error')
    }
    setVerifying(false)
  }

  const save = async () => {
    try {
      const acc = await saveAccountToServer(form)
      setForm(acc); setAccount(acc)
      toast(acc.connected ? 'Meta account save ho gaya ✅' : 'Details save ho gayi — token + Ad Account ID daalne par connect hoga', acc.connected ? 'success' : 'info')
    } catch (e) {
      toast(e.message || 'Save nahi ho paya', 'error')
    }
  }

  const disconnect = async () => {
    const ok = await confirm({ title: 'Disconnect Meta account?', message: 'Saved token aur account details CRM se hat jaayengi.', confirmLabel: 'Disconnect' })
    if (ok) {
      try {
        const cleared = await disconnectOnServer()
        setForm(cleared); setAccount(cleared)
        toast('Meta account disconnect ho gaya', 'success')
      } catch (e) {
        toast(e.message || 'Disconnect nahi ho paya', 'error')
      }
    }
  }

  /* ---- Connected pages editing ---- */
  const patchPage = (id, k, v) => setConnected((ps) => ps.map((p) => (p.id === id ? { ...p, [k]: k === 'followers' || k === 'reach' ? Number(v) || 0 : v } : p)))
  const addPage = () => {
    const id = 'pg' + Date.now().toString().slice(-5)
    setConnected((ps) => [...ps, { id, type: 'facebook', name: '', handle: '', followers: 0, reach: 0, verified: false, linked: true }])
    toast('Nayi page row add ki — details bhar do', 'info')
  }
  const delPage = async (p) => {
    const ok = await confirm({ title: 'Remove this page?', message: p.name ? `"${p.name}" hat jaayega.` : 'Empty row', confirmLabel: 'Remove' })
    if (ok) { setConnected((ps) => ps.filter((x) => x.id !== p.id)); toast('Page removed', 'success') }
  }

  const isConnected = form.connected
  const isVerified = form.verified

  return (
    <div className="space-y-5">
      {/* Status banner */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-xl ${isVerified ? 'bg-gradient-to-br from-emerald-500 to-teal-600' : isConnected ? 'bg-gradient-to-br from-[#1877F2] to-indigo-600' : 'bg-gradient-to-br from-slate-500 to-slate-700'}`}>
        <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 backdrop-blur">
              {isVerified ? <BadgeCheck size={24} /> : isConnected ? <Link2 size={24} /> : <Unplug size={24} />}
            </div>
            <div>
              <p className="text-[17px] font-extrabold tracking-tight">
                {isVerified ? `Connected as ${form.verifiedName}` : isConnected ? 'Account details saved' : 'Not connected yet'}
              </p>
              <p className="text-[12.5px] font-medium text-white/80">
                {isVerified ? `Meta ID ${form.verifiedId} · token verified` : isConnected ? 'Token save hai — "Verify" dabao live check ke liye' : 'Apna Ad Account ID + Access Token daalo neeche'}
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-[12px] font-bold backdrop-blur">
            <span className={`h-2 w-2 rounded-full ${isConnected ? 'bg-emerald-300 animate-pulse' : 'bg-white/60'}`} />
            {isVerified ? 'Verified' : isConnected ? 'Saved' : 'Disconnected'}
          </span>
        </div>
      </motion.div>

      {/* Credentials */}
      <Card icon={KeyRound} title="Connect Your Meta Account" subtitle="Apni asli ID aur token yahan daalo — server par safe save hota hai" grad="from-[#1877F2] to-indigo-500"
        right={isConnected ? <button onClick={disconnect} className="flex items-center gap-1.5 rounded-xl bg-rose-500/10 px-3 py-1.5 text-[12px] font-bold text-rose-600 hover:bg-rose-500/20 transition-colors"><Unplug size={13} /> Disconnect</button> : null}>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Business Account Name" icon={Building2}>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={form.businessName} onChange={(e) => set('businessName', e.target.value)} placeholder="e.g. First Owner"
                className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
            </div>
          </Field>
          <Field label="Ad Account ID" icon={Hash} hint="Ads Manager → top-left me act_XXXXXXXX">
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={form.adAccountId} onChange={(e) => set('adAccountId', e.target.value)} placeholder="act_1028943771"
                className="w-full bg-transparent font-mono text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
            </div>
          </Field>
          <Field label="Access Token" icon={KeyRound} hint={form.hasToken ? 'Token server par safe saved hai — badalna ho to hi naya daalo' : 'developers.facebook.com/tools/explorer se generate karo (ads_management scope)'}>
            <div className="field flex items-center gap-2 rounded-xl px-3 py-2.5">
              <input type={showToken ? 'text' : 'password'} value={form.accessToken} onChange={(e) => set('accessToken', e.target.value)} placeholder={form.hasToken ? '•••••••• (saved)' : 'EAAG… long token'}
                className="w-full bg-transparent font-mono text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
              <button onClick={() => setShowToken((s) => !s)} className="shrink-0 text-slate-400 hover:text-slate-600 transition-colors">{showToken ? <EyeOff size={15} /> : <Eye size={15} />}</button>
            </div>
          </Field>
          <Field label="App ID (optional)" icon={Hash}>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={form.appId} onChange={(e) => set('appId', e.target.value)} placeholder="1234567890"
                className="w-full bg-transparent font-mono text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
            </div>
          </Field>
          <Field label="Default Page ID (optional)" icon={Facebook}>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={form.pageId} onChange={(e) => set('pageId', e.target.value)} placeholder="Page ID jise ads chalengi"
                className="w-full bg-transparent font-mono text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
            </div>
          </Field>
          <Field label="Currency" icon={CircleDollarSign}>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <Select value={form.currency} onChange={(e) => set('currency', e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none">
                {['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
          </Field>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.96 }} disabled={verifying} onClick={verify}
            className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg disabled:opacity-70"
            style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
            {verifying ? <><motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}><RefreshCw size={15} /></motion.span> Verifying…</> : <><ShieldCheck size={16} /> Verify Token (live)</>}
          </motion.button>
          <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.96 }} onClick={save}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#1877F2] to-violet-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 26px rgba(24,119,242,0.4)' }}>
            <Save size={16} /> Save &amp; Connect
          </motion.button>
          <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-400"><ShieldCheck size={13} /> Token server par encrypted save hota hai</span>
        </div>
      </Card>

      {/* Wallet / billing settings */}
      <Card icon={Wallet} title="Wallet &amp; Billing Values" subtitle="Prepaid account ka wallet balance Meta API nahi deta — Wallet Balance yahan khud bharna padta hai" grad="from-cyan-500 to-sky-500">
        <div className="grid gap-3.5 sm:grid-cols-3">
          {[
            { k: 'balance', label: 'Wallet Balance' },
            { k: 'spentThisMonth', label: 'Spent This Month' },
            { k: 'spendCap', label: 'Monthly Spend Cap' },
            { k: 'creditLine', label: 'Credit Line' },
          ].map((f) => (
            <Field key={f.k} label={f.label} icon={CircleDollarSign}>
              <div className="field flex items-center gap-1 rounded-xl px-3 py-2.5">
                <span className="text-[14px] font-extrabold text-slate-400">₹</span>
                <input type="number" value={form[f.k]} onChange={(e) => set(f.k, Math.max(0, Number(e.target.value)))}
                  className="w-full bg-transparent text-[14px] font-extrabold text-slate-700 focus:outline-none tnum" />
              </div>
            </Field>
          ))}
        </div>
        <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.96 }} onClick={save}
          className="mt-4 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-sky-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
          style={{ boxShadow: '0 10px 26px rgba(82,168,146,0.4)' }}>
          <Save size={16} /> Save Values
        </motion.button>
      </Card>

      {/* Connected pages editor */}
      <Card icon={Link2} title="Connected Pages & Instagram" subtitle="Apne asli FB pages / IG accounts add / edit karo" grad="from-violet-500 to-fuchsia-500"
        right={<button onClick={addPage} className="flex items-center gap-1.5 rounded-xl glass px-3 py-1.5 text-[12.5px] font-bold text-slate-600 hover:text-[#1877F2] transition-colors"><Plus size={14} /> Add Page</button>}>
        <div className="space-y-2.5">
          <AnimatePresence mode="popLayout">
            {connected.map((p) => (
              <motion.div key={p.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
                className="glass glass-sheen rounded-2xl p-3.5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  {/* type toggle */}
                  <div className="flex shrink-0 gap-1 rounded-xl bg-slate-500/8 p-1">
                    <button onClick={() => patchPage(p.id, 'type', 'facebook')} className={`grid h-8 w-8 place-items-center rounded-lg transition-all ${p.type === 'facebook' ? 'bg-[#1877F2] text-white shadow-sm' : 'text-slate-400'}`}><Facebook size={15} /></button>
                    <button onClick={() => patchPage(p.id, 'type', 'instagram')} className={`grid h-8 w-8 place-items-center rounded-lg transition-all ${p.type === 'instagram' ? 'bg-gradient-to-br from-amber-400 via-rose-500 to-purple-600 text-white shadow-sm' : 'text-slate-400'}`}><Instagram size={15} /></button>
                  </div>
                  <div className="field flex flex-1 items-center rounded-xl px-3 py-2">
                    <input value={p.name} onChange={(e) => patchPage(p.id, 'name', e.target.value)} placeholder="Page name"
                      className="w-full bg-transparent text-[13px] font-bold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
                  </div>
                  <div className="field flex items-center rounded-xl px-3 py-2 sm:w-40">
                    <span className="text-[12px] font-bold text-slate-400">@</span>
                    <input value={p.handle} onChange={(e) => patchPage(p.id, 'handle', e.target.value)} placeholder="handle"
                      className="w-full bg-transparent text-[12.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
                  </div>
                  <div className="field flex items-center rounded-xl px-3 py-2 sm:w-32">
                    <input type="number" value={p.followers} onChange={(e) => patchPage(p.id, 'followers', e.target.value)} placeholder="followers"
                      className="w-full bg-transparent text-[12.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none tnum" />
                  </div>
                  <button onClick={() => delPage(p)} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {connected.length === 0 && <p className="py-6 text-center text-[12.5px] font-semibold text-slate-400">Koi page nahi — "Add Page" se apna FB/IG add karo.</p>}
        </div>
      </Card>

      {/* Live ads bridge — honest explainer */}
      <Card icon={Server} title="Real Ads Bridge (live spend)" subtitle="Server bridge ready hai — ab sirf sahi permissions wala token chahiye" grad="from-amber-500 to-orange-500"
        right={<span className="flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1.5 text-[11.5px] font-bold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Backend ready</span>}>
        <div className="space-y-2.5">
          {[
            { icon: Server, t: 'Backend server (token safe) — ho gaya ✅', d: 'Server ab Meta Graph API se seedha baat karta hai aur token encrypted rakhta hai. Browser se call nahi jaati, isliye CORS wali dikkat khatam.' },
            { icon: BadgeCheck, t: 'Meta Developer App + permissions', d: 'developers.facebook.com pe app banao aur "ads_management" + "pages_read_engagement" scope ka token generate karo. Business verification ke bina Meta ye scope nahi deta.' },
            { icon: Link2, t: 'Token yahan daalo', d: 'Upar Ad Account ID + Access Token daal ke "Verify Token" dabao — verify hote hi Overview / Campaigns / Audiences / Pages me tumhara asli Meta data aane lagega.' },
          ].map((s, i) => {
            const Icon = s.icon
            return (
              <div key={i} className="flex gap-3 rounded-2xl bg-white/50 p-3.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm"><Icon size={16} /></div>
                <div>
                  <p className="text-[13px] font-extrabold text-slate-800"><span className="text-slate-400">Step {i + 1} · </span>{s.t}</p>
                  <p className="mt-0.5 text-[12px] font-medium leading-snug text-slate-500">{s.d}</p>
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-gradient-to-r from-[#1877F2]/8 to-violet-500/8 px-4 py-3">
          <Info size={15} className="mt-0.5 shrink-0 text-[#1877F2]" />
          <p className="text-[12px] font-medium text-slate-600">
            <span className="font-bold text-slate-700">Abhi:</span> token verify hote hi Overview, Campaigns, Audiences aur Pages me asli Meta data padhkar dikhega. <span className="font-bold text-slate-700">Wallet ke numbers</span> abhi manual hi rehte hain — Meta ka billing data alag business verification maangta hai.
          </p>
        </div>
      </Card>
    </div>
  )
}
