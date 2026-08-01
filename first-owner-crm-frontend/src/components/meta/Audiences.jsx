import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Users, Bookmark, UserRoundCheck, Copy as CopyIcon, Plus, Pencil, Trash2, X, Check,
  MapPin, Calendar, Target, Sparkles,
} from 'lucide-react'
import { useCrmUI } from '../../context/CrmUI'
import { compactINR } from '../../lib/format'

const TYPE = {
  saved:     { label: 'Saved Audience',  icon: Bookmark,       grad: 'from-sky-500 to-blue-500',     tint: 'text-sky-700 bg-sky-500/12' },
  custom:    { label: 'Custom Audience', icon: UserRoundCheck, grad: 'from-emerald-500 to-teal-500', tint: 'text-emerald-700 bg-emerald-500/12' },
  lookalike: { label: 'Lookalike',       icon: CopyIcon,       grad: 'from-violet-500 to-fuchsia-500', tint: 'text-violet-700 bg-violet-500/12' },
}
const MAX_SIZE = 2000000

function AudienceModal({ initial, title = 'New Audience', saveLabel = 'Create', onSave, onClose }) {
  const [name, setName] = useState(initial?.name || '')
  const [type, setType] = useState(initial?.type || 'saved')
  const [location, setLocation] = useState(initial?.location || 'Gujarat')
  const [age, setAge] = useState(initial?.age || '22–45')
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 290, damping: 26 }} className="glass-strong depth-3 relative z-10 w-full max-w-lg overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/50 bg-white/70 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md"><Users size={16} /></div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">{title}</h3>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 hover:bg-slate-500/10 transition-colors"><X size={17} /></button>
        </div>
        <div className="space-y-3.5 p-6">
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Audience Name</label>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Small Business Owners · Surat" className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Type</label>
            <div className="flex gap-2">
              {Object.entries(TYPE).map(([k, t]) => (
                <button key={k} onClick={() => setType(k)} className={`flex-1 rounded-xl px-2 py-2 text-[11.5px] font-bold transition-all ${type === k ? `bg-gradient-to-r ${t.grad} text-white shadow-md` : 'glass text-slate-500'}`}>{t.label}</button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Location</label>
              <div className="field flex items-center rounded-xl px-3 py-2.5">
                <input value={location} onChange={(e) => setLocation(e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none" />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Age</label>
              <div className="field flex items-center rounded-xl px-3 py-2.5">
                <input value={age} onChange={(e) => setAge(e.target.value)} className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none" />
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t border-white/50 bg-white/70 px-6 py-3.5 backdrop-blur">
          <button onClick={onClose} className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors">Cancel</button>
          <motion.button whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }}
            onClick={() => onSave({ name: name.trim() || 'Untitled Audience', type, location, age })}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg">
            <Check size={16} /> {saveLabel}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function Audiences({ audiences, setAudiences }) {
  const { toast, confirm } = useCrmUI()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState(null)

  const create = (data) => {
    const id = 'aud' + Date.now().toString().slice(-5)
    const size = data.type === 'lookalike' ? 1900000 : data.type === 'custom' ? 12000 : 350000
    setAudiences((a) => [{ id, ...data, size, reach: `${compactINR(Math.round(size * 0.9))}–${compactINR(Math.round(size * 1.1))}`, gender: 'All', interests: ['New audience'], used: 0 }, ...a])
    setCreating(false)
    toast('Audience ban gaya ✅ — ab campaign me use karo', 'success')
  }

  const applyEdit = (data) => {
    setAudiences((xs) => xs.map((x) => (x.id === editing.id ? { ...x, ...data } : x)))
    setEditing(null)
    toast('Audience updated ✅', 'success')
  }

  const del = async (a) => {
    const ok = await confirm({ title: 'Delete audience?', message: `"${a.name}" delete ho jaayega.`, confirmLabel: 'Delete' })
    if (ok) { setAudiences((xs) => xs.filter((x) => x.id !== a.id)); toast('Audience deleted', 'success') }
  }
  const dup = (a) => {
    const id = 'aud' + Date.now().toString().slice(-5)
    setAudiences((xs) => [{ ...a, id, name: `${a.name} (Copy)`, used: 0 }, ...xs])
    toast('Audience duplicate ho gaya', 'info')
  }

  return (
    <div className="space-y-4">
      <div className="glass-strong glass-sheen depth-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <p className="text-[12.5px] font-medium text-slate-600">
          <span className="font-bold text-slate-700">Audiences:</span> apne customers ko target karo — saved interests, CRM custom list, ya top-bookers jaise lookalike.
        </p>
        <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={() => setCreating(true)}
          className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
          style={{ boxShadow: '0 10px 26px rgba(179,154,99,0.4)' }}>
          <Plus size={16} strokeWidth={2.6} /> Create Audience
        </motion.button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {audiences.map((a, i) => {
            const t = TYPE[a.type] || TYPE.saved
            const Icon = t.icon
            const pct = Math.min(100, Math.round((a.size / MAX_SIZE) * 100))
            return (
              <motion.div key={a.id} layout initial={{ opacity: 0, y: 20, rotateX: -8 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.45, delay: i * 0.04 }} whileHover={{ y: -4 }}
                className="glass-strong glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-5">
                <div className="flex items-start justify-between">
                  <div className={`grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${t.grad} text-white shadow-md`}><Icon size={18} strokeWidth={2.1} /></div>
                  <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold ${t.tint}`}>{t.label}</span>
                </div>

                <h4 className="mt-3 text-[15px] font-extrabold tracking-tight text-slate-800">{a.name}</h4>

                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] font-semibold text-slate-500">
                  <span className="flex items-center gap-1"><MapPin size={12} /> {a.location}</span>
                  <span className="flex items-center gap-1"><Calendar size={12} /> {a.age}</span>
                  <span className="flex items-center gap-1"><Users size={12} /> {a.gender}</span>
                </div>

                {/* Size meter */}
                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-400">Estimated size</span>
                    <span className="text-slate-700 tnum">{compactINR(a.size)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200/70">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, delay: 0.15 + i * 0.04 }}
                      className={`h-full rounded-full bg-gradient-to-r ${t.grad}`} />
                  </div>
                </div>

                {/* interests */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {a.interests.slice(0, 3).map((it) => (
                    <span key={it} className="rounded-lg bg-slate-500/8 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500">{it}</span>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/60 pt-3">
                  <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-slate-400"><Target size={12} /> {a.used} campaigns</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setEditing(a)} className="grid h-8 w-8 place-items-center rounded-xl text-[#1877F2] hover:bg-[#1877F2]/12 transition-colors"><Pencil size={14} /></button>
                    <button onClick={() => dup(a)} className="grid h-8 w-8 place-items-center rounded-xl text-slate-500 hover:bg-slate-500/12 transition-colors"><CopyIcon size={14} /></button>
                    <button onClick={() => del(a)} className="grid h-8 w-8 place-items-center rounded-xl text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={14} /></button>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {creating && <AudienceModal title="New Audience" saveLabel="Create" onSave={create} onClose={() => setCreating(false)} />}
        {editing && <AudienceModal title="Edit Audience" saveLabel="Save Changes" initial={editing} onSave={applyEdit} onClose={() => setEditing(null)} />}
      </AnimatePresence>
    </div>
  )
}
