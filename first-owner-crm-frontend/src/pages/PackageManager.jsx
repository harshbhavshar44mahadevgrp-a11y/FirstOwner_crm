import { useEffect, useMemo, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  MapPinned, Plus, Pencil, Trash2, X, Save, Eye, EyeOff, Users, Armchair,
  MapPin, IndianRupee, CalendarDays, Search, RefreshCw, Ticket, Image as ImageIcon, Video,
} from 'lucide-react'
import { listPackages, createPackage, updatePackage, deletePackage } from '../lib/packagesApi'
import { useCrmUI } from '../context/CrmUI'
import { formatINR } from '../lib/format'

const blank = () => ({
  name: '', price: 0, seats: 0, duration: '', loc: '', departDate: '',
  desc: '', img: '', video: '', active: true, deliveryModes: [], departures: [], packageOptions: [],
})

// Website ke /api/upload par file bhejta hai, URL wapas
async function uploadFile(file) {
  const BASE = import.meta.env.VITE_API_BASE || ''
  const fd = new FormData()
  fd.append('file', file)
  const res = await fetch(`${BASE}/api/upload`, { method: 'POST', body: fd })
  const d = await res.json().catch(() => ({}))
  if (!d.ok || !d.urls?.length) throw new Error(d.error || 'Upload fail')
  return d.urls[0]
}

/* Image/Video field — URL ya upload dono */
function MediaField({ label, icon: Icon, value, onChange, accept, kind }) {
  const [busy, setBusy] = useState(false)
  const pick = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setBusy(true)
    try { onChange(await uploadFile(f)) } catch (err) { alert(err.message) } finally { setBusy(false) }
  }
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-slate-600">
        <Icon size={13} className="text-brand-500" /> {label}
      </label>
      <div className="flex gap-2">
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="URL paste karo ya upload karo"
          className="flex-1 rounded-xl border border-slate-300/70 bg-white/70 px-3 py-2 text-[13px] font-semibold text-slate-700 outline-none focus:border-brand-500" />
        <label className="cursor-pointer rounded-xl bg-brand-500/12 px-3 py-2 text-[12.5px] font-bold text-brand-600 hover:bg-brand-500/20">
          {busy ? '…' : 'Upload'}
          <input type="file" accept={accept} onChange={pick} className="hidden" />
        </label>
      </div>
      {value && (kind === 'video'
        ? <video src={value} muted loop className="mt-2 h-28 w-full rounded-xl object-cover" />
        : <img src={value} alt="" className="mt-2 h-28 w-full rounded-xl object-cover" />)}
    </div>
  )
}

/* Chhota dynamic list editor — delivery modes / start dates ke liye */
function ChipList({ label, icon: Icon, items, onChange, placeholder, type = 'text' }) {
  const [val, setVal] = useState('')
  const add = () => {
    const v = String(val).trim()
    if (!v) return
    onChange([...items, v]); setVal('')
  }
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-slate-600">
        <Icon size={13} className="text-brand-500" /> {label}
      </label>
      <div className="flex gap-2">
        <input
          type={type} value={val} onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-300/70 bg-white/70 px-3 py-2 text-[13px] font-semibold text-slate-700 outline-none focus:border-brand-500"
        />
        <button type="button" onClick={add} className="rounded-xl bg-brand-500/12 px-3 py-2 text-[13px] font-bold text-brand-600 hover:bg-brand-500/20">
          <Plus size={15} />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.map((it, i) => (
          <span key={i} className="inline-flex items-center gap-1 rounded-full bg-slate-500/10 px-2.5 py-1 text-[12px] font-bold text-slate-600">
            {it}
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="text-slate-400 hover:text-rose-500">
              <X size={12} />
            </button>
          </span>
        ))}
        {!items.length && <span className="text-[12px] font-medium text-slate-400">Abhi koi nahi — upar add karo</span>}
      </div>
    </div>
  )
}

/* Package options editor — naam + price */
function OptionsEditor({ items, onChange }) {
  const set = (i, k, v) => onChange(items.map((o, j) => (j === i ? { ...o, [k]: v } : o)))
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-slate-600">
        <Ticket size={13} className="text-brand-500" /> Package Options (tier + price)
      </label>
      <div className="space-y-2">
        {items.map((o, i) => (
          <div key={i} className="grid grid-cols-[2fr_1fr_auto] gap-2">
            <input value={o.name} onChange={(e) => set(i, 'name', e.target.value)} placeholder="Option name (e.g. Basic / Pro / Enterprise)"
              className="rounded-xl border border-slate-300/70 bg-white/70 px-3 py-2 text-[13px] font-semibold outline-none focus:border-brand-500" />
            <input type="number" value={o.price} onChange={(e) => set(i, 'price', e.target.value)} placeholder="Price ₹"
              className="rounded-xl border border-slate-300/70 bg-white/70 px-3 py-2 text-[13px] font-semibold outline-none focus:border-brand-500" />
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="grid place-items-center rounded-xl px-2 text-slate-400 hover:text-rose-500">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...items, { name: '', price: 0 }])}
        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-brand-500/12 px-3 py-1.5 text-[12.5px] font-bold text-brand-600 hover:bg-brand-500/20">
        <Plus size={14} /> Option add karo
      </button>
    </div>
  )
}

function Field({ label, icon: Icon, children }) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-slate-600">
        {Icon && <Icon size={13} className="text-brand-500" />} {label}
      </label>
      {children}
    </div>
  )
}
const inputCls = 'w-full rounded-xl border border-slate-300/70 bg-white/70 px-3 py-2 text-[13px] font-semibold text-slate-700 outline-none focus:border-brand-500'

function EditDrawer({ open, initial, onClose, onSave }) {
  const [f, setF] = useState(initial)
  const [saving, setSaving] = useState(false)
  useEffect(() => { setF(initial) }, [initial])
  if (!open) return null
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const save = async () => {
    if (!String(f.name).trim()) return
    setSaving(true)
    try { await onSave(f) } finally { setSaving(false) }
  }
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        className="scroll-area h-full w-full max-w-2xl overflow-y-auto bg-slate-50 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[19px] font-extrabold text-slate-800">{f.id ? 'Service Edit' : 'Naya Service'}</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl bg-slate-500/10 text-slate-500 hover:bg-slate-500/20"><X size={18} /></button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Service Name" icon={MapPin}><input value={f.name} onChange={(e) => set('name', e.target.value)} className={inputCls} placeholder="Website Development — Elite" /></Field>
            <Field label="Base Price (₹)" icon={IndianRupee}><input type="number" value={f.price} onChange={(e) => set('price', e.target.value)} className={inputCls} /></Field>
            <Field label="Monthly Slots (capacity)" icon={Armchair}><input type="number" value={f.seats} onChange={(e) => set('seats', e.target.value)} className={inputCls} placeholder="0 = unlimited" /></Field>
            <Field label="Next Available From" icon={CalendarDays}><input type="date" value={f.departDate} onChange={(e) => set('departDate', e.target.value)} className={inputCls} /></Field>
            <Field label="Duration"><input value={f.duration} onChange={(e) => set('duration', e.target.value)} className={inputCls} placeholder="3-4 Weeks / Monthly" /></Field>
            <Field label="Category"><input value={f.loc} onChange={(e) => set('loc', e.target.value)} className={inputCls} placeholder="Web Development" /></Field>
          </div>

          <Field label="Short Description"><textarea value={f.desc} onChange={(e) => set('desc', e.target.value)} rows={2} className={inputCls} /></Field>

          <div className="grid grid-cols-2 gap-3">
            <div className="glass rounded-2xl p-4">
              <MediaField label="Service Photo (card image)" icon={ImageIcon} value={f.img} onChange={(v) => set('img', v)} accept="image/*" kind="image" />
            </div>
            <div className="glass rounded-2xl p-4">
              <MediaField label="Service Video (hover pe chalti hai)" icon={Video} value={f.video} onChange={(v) => set('video', v)} accept="video/*" kind="video" />
            </div>
          </div>

          <div className="glass rounded-2xl p-4">
            <ChipList label="Delivery Modes" icon={MapPinned} items={f.deliveryModes} onChange={(v) => set('deliveryModes', v)} placeholder="e.g. Remote, On-site, Hybrid" />
          </div>
          <div className="glass rounded-2xl p-4">
            <ChipList label="Available Start Dates" icon={CalendarDays} items={f.departures} onChange={(v) => set('departures', v)} placeholder="e.g. 2026-08-15" type="date" />
          </div>
          <div className="glass rounded-2xl p-4">
            <OptionsEditor items={f.packageOptions} onChange={(v) => set('packageOptions', v)} />
          </div>

          <label className="flex items-center gap-3 rounded-2xl bg-white/60 px-4 py-3">
            <button type="button" onClick={() => set('active', !f.active)}
              className={`relative h-6 w-11 rounded-full transition-colors ${f.active ? 'bg-emerald-500' : 'bg-slate-300'}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${f.active ? 'left-[22px]' : 'left-0.5'}`} />
            </button>
            <span className="text-[13px] font-bold text-slate-700">
              {f.active ? 'Public form me DIKH raha hai (Active)' : 'Public form me CHHUPA hua hai (Hidden)'}
            </span>
          </label>
        </div>

        <div className="sticky bottom-0 mt-6 flex gap-3 bg-slate-50 pt-3">
          <button onClick={save} disabled={saving || !String(f.name).trim()}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-3 text-[14px] font-bold text-white shadow-lg disabled:opacity-50">
            <Save size={16} /> {saving ? 'Save ho raha...' : 'Save Service'}
          </button>
          <button onClick={onClose} className="rounded-2xl bg-slate-500/10 px-5 py-3 text-[14px] font-bold text-slate-600">Cancel</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function SeatBadge({ p }) {
  if (!p.seatsTotal) return <span className="rounded-full bg-slate-400/12 px-2.5 py-1 text-[11px] font-bold text-slate-500">Slots set nahi</span>
  const left = p.seatsLeft
  const tone = left === 0 ? 'bg-rose-500/12 text-rose-600' : left <= 5 ? 'bg-amber-500/12 text-amber-600' : 'bg-emerald-500/12 text-emerald-600'
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${tone}`}>
      <Armchair size={12} /> {left} / {p.seatsTotal} left
    </span>
  )
}

export default function PackageManager() {
  const { toast, confirm } = useCrmUI()
  const [pkgs, setPkgs] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [edit, setEdit] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setPkgs(await listPackages()) }
    catch (e) { toast(e.message, 'error') }
    finally { setLoading(false) }
  }, [toast])
  useEffect(() => { load() }, [load])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q ? pkgs.filter((p) => p.name.toLowerCase().includes(q)) : pkgs
  }, [pkgs, search])

  const onSave = async (f) => {
    const data = {
      name: f.name, price: Number(f.price) || 0, seats: Number(f.seats) || 0,
      duration: f.duration, loc: f.loc, departDate: f.departDate,
      desc: f.desc, img: f.img, video: f.video, active: !!f.active,
      deliveryModes: f.deliveryModes, departures: f.departures,
      packageOptions: (f.packageOptions || []).map((o) => ({ name: o.name, price: Number(o.price) || 0 })),
    }
    try {
      if (f.id) { await updatePackage(f.id, data); toast('Service update ho gaya', 'success') }
      else { await createPackage(data); toast('Naya service add ho gaya', 'success') }
      setEdit(null); load()
    } catch (e) { toast(e.message, 'error') }
  }

  const onDelete = async (p) => {
    const ok = await confirm({ title: 'Service delete karein?', message: `"${p.name}" public form se hat jaayega. Ye wapas nahi aayega.`, confirmLabel: 'Delete', tone: 'rose' })
    if (!ok) return
    try { await deletePackage(p.id); toast('Service delete ho gaya', 'success'); load() }
    catch (e) { toast(e.message, 'error') }
  }

  const toggleActive = async (p) => {
    try { await updatePackage(p.id, { active: !p.active }); load() }
    catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="space-y-5 px-6 pb-12">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <MapPinned size={23} strokeWidth={2.1} />
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">Service & <span className="text-gradient">Package Manager</span></h1>
            <p className="text-[12.5px] font-medium text-slate-500">Public website form ke service packages — Video Editing, Website, CRM, SaaS, Web App.</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="glass flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
            <Search size={15} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Service search…" className="w-40 bg-transparent text-[13px] font-semibold text-slate-700 outline-none" />
          </div>
          <button onClick={load} className="glass shine grid h-11 w-11 place-items-center rounded-2xl text-slate-500 hover:text-brand-600"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
          <button onClick={() => setEdit(blank())} className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-3 text-[13.5px] font-bold text-white shadow-lg">
            <Plus size={16} /> Naya Package
          </button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((p, i) => (
          <motion.div key={p.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: Math.min(i * 0.04, 0.3) }}
            className={`glass-strong glass-sheen relative overflow-hidden rounded-3xl p-5 ${!p.active ? 'opacity-60' : ''}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-[15px] font-extrabold text-slate-800" title={p.name}>{p.name}</h3>
                <p className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-slate-500">
                  <MapPin size={12} /> {p.loc || '—'} · {p.duration || '—'}
                </p>
              </div>
              <span className="shrink-0 rounded-xl bg-brand-500/12 px-2.5 py-1 text-[13px] font-extrabold text-brand-700">₹{formatINR(p.price)}</span>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <SeatBadge p={p} />
              {p.seatsBooked > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/12 px-2.5 py-1 text-[11px] font-bold text-sky-600"><Users size={12} /> {p.seatsBooked} taken</span>}
              {!p.active && <span className="rounded-full bg-rose-500/12 px-2.5 py-1 text-[11px] font-bold text-rose-600">Hidden</span>}
            </div>

            {!!p.deliveryModes?.length && (
              <p className="mt-2.5 line-clamp-1 text-[11.5px] font-semibold text-slate-500"><MapPinned size={11} className="mr-1 inline" />{p.deliveryModes.join(' · ')}</p>
            )}

            <div className="mt-4 flex items-center gap-2">
              <button onClick={() => setEdit({ ...blank(), ...p, seats: p.seatsTotal })} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 py-2 text-[12.5px] font-bold text-brand-600 hover:bg-brand-500/20">
                <Pencil size={13} /> Edit
              </button>
              <button onClick={() => toggleActive(p)} title={p.active ? 'Hide' : 'Show'} className="grid h-9 w-9 place-items-center rounded-xl bg-slate-500/10 text-slate-500 hover:bg-slate-500/20">
                {p.active ? <Eye size={15} /> : <EyeOff size={15} />}
              </button>
              <button onClick={() => onDelete(p)} className="grid h-9 w-9 place-items-center rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"><Trash2 size={15} /></button>
            </div>
          </motion.div>
        ))}
        {!loading && !rows.length && <p className="col-span-full rounded-3xl border border-dashed border-slate-300/60 bg-slate-500/5 px-6 py-12 text-center text-[14px] font-semibold text-slate-400">Koi service nahi mila</p>}
      </div>

      <AnimatePresence>{edit && <EditDrawer open initial={edit} onClose={() => setEdit(null)} onSave={onSave} />}</AnimatePresence>
    </div>
  )
}
