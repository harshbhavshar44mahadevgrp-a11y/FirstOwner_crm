import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Play, Pause, Pencil, Copy, Trash2, Plus, Facebook, Instagram, X, Check, Download,
  Search, TrendingUp, Target, Eye, MousePointerClick, Wallet, Filter, Rocket,
} from 'lucide-react'
import { useCrmUI } from '../../context/CrmUI'
import { formatINR } from '../../lib/format'
import { OBJECTIVES } from '../../data/metaAds'

const STATUS = {
  active:    { label: 'Active',    dot: 'bg-emerald-500', pill: 'text-emerald-700 bg-emerald-500/12', ring: 'rgba(53,148,99,0.4)' },
  paused:    { label: 'Paused',    dot: 'bg-amber-500',   pill: 'text-amber-700 bg-amber-500/12',     ring: 'rgba(245,158,11,0.4)' },
  draft:     { label: 'Draft',     dot: 'bg-slate-400',   pill: 'text-slate-600 bg-slate-400/15',     ring: 'rgba(110,109,98,0.3)' },
  completed: { label: 'Completed', dot: 'bg-violet-500',  pill: 'text-violet-700 bg-violet-500/12',   ring: 'rgba(179,154,99,0.4)' },
}

const OBJ = Object.fromEntries(OBJECTIVES.map((o) => [o.id, o]))
const FILTERS = ['all', 'active', 'paused', 'draft', 'completed']

function PlatformIcons({ platforms }) {
  return (
    <div className="flex items-center gap-1">
      {platforms.includes('facebook') && (
        <span className="grid h-5 w-5 place-items-center rounded-md bg-[#1877F2] text-white"><Facebook size={12} /></span>
      )}
      {platforms.includes('instagram') && (
        <span className="grid h-5 w-5 place-items-center rounded-md bg-gradient-to-br from-amber-400 via-rose-500 to-purple-600 text-white"><Instagram size={12} /></span>
      )}
    </div>
  )
}

function EditModal({ campaign, onSave, onClose }) {
  const [name, setName] = useState(campaign.name)
  const [budget, setBudget] = useState(campaign.budget)
  const [status, setStatus] = useState(campaign.status === 'draft' || campaign.status === 'completed' ? campaign.status : campaign.status)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 290, damping: 26 }}
        className="glass-strong depth-3 relative z-10 w-full max-w-lg overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-white/50 bg-white/70 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#1877F2] to-indigo-500 text-white shadow-md"><Pencil size={16} /></div>
            <div>
              <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Edit Campaign</h3>
              <p className="text-[12px] font-medium text-slate-500">Naam, budget aur status yahin se change karo</p>
            </div>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 hover:bg-slate-500/10 hover:text-slate-600 transition-colors"><X size={17} /></button>
        </div>

        <div className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><Target size={13} className="text-brand-500" /> Campaign Name</label>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 focus:outline-none" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <span className="flex items-center gap-1.5"><Wallet size={13} className="text-brand-500" /> {campaign.budgetType === 'daily' ? 'Daily' : 'Lifetime'} Budget</span>
              <span className="text-[15px] font-extrabold text-[#1877F2] tnum">₹{formatINR(budget)}</span>
            </label>
            <input
              type="range" min={campaign.budgetType === 'daily' ? 100 : 5000} max={campaign.budgetType === 'daily' ? 5000 : 100000}
              step={campaign.budgetType === 'daily' ? 50 : 1000} value={budget} onChange={(e) => setBudget(Number(e.target.value))}
              className="mt-1 w-full accent-[#1877F2]"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500"><Filter size={13} className="text-brand-500" /> Status</label>
            <div className="flex gap-2">
              {['active', 'paused', 'draft'].map((s) => (
                <button key={s} onClick={() => setStatus(s)}
                  className={`flex-1 rounded-xl px-3 py-2 text-[12.5px] font-bold capitalize transition-all ${status === s ? 'bg-gradient-to-r from-[#1877F2] to-indigo-500 text-white shadow-md' : 'glass text-slate-500 hover:text-slate-700'}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-white/50 bg-white/70 px-6 py-3.5 backdrop-blur">
          <button onClick={onClose} className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors">Cancel</button>
          <motion.button whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }}
            onClick={() => onSave({ ...campaign, name, budget, status })}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#1877F2] to-indigo-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 26px rgba(24,119,242,0.4)' }}>
            <Check size={16} /> Save Changes
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function Metric({ icon: Icon, label, value, tint }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400"><Icon size={11} /> {label}</p>
      <p className={`truncate text-[14px] font-extrabold tracking-tight tnum ${tint || 'text-slate-800'}`}>{value}</p>
    </div>
  )
}

function CampaignCard({ c, index, onToggle, onEdit, onDup, onDel, onLeads }) {
  const st = STATUS[c.status] || STATUS.draft
  const obj = OBJ[c.objective] || {}
  const running = c.status === 'active'
  const budgetPct = c.budgetType === 'lifetime' && c.budget ? Math.min(100, Math.round((c.spend / c.budget) * 100)) : null

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.45, delay: index * 0.05 }}
      whileHover={{ y: -4 }}
      className="glass-strong glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-5"
    >
      <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-50 blur-2xl transition-opacity group-hover:opacity-80" style={{ background: st.ring }} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5"><PlatformIcons platforms={c.platforms} /></div>
          <div className="min-w-0">
            <h4 className="truncate text-[15px] font-extrabold tracking-tight text-slate-800">{c.name}</h4>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${st.pill}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot} ${running ? 'animate-pulse' : ''}`} /> {st.label}
              </span>
              <span className="rounded-full bg-brand-500/10 px-2 py-0.5 text-[10.5px] font-bold text-brand-600">{obj.label || c.objective}</span>
              <span className="text-[11px] font-semibold text-slate-400">· {c.page}</span>
            </div>
          </div>
        </div>

        {/* Run / pause toggle */}
        {c.status !== 'completed' && (
          <motion.button
            whileTap={{ scale: 0.92 }} onClick={() => onToggle(c)}
            className={`flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-[12.5px] font-bold text-white shadow-md transition-all ${running ? 'bg-gradient-to-r from-amber-500 to-orange-500' : 'bg-gradient-to-r from-emerald-500 to-teal-500'}`}
          >
            {running ? <><Pause size={14} strokeWidth={2.6} /> Pause</> : <><Play size={14} strokeWidth={2.6} /> Run</>}
          </motion.button>
        )}
      </div>

      {/* Metrics */}
      <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
        <Metric icon={Wallet} label="Spent" value={`₹${formatINR(c.spend)}`} />
        <Metric icon={Target} label={c.resultType} value={formatINR(c.results)} tint="text-[#1877F2]" />
        <Metric icon={TrendingUp} label="CPL" value={c.cpl ? `₹${c.cpl}` : '—'} />
        <Metric icon={Eye} label="Reach" value={formatINR(c.reach)} />
        <Metric icon={MousePointerClick} label="CTR" value={`${c.ctr}%`} />
        <Metric icon={Rocket} label="ROAS" value={c.roas ? `${c.roas}x` : '—'} tint="text-emerald-600" />
      </div>

      {/* Budget bar */}
      <div className="mt-4 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
            <span>{c.budgetType === 'daily' ? 'Daily budget' : 'Lifetime budget'}: <span className="text-slate-600">₹{formatINR(c.budget)}</span></span>
            {budgetPct !== null && <span className="text-slate-500 tnum">{budgetPct}% used</span>}
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200/70">
            <motion.div
              initial={{ width: 0 }} animate={{ width: `${budgetPct !== null ? budgetPct : running ? 60 : 0}%` }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className={`h-full rounded-full ${running ? 'bg-gradient-to-r from-[#1877F2] to-violet-500' : 'bg-slate-400'}`}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button onClick={() => onLeads(c)} title="Is campaign ke leads CRM me laao" className="grid h-8 w-8 place-items-center rounded-xl text-emerald-600 hover:bg-emerald-500/12 transition-colors"><Download size={15} /></button>
          <button onClick={() => onEdit(c)} title="Edit" className="grid h-8 w-8 place-items-center rounded-xl text-[#1877F2] hover:bg-[#1877F2]/12 transition-colors"><Pencil size={15} /></button>
          <button onClick={() => onDup(c)} title="Duplicate" className="grid h-8 w-8 place-items-center rounded-xl text-slate-500 hover:bg-slate-500/12 transition-colors"><Copy size={15} /></button>
          <button onClick={() => onDel(c)} title="Delete" className="grid h-8 w-8 place-items-center rounded-xl text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
        </div>
      </div>
    </motion.div>
  )
}

export default function Campaigns({ campaigns, updateCampaign, addCampaign, removeCampaign, onCreate, onImportLeads }) {
  const { toast, confirm } = useCrmUI()
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)

  const filtered = useMemo(() => {
    return campaigns.filter((c) => (filter === 'all' || c.status === filter) && c.name.toLowerCase().includes(q.toLowerCase()))
  }, [campaigns, filter, q])

  const counts = useMemo(() => {
    const base = { all: campaigns.length }
    FILTERS.slice(1).forEach((f) => { base[f] = campaigns.filter((c) => c.status === f).length })
    return base
  }, [campaigns])

  const toggle = (c) => {
    const next = c.status === 'active' ? 'paused' : 'active'
    updateCampaign(c.id, { status: next, delivery: next === 'active' ? 'Active' : 'Paused' })
    toast(next === 'active' ? `"${c.name}" ab LIVE hai 🚀` : `"${c.name}" pause ho gaya ⏸️`, next === 'active' ? 'success' : 'warn')
  }

  const saveEdit = (updated) => {
    updateCampaign(updated.id, updated)
    setEditing(null)
    toast('Campaign updated ✅', 'success')
  }

  const dup = (c) => {
    const id = 'cmp' + (Math.max(0, ...campaigns.map((x) => Number(String(x.id).replace('cmp', '')) || 0)) + 1)
    addCampaign({ ...c, id, name: `${c.name} (Copy)`, status: 'draft', spend: 0, results: 0, reach: 0, impressions: 0, clicks: 0, delivery: 'Draft' })
    toast('Campaign duplicate ho gaya — draft me save hai', 'info')
  }

  const del = async (c) => {
    const ok = await confirm({ title: 'Delete this campaign?', message: `"${c.name}" hamesha ke liye delete ho jaayega.`, confirmLabel: 'Delete' })
    if (ok) { removeCampaign(c.id); toast('Campaign deleted', 'success') }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="glass-strong glass-sheen depth-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] font-bold capitalize transition-all ${filter === f ? 'bg-gradient-to-r from-[#1877F2] to-indigo-500 text-white shadow-md' : 'text-slate-500 hover:bg-white/60 hover:text-slate-700'}`}>
              {f} <span className={`rounded-md px-1.5 text-[10.5px] ${filter === f ? 'bg-white/25' : 'bg-slate-400/15 text-slate-500'}`}>{counts[f] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="field flex items-center gap-2 rounded-xl px-3 py-2">
            <Search size={15} className="text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search campaigns…"
              className="w-36 bg-transparent text-[12.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-44" />
          </div>
          <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={onCreate}
            className="shine flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1877F2] to-violet-500 px-4 py-2 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 26px rgba(24,119,242,0.4)' }}>
            <Plus size={16} strokeWidth={2.6} /> New Campaign
          </motion.button>
        </div>
      </div>

      {/* List */}
      <div className="space-y-3.5">
        <AnimatePresence mode="popLayout">
          {filtered.map((c, i) => (
            <CampaignCard key={c.id} c={c} index={i} onToggle={toggle} onEdit={setEditing} onDup={dup} onDel={del} onLeads={onImportLeads} />
          ))}
        </AnimatePresence>
        {filtered.length === 0 && (
          <div className="glass rounded-3xl px-6 py-16 text-center">
            <p className="text-[14px] font-bold text-slate-500">Koi campaign nahi mila</p>
            <p className="mt-1 text-[12.5px] text-slate-400">Filter change karo ya nayi campaign banao.</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {editing && <EditModal campaign={editing} onSave={saveEdit} onClose={() => setEditing(null)} />}
      </AnimatePresence>
    </div>
  )
}
