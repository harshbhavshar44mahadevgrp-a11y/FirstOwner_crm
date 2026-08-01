// ─────────────────────────────────────────────────────────────────────────────
// OfficeNetworkPanel.jsx — OFFICE NETWORK LOGIN RESTRICTION ka admin UI  [NEW]
//
// User Management page ke neeche render hota hai (wo page sirf Super Admin khol
// sakta hai). Yahan se office ke public static IP add/remove hote hain aur
// restriction ON/OFF hoti hai. Baaki koi page/nav/UI change nahi hua.
//
// Note: asli check SERVER pe hai (src/lib/officeNetwork.ts) — ye sirf config UI.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Wifi, WifiOff, Plus, Trash2, Power, ShieldCheck, Globe, Check,
  AlertTriangle, RefreshCw, Lock,
} from 'lucide-react'
import { useAuth } from '../../context/Auth'
import { ROLES } from '../../data/roles'
import {
  apiOfficeNetStatus, apiAddOfficeIp, apiAddCurrentOfficeIp,
  apiUpdateOfficeIp, apiDeleteOfficeIp, apiSaveOfficeNetConfig,
} from '../../lib/officeNetworkApi'

const emptyEntry = { label: '', value: '', note: '' }

export default function OfficeNetworkPanel() {
  const { currentUser } = useAuth()
  const actorId = currentUser?.id
  const [state, setState] = useState(null)      // server snapshot
  const [form, setForm] = useState(emptyEntry)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 2200) }
  const apply = (d) => { setState((s) => ({ ...(s || {}), ...d })); setErr('') }

  const load = useCallback(async () => {
    try { apply(await apiOfficeNetStatus()) }
    catch (e) { setErr(e.message || 'Load nahi ho paya') }
  }, [])

  useEffect(() => { load() }, [load])

  // Har action ek jaisa: busy → call → naya snapshot → toast
  const run = async (fn, okMsg) => {
    setBusy(true); setErr('')
    try { apply(await fn()); if (okMsg) flash(okMsg) }
    catch (e) { setErr(e.message || 'Action fail ho gaya') }
    finally { setBusy(false) }
  }

  if (!state) {
    return (
      <div className="glass-strong depth-1 rounded-3xl p-5 text-[13px] font-semibold text-slate-500">
        {err ? <span className="text-rose-600">{err}</span> : 'Office network settings load ho rahi hain…'}
      </div>
    )
  }

  const cfg = state.config || {}
  const entries = state.entries || []
  const envEntries = state.envEntries || []
  const activeCount = entries.filter((e) => e.status !== 'Inactive').length + envEntries.length
  const live = cfg.enabled && activeCount > 0        // restriction sach me chalu hai?
  const roles = state.enforceableRoles || ['employee']

  const saveConfig = (patch) => run(() => apiSaveOfficeNetConfig(actorId, { ...cfg, ...patch }), 'Setting saved ✅')
  const toggleRole = (r) => {
    const next = cfg.roles?.includes(r) ? cfg.roles.filter((x) => x !== r) : [...(cfg.roles || []), r]
    saveConfig({ roles: next })
  }
  const addEntry = () => {
    if (!form.value.trim()) return setErr('IP address daalo')
    run(async () => {
      const d = await apiAddOfficeIp(actorId, { ...form, label: form.label.trim() || 'Office' })
      setForm(emptyEntry)
      return d
    }, 'Office IP add ho gaya ✅')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.15 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      {/* ── Header ── */}
      <div className="flex flex-col gap-3 border-b border-white/50 bg-white/40 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg ${live ? 'from-emerald-500 to-teal-500' : 'from-slate-400 to-slate-500'}`}>
            {live ? <Wifi size={21} /> : <WifiOff size={21} />}
          </div>
          <div>
            <h3 className="text-[15.5px] font-extrabold tracking-tight text-slate-800">
              Office <span className="text-gradient">Network</span> Login Restriction
            </h3>
            <p className="text-[12px] font-medium text-slate-500">
              Employee sirf office ke internet (public static IP) se hi login kar payega
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={load} disabled={busy}
            className="glass grid h-9 w-9 place-items-center rounded-xl text-slate-500 hover:text-slate-700 disabled:opacity-40" title="Refresh">
            <RefreshCw size={15} className={busy ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => saveConfig({ enabled: !cfg.enabled })} disabled={busy}
            className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-white shadow-lg disabled:opacity-50 ${
              cfg.enabled ? 'bg-gradient-to-r from-emerald-500 to-teal-500' : 'bg-gradient-to-r from-slate-400 to-slate-500'}`}>
            <Power size={15} /> {cfg.enabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* ── Live status ── */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/70 bg-white/50 p-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Aapka current IP</p>
            <p className="mt-1 flex items-center gap-1.5 text-[15px] font-extrabold text-slate-800">
              <Globe size={14} className="text-brand-500" /> {state.myIp || '—'}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
              {state.myIpIsPrivate ? 'Local network (LAN) — public IP nahi' : state.allowedNow ? 'Whitelist me hai ✓' : 'Whitelist me nahi'}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/70 bg-white/50 p-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Allowed IP rules</p>
            <p className="mt-1 text-[15px] font-extrabold text-slate-800">{activeCount}</p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">{envEntries.length ? `${envEntries.length} .env se` : 'sab yahin se manage'}</p>
          </div>
          <div className="rounded-2xl border border-slate-200/70 bg-white/50 p-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Status</p>
            <p className={`mt-1 text-[15px] font-extrabold ${live ? 'text-emerald-600' : 'text-amber-600'}`}>
              {live ? 'Restriction LIVE' : 'Abhi band'}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
              {live ? 'employee ko office network chahiye' : 'ek bhi IP add nahi / feature OFF'}
            </p>
          </div>
        </div>

        {/* Ek bhi IP nahi hai to restriction chalu nahi hoti — ye jaan-bujh kar
            hai taaki koi galti se lock out na ho jaye. */}
        {!activeCount && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
            <p className="text-[11.5px] font-medium leading-relaxed text-slate-600">
              Abhi koi office IP add nahi hai, isliye restriction <b>band</b> hai aur sab pehle jaisa login kar
              sakte hain. Office ke Wi-Fi se ye page kholo aur <b>“Add my current IP”</b> dabao — ya ISP se mila
              public static IP neeche add karo.
            </p>
          </div>
        )}

        {/* ── Kis role pe lagega ── */}
        <div className="rounded-2xl border border-slate-200/70 bg-white/40 p-3.5">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <ShieldCheck size={12} className="text-brand-500" /> Kis role pe restriction lagegi
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {roles.map((r) => {
              const on = cfg.roles?.includes(r)
              return (
                <button key={r} onClick={() => toggleRole(r)} disabled={busy}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-bold ring-1 transition-colors disabled:opacity-50 ${
                    on ? 'bg-brand-500/15 text-brand-700 ring-brand-500/40' : 'bg-white/60 text-slate-500 ring-slate-300'}`}>
                  {on ? '✓ ' : ''}{ROLES[r]?.label || r}
                </button>
              )
            })}
            <span className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-slate-500/10 px-3 py-1.5 text-[11.5px] font-bold text-slate-500 ring-1 ring-slate-300">
              <Lock size={11} /> Super Admin &amp; Admin — hamesha exempt
            </span>
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-2">
            <input type="checkbox" checked={!!cfg.allowPrivate} disabled={busy}
              onChange={(e) => saveConfig({ allowPrivate: e.target.checked })} className="mt-0.5 h-4 w-4 accent-brand-500" />
            <span className="text-[11.5px] font-medium leading-relaxed text-slate-500">
              Local network (LAN / localhost) ko bhi office maano.
              <b className="text-slate-600"> Server par live jaane ke baad</b> ise band kar dena —
              tab hi restriction 100% sakht hoti hai. (Upar “Aapka current IP” public IP dikhne lage,
              tabhi band karna.)
            </span>
          </label>
        </div>

        {/* ── Add IP ── */}
        <div className="rounded-2xl border border-slate-200/70 bg-white/40 p-3.5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">Naya office IP add karo</p>
          <div className="grid gap-2.5 sm:grid-cols-[1fr_1.2fr_auto]">
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                placeholder="Naam (Office Fiber)"
                className="w-full bg-transparent text-[13px] font-semibold text-slate-700 placeholder:font-medium placeholder:text-slate-400 focus:outline-none" />
            </div>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                placeholder="49.36.1.10  /  49.36.1.0/24  /  49.36.1.*"
                className="w-full bg-transparent text-[13px] font-semibold text-slate-700 placeholder:font-medium placeholder:text-slate-400 focus:outline-none" />
            </div>
            <div className="flex gap-2">
              <motion.button whileTap={{ scale: 0.96 }} onClick={addEntry} disabled={busy}
                className="shine flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg disabled:opacity-50">
                <Plus size={15} /> Add
              </motion.button>
              <motion.button whileTap={{ scale: 0.96 }} disabled={busy || state.myIpIsPrivate}
                onClick={() => run(() => apiAddCurrentOfficeIp(actorId, 'Office (current IP)'), 'Current IP add ho gaya ✅')}
                title={state.myIpIsPrivate ? 'Abhi LAN se khula hai — office ke internet se live site pe karo' : 'Aapka current public IP add karo'}
                className="glass rounded-2xl px-4 py-2.5 text-[13px] font-bold text-brand-600 disabled:opacity-40">
                Add my current IP
              </motion.button>
            </div>
          </div>
          <p className="mt-2 text-[11px] font-medium text-slate-400">
            Format: single IP, CIDR block (<code>/24</code>), wildcard (<code>49.36.1.*</code>) ya range (<code>49.36.1.10-50</code>).
          </p>
        </div>

        {err && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-[12px] font-semibold text-rose-600">{err}</p>}

        {/* ── Whitelist ── */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/70">
          <div className="grid grid-cols-[1.2fr_1.3fr_0.8fr_auto] items-center gap-3 border-b border-slate-200/70 bg-white/50 px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
            <span>Label</span><span>IP / Range</span><span className="text-center">Status</span><span className="text-right">Action</span>
          </div>
          <div className="divide-y divide-slate-200/60">
            <AnimatePresence initial={false}>
              {entries.map((e) => (
                <motion.div key={e.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  className="grid grid-cols-[1.2fr_1.3fr_0.8fr_auto] items-center gap-3 bg-white/30 px-4 py-2.5">
                  <span className="truncate text-[13px] font-bold text-slate-700">{e.label}</span>
                  <span className="truncate font-mono text-[12.5px] font-semibold text-slate-600">{e.value}</span>
                  <div className="flex justify-center">
                    <button disabled={busy}
                      onClick={() => run(() => apiUpdateOfficeIp(actorId, e.id, { status: e.status === 'Active' ? 'Inactive' : 'Active' }), 'Updated')}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 disabled:opacity-50 ${
                        e.status !== 'Inactive' ? 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30' : 'bg-slate-400/15 text-slate-500 ring-slate-400/30'}`}>
                      {e.status !== 'Inactive' ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                  <div className="flex justify-end">
                    <button disabled={busy} onClick={() => run(() => apiDeleteOfficeIp(actorId, e.id), 'IP hata diya')}
                      className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-bold text-rose-600 hover:bg-rose-500/12 disabled:opacity-40">
                      <Trash2 size={13} /> Del
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* .env se aaye rules — server-owned, UI se edit nahi hote */}
            {envEntries.map((v) => (
              <div key={`env-${v}`} className="grid grid-cols-[1.2fr_1.3fr_0.8fr_auto] items-center gap-3 bg-slate-500/5 px-4 py-2.5">
                <span className="text-[13px] font-bold text-slate-500">Server (.env)</span>
                <span className="truncate font-mono text-[12.5px] font-semibold text-slate-600">{v}</span>
                <div className="flex justify-center">
                  <span className="rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-600 ring-1 ring-emerald-500/30">Active</span>
                </div>
                <span className="text-right text-[11px] font-medium text-slate-400">read-only</span>
              </div>
            ))}

            {!entries.length && !envEntries.length && (
              <div className="px-4 py-10 text-center text-[13px] font-semibold text-slate-400">
                Abhi koi office IP add nahi hai
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {msg && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}
            className="glass-strong depth-3 fixed bottom-6 left-1/2 z-[97] flex -translate-x-1/2 items-center gap-2.5 rounded-2xl px-5 py-3 text-[13px] font-bold text-emerald-600 shadow-xl">
            <Check size={18} /> {msg}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
