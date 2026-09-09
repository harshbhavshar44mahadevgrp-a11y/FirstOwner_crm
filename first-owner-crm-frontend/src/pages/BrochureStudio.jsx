/* ---------------------------------------------------------------------------
 * BrochureStudio.jsx — employee yahan se client ke liye customized service
 * brochure banata hai aur seedha WhatsApp pe bhej deta hai.
 *
 * Flow:
 *   1. Client ki detail bharo
 *   2. Website ke ASLI packages me se services + tiers tick karo
 *      (cms_packages — wahi jo firstownertech.com pe dikhte hain)
 *   3. Title / intro / personal note / offer % / validity customize karo
 *   4. Live preview dekho → Save karo → share link milta hai
 *   5. "Send on WhatsApp" — ready message + link client ke chat me khul jata hai
 *
 * Client link kholta hai → brochure dikhti hai + "Download PDF" button.
 * Employee ko dikh jata hai ki client ne kitni baar kholi (views).
 * ------------------------------------------------------------------------- */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  BookOpen, Plus, Check, Search, RefreshCw, Send, Save, Eye, Link2, Copy,
  Trash2, Pencil, UserRound, Palette, Percent, CalendarClock, Package,
  Sparkles, MessageCircle, FileText, ChevronDown, Loader2, BarChart3, Wand2,
} from 'lucide-react'
import { Field, TextInput, TextArea, SelectInput, Toggle } from '../components/sms/fields'
import { listPackages } from '../lib/packagesApi'
import { buildBrochureWithAI } from '../lib/brochureAi'
import { listBrochures, getBrochure, createBrochure, updateBrochure, deleteBrochure } from '../lib/brochureApi'
import { buildBrochureHtml, openBrochurePreview, brochureMessage, BROCHURE_THEMES } from '../lib/brochure'
import { openWhatsApp } from '../lib/exportCSV'
import { COMPANY_BRAND } from '../lib/brand'
import { formatINR } from '../lib/format'
import { useAuth } from '../context/Auth'
import { useCrmUI } from '../context/CrmUI'

const THEME_OPTIONS = Object.entries(BROCHURE_THEMES).map(([value, t]) => ({ value, label: t.label }))

/* Employee ke apne contact details har brochure me same rehte hain — ek baar
   bhar do, browser me yaad rehte hain. */
const REP_KEY = 'fo-brochure-rep'
const loadRep = () => {
  try { return JSON.parse(localStorage.getItem(REP_KEY) || '{}') } catch { return {} }
}
const saveRep = (rep) => {
  try { localStorage.setItem(REP_KEY, JSON.stringify(rep)) } catch {}
}

const plusDays = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

const AI_PLACEHOLDER = [
  'Client Rahul Mehta, Mehta Interiors, 98765 43210, rahul@mehta.in',
  'Unko website chahiye 45000 me, aur Meta ads monthly 15000 me',
  'Reels bhi karenge — 10 reels ka 12000',
  '10% discount de dena',
].join('\n')

function blankForm(user) {
  const rep = loadRep()
  return {
    title: 'Our Services & Packages',
    clientName: '', clientCompany: '', clientMobile: '', clientEmail: '',
    intro: '',
    note: '',
    validUntil: plusDays(15),
    theme: 'ocean',
    discountPercent: 0,
    hidePrices: false,
    showGst: true,
    items: [],
    preparedBy: rep.preparedBy || user?.name || '',
    preparedByRole: rep.preparedByRole || '',
    preparedByPhone: rep.preparedByPhone || '',
    preparedByEmail: rep.preparedByEmail || '',
  }
}

/* ── Section shell ────────────────────────────────────────────────────────── */
function Section({ icon: Icon, title, hint, children, right }) {
  return (
    <div className="glass-strong rounded-3xl p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow">
            <Icon size={15} strokeWidth={2.3} />
          </span>
          <div>
            <h3 className="text-[14px] font-extrabold tracking-tight text-slate-800">{title}</h3>
            {hint && <p className="text-[11.5px] font-medium text-slate-400">{hint}</p>}
          </div>
        </div>
        {right}
      </div>
      {children}
    </div>
  )
}

/* ── Ek package + uske tiers ──────────────────────────────────────────────── */
function PackageRow({ pkg, picked, onToggle, onToggleOption, hidePrices }) {
  const [open, setOpen] = useState(false)
  const on = !!picked
  const chosen = picked?.options || []
  const isChosen = (name) => chosen.some((o) => o.name === name)

  return (
    <div className={`overflow-hidden rounded-2xl border transition-colors ${on ? 'border-brand-400/60 bg-brand-500/[0.06]' : 'border-slate-200/70 bg-white/50'}`}>
      <div className="flex items-center gap-3 p-3">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggle(pkg) }}
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 transition-colors ${
            on ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-white'
          }`}
          aria-label={on ? 'Remove service' : 'Add service'}
        >
          {on && <Check size={14} strokeWidth={3} />}
        </button>

        <button type="button" onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left cursor-pointer">
          <p className="truncate text-[13.5px] font-bold text-slate-800">{pkg.name}</p>
          <p className="truncate text-[11.5px] font-medium text-slate-400">
            {[pkg.loc, pkg.duration].filter(Boolean).join(' · ')}
            {pkg.options?.length ? ` · ${pkg.options.length} packages` : ''}
          </p>
        </button>

        {on && (
          <span className="shrink-0 rounded-full bg-brand-500/12 px-2.5 py-1 text-[11px] font-bold text-brand-600">
            {chosen.length} selected
          </span>
        )}
        <button type="button" onClick={() => setOpen((o) => !o)} className="shrink-0 p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
          <ChevronDown size={16} className={`transition-transform ${open ? '' : '-rotate-90'}`} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }} className="overflow-hidden"
          >
            <div className="space-y-1.5 border-t border-slate-200/70 px-3 py-2.5">
              {!pkg.options?.length && (
                <p className="py-1 text-[12px] font-medium text-slate-400">
                  Is service ke koi package tiers set nahi hain — brochure me sirf naam aur description aayega.
                </p>
              )}
              {(pkg.options || []).map((o) => {
                const sel = on && isChosen(o.name)
                return (
                  <button
                    key={o.name}
                    type="button"
                    onClick={() => onToggleOption(pkg, o)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      sel ? 'bg-white shadow-sm ring-1 ring-brand-500/30' : 'hover:bg-white/70'
                    }`}
                  >
                    <span
                      className={`grid shrink-0 place-items-center rounded border-2 ${
                        sel ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 bg-white'
                      }`}
                      style={{ height: 18, width: 18 }}
                    >
                      {sel && <Check size={11} strokeWidth={3.4} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-slate-700">{o.name}</span>
                    {!hidePrices && (
                      <span className="tnum shrink-0 text-[12.5px] font-extrabold text-slate-600">₹{formatINR(o.price)}</span>
                    )}
                  </button>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ── Saved brochures list ─────────────────────────────────────────────────── */
function SavedList({ rows, busy, onRefresh, onEdit, onDelete, onShare, onOpen }) {
  if (busy) {
    return <div className="grid place-items-center py-16 text-slate-400"><Loader2 className="animate-spin" size={26} /></div>
  }
  if (!rows.length) {
    return (
      <div className="glass-strong grid place-items-center rounded-3xl px-8 py-16 text-center">
        <BookOpen size={34} className="mb-3 text-slate-300" />
        <p className="text-[15px] font-bold text-slate-700">Abhi koi brochure nahi bani</p>
        <p className="mt-1.5 max-w-sm text-[13px] font-medium text-slate-500">
          "New Brochure" tab me jaake client ke liye pehli brochure banao — 2 minute ka kaam hai.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <p className="text-[12.5px] font-bold text-slate-500">{rows.length} brochure{rows.length > 1 ? 's' : ''}</p>
        <button onClick={onRefresh} className="flex items-center gap-1.5 rounded-xl bg-white/60 px-3 py-1.5 text-[12px] font-bold text-slate-600 hover:bg-white">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {rows.map((b) => (
        <motion.div
          key={b.id}
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="glass-strong flex flex-wrap items-center gap-3 rounded-2xl p-4"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-extrabold text-slate-800">
              {b.clientName || 'Untitled client'}
              {b.clientCompany ? <span className="font-semibold text-slate-400"> — {b.clientCompany}</span> : null}
            </p>
            <p className="mt-0.5 truncate text-[12px] font-medium text-slate-500">
              {b.title} · {(b.items || []).length} service{(b.items || []).length === 1 ? '' : 's'}
              {b.discountPercent ? ` · ${b.discountPercent}% off` : ''}
              {b.preparedBy ? ` · ${b.preparedBy}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-slate-500/8 px-2.5 py-1.5" title="Client ne kitni baar brochure kholi">
            <BarChart3 size={13} className={b.views ? 'text-emerald-600' : 'text-slate-400'} />
            <span className={`text-[12px] font-extrabold ${b.views ? 'text-emerald-700' : 'text-slate-400'}`}>{b.views || 0}</span>
            <span className="text-[11px] font-semibold text-slate-400">views</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button onClick={() => onOpen(b)} title="Brochure kholo" className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-slate-500 hover:bg-white hover:text-brand-600">
              <Eye size={15} />
            </button>
            <button onClick={() => onShare(b)} title="Link copy karo" className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-slate-500 hover:bg-white hover:text-brand-600">
              <Copy size={15} />
            </button>
            <button onClick={() => onEdit(b)} title="Edit karo" className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-slate-500 hover:bg-white hover:text-amber-600">
              <Pencil size={15} />
            </button>
            <button onClick={() => onDelete(b)} title="Delete" className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
              <Trash2 size={15} />
            </button>
          </div>
        </motion.div>
      ))}
    </div>
  )
}

/* ── Page ─────────────────────────────────────────────────────────────────── */
export default function BrochureStudio() {
  const { currentUser, roleId } = useAuth()
  const { toast, confirm } = useCrmUI()

  const [tab, setTab] = useState('new')
  const [form, setForm] = useState(() => blankForm(currentUser))
  const [packages, setPackages] = useState([])
  const [loadingPkgs, setLoadingPkgs] = useState(true)
  const [pkgSearch, setPkgSearch] = useState('')

  const [saved, setSaved] = useState([])
  const [loadingSaved, setLoadingSaved] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [shareUrl, setShareUrl] = useState('')
  const [saving, setSaving] = useState(false)

  // Last save ke waqt ka form snapshot. Isse pata chalta hai ki save ke baad
  // kuch badla to nahi — warna client ko PURANI brochure ka link chala jata,
  // kyunki server pe abhi bhi pichhla HTML pada hota hai.
  const [savedSnap, setSavedSnap] = useState('')

  // AI assistant — ek box me sab likho, poora form bhar jata hai.
  const [aiText, setAiText] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const dirty = !shareUrl || JSON.stringify(form) !== savedSnap

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  /* ---- Website ke asli packages load karo ---- */
  const loadPackages = useCallback(async () => {
    setLoadingPkgs(true)
    try {
      const rows = await listPackages()
      setPackages(rows.filter((p) => p.active !== false))
    } catch (e) {
      toast(e.message || 'Packages load nahi ho paye', 'error')
    } finally {
      setLoadingPkgs(false)
    }
  }, [toast])

  /* ---- Employee sirf apni brochures dekhe; admin/super-admin sabki ---- */
  const loadSaved = useCallback(async () => {
    setLoadingSaved(true)
    try {
      const by = roleId === 'employee' ? currentUser?.name : undefined
      setSaved(await listBrochures(by))
    } catch (e) {
      toast(e.message || 'Brochures load nahi ho payin', 'error')
    } finally {
      setLoadingSaved(false)
    }
  }, [roleId, currentUser, toast])

  useEffect(() => { loadPackages() }, [loadPackages])
  useEffect(() => { if (tab === 'saved') loadSaved() }, [tab, loadSaved])

  /* ---- AI: employee ki likhi details se poora form ---- */
  const runAI = async () => {
    if (!aiText.trim()) return toast('Pehle client ki details likho.', 'warn')
    setAiBusy(true)
    try {
      const out = await buildBrochureWithAI(aiText, packages)
      setForm((f) => ({
        ...f,
        clientName: out.clientName || f.clientName,
        clientCompany: out.clientCompany || f.clientCompany,
        clientMobile: out.clientMobile || f.clientMobile,
        clientEmail: out.clientEmail || f.clientEmail || '',
        title: out.title || f.title,
        intro: out.intro || f.intro,
        note: out.note || f.note,
        discountPercent: Number(out.discountPercent) || 0,
        // AI ki chuni hui services form ke apne shape me — packageId na ho to
        // custom item, taaki employee ka bola hua kaam bhi brochure me aaye.
        items: (Array.isArray(out.items) ? out.items : []).map((it, i) => ({
          packageId: it.packageId || `custom_${i}_${Date.now()}`,
          name: it.name || 'Service',
          desc: it.desc || '',
          duration: it.duration || '',
          loc: it.loc || '',
          options: (Array.isArray(it.options) ? it.options : []).map((o) => ({
            name: o.name || 'Package',
            price: Number(o.price) || 0,
          })),
        })),
      }))
      toast(out.summary || 'Brochure ban gayi — neeche check kar lo.', 'success')
    } catch (e) {
      toast(e.message || 'AI se brochure nahi ban paayi.', 'error')
    } finally {
      setAiBusy(false)
    }
  }

  /* ---- Package / tier selection ---- */
  const pickedFor = (pkg) => form.items.find((i) => i.packageId === pkg.id)

  const togglePackage = (pkg) => {
    setForm((f) => {
      const has = f.items.some((i) => i.packageId === pkg.id)
      if (has) return { ...f, items: f.items.filter((i) => i.packageId !== pkg.id) }
      // Naya service add — by default saare tiers select (employee kam kar sakta hai)
      return {
        ...f,
        items: [...f.items, {
          packageId: pkg.id, name: pkg.name, desc: pkg.desc,
          duration: pkg.duration, loc: pkg.loc,
          options: (pkg.options || []).map((o) => ({ name: o.name, price: o.price })),
        }],
      }
    })
  }

  const toggleOption = (pkg, opt) => {
    setForm((f) => {
      const existing = f.items.find((i) => i.packageId === pkg.id)
      if (!existing) {
        return {
          ...f,
          items: [
            ...f.items,
            {
              packageId: pkg.id,
              name: pkg.name,
              desc: pkg.desc,
              duration: pkg.duration,
              loc: pkg.loc,
              options: [{ name: opt.name, price: opt.price }],
            },
          ],
        }
      }
      const has = existing.options.some((o) => o.name === opt.name)
      const nextOptions = has
        ? existing.options.filter((o) => o.name !== opt.name)
        : (pkg.options || [])
            .filter((o) => o.name === opt.name || existing.options.some((x) => x.name === o.name))
            .map((o) => ({ name: o.name, price: o.price }))

      if (nextOptions.length === 0) {
        return { ...f, items: f.items.filter((i) => i.packageId !== pkg.id) }
      }

      return {
        ...f,
        items: f.items.map((i) => (i.packageId === pkg.id ? { ...i, options: nextOptions } : i)),
      }
    })
  }

  const filteredPkgs = useMemo(() => {
    const q = pkgSearch.trim().toLowerCase()
    if (!q) return packages
    return packages.filter((p) => `${p.name} ${p.loc} ${p.duration}`.toLowerCase().includes(q))
  }, [packages, pkgSearch])

  /* ---- Live preview (debounced — har keystroke pe iframe reload na ho) ---- */
  const [previewHtml, setPreviewHtml] = useState('')
  const timer = useRef(null)
  useEffect(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPreviewHtml(buildBrochureHtml(form, { toolbar: '' })), 350)
    return () => clearTimeout(timer.current)
  }, [form])

  const ready = form.items.length > 0

  /* ---- Save ---- */
  const doSave = async () => {
    if (!ready) { toast('Kam se kam ek service select karo', 'warn'); return null }
    setSaving(true)
    try {
      const rep = {
        preparedBy: form.preparedBy, preparedByRole: form.preparedByRole,
        preparedByPhone: form.preparedByPhone, preparedByEmail: form.preparedByEmail,
      }
      saveRep(rep)
      // Server ko form + rendered HTML dono bhejte hain — HTML wahi client dekhega.
      const payload = { ...form, html: buildBrochureHtml(form) }
      const res = editingId ? await updateBrochure(editingId, payload) : await createBrochure(payload)
      setEditingId(res.id)
      setShareUrl(res.url)
      setSavedSnap(JSON.stringify(form))
      toast(editingId ? 'Brochure update ho gayi — link wahi hai' : 'Brochure save ho gayi, link taiyaar hai')
      return res.url
    } catch (e) {
      toast(e.message || 'Save nahi ho payi', 'error')
      return null
    } finally {
      setSaving(false)
    }
  }

  /* ---- WhatsApp — pehle save (agar kuch badla hai), phir client ka chat ---- */
  const sendWhatsApp = async () => {
    // dirty ho to dobara save — warna link purani brochure dikhata rahega.
    const url = dirty ? await doSave() : shareUrl
    if (!url) return
    if (!form.clientMobile) {
      toast('Client ka mobile number nahi hai — WhatsApp khul jayega, number aap chun lena', 'info')
    }
    openWhatsApp(form.clientMobile, brochureMessage(form, url))
  }

  const copyLink = async (url) => {
    const link = url || shareUrl
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      toast('Link copy ho gaya')
    } catch {
      toast(link, 'info')
    }
  }

  /* ---- Saved list actions ---- */
  const editSaved = async (row) => {
    try {
      const full = await getBrochure(row.id)
      const { html, id, url, views, lastViewedAt, createdAt, updatedAt, hasHtml, sizeKb, ...rest } = full
      const next = { ...blankForm(currentUser), ...rest, items: rest.items || [] }
      setForm(next)
      setEditingId(row.id)
      setShareUrl(row.url || url || '')
      // Abhi kuch badla nahi — "Saved" state se shuru karo, warna bina kuch
      // chhue hi "unsaved changes" ka warning dikhta.
      setSavedSnap(JSON.stringify(next))
      setTab('new')
      toast('Brochure edit ke liye khul gayi')
    } catch (e) {
      toast(e.message || 'Brochure khul nahi payi', 'error')
    }
  }

  const removeSaved = async (row) => {
    const ok = await confirm({
      title: 'Brochure delete karein?',
      message: `${row.clientName || 'Ye brochure'} ka share link band ho jayega — client us link pe brochure nahi dekh payega.`,
      confirmLabel: 'Delete',
    })
    if (!ok) return
    try {
      await deleteBrochure(row.id)
      setSaved((s) => s.filter((r) => r.id !== row.id))
      if (editingId === row.id) { setEditingId(null); setShareUrl('') }
      toast('Brochure delete ho gayi')
    } catch (e) {
      toast(e.message || 'Delete nahi ho payi', 'error')
    }
  }

  const startNew = () => {
    setForm(blankForm(currentUser))
    setEditingId(null)
    setShareUrl('')
    setSavedSnap('')
    setTab('new')
  }

  /* ── UI ──────────────────────────────────────────────────────────────── */
  return (
    <div className="space-y-4 px-4 pb-10 sm:px-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        className="glass-strong glass-sheen flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4"
      >
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-lg">
            <BookOpen size={21} strokeWidth={2.2} />
          </span>
          <div>
            <h1 className="text-[19px] font-extrabold tracking-tight text-slate-800">Brochure Studio</h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Client ke liye customized service brochure banao aur WhatsApp pe bhejo
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-2xl bg-slate-500/8 p-1">
            {[{ id: 'new', label: editingId ? 'Edit Brochure' : 'New Brochure' }, { id: 'saved', label: 'Saved' }].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`relative rounded-xl px-4 py-1.5 text-[12.5px] font-bold transition-colors ${
                  tab === t.id ? 'text-white' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {tab === t.id && (
                  <motion.span layoutId="bro-tab" className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 shadow" />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            ))}
          </div>
          {editingId && (
            <button onClick={startNew} className="flex items-center gap-1.5 rounded-2xl bg-white/60 px-3.5 py-2 text-[12.5px] font-bold text-slate-600 hover:bg-white">
              <Plus size={14} /> New
            </button>
          )}
        </div>
      </motion.div>

      {tab === 'saved' ? (
        <SavedList
          rows={saved} busy={loadingSaved} onRefresh={loadSaved}
          onEdit={editSaved} onDelete={removeSaved}
          onShare={(b) => copyLink(b.url)}
          onOpen={(b) => window.open(b.url, '_blank', 'noopener')}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
          {/* ---------- Left: form ---------- */}
          <div className="space-y-4">
            <Section
              icon={Wand2}
              title="AI se banao"
              hint="Sab kuch ek hi box me likho — client ka naam, number, mail, kya dena hai, kitne paise. Neeche ka poora form khud bhar jayega."
            >
              <TextArea
                value={aiText}
                onChange={setAiText}
                rows={5}
                placeholder={AI_PLACEHOLDER}
              />
              <button
                onClick={runAI}
                disabled={aiBusy}
                className="mt-3 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg disabled:opacity-50"
              >
                {aiBusy
                  ? <><Loader2 size={15} className="animate-spin" /> Ban rahi hai…</>
                  : <><Sparkles size={15} /> Brochure bana do</>}
              </button>
              <p className="mt-2 text-[11.5px] font-medium text-slate-400">
                AI website ke asli packages me se hi services chunta hai. Bhejne se pehle ek baar khud padh lena.
              </p>
            </Section>

            <Section icon={UserRound} title="Client Details" hint="Brochure ke cover pe yahi naam aayega">
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <Field label="Client Name">
                  <TextInput value={form.clientName} onChange={set('clientName')} placeholder="Rahul Mehta" />
                </Field>
                <Field label="Company / Business">
                  <TextInput value={form.clientCompany} onChange={set('clientCompany')} placeholder="Mehta Interiors" />
                </Field>
                <Field label="WhatsApp Number" hint="Isi number pe brochure ka link jayega">
                  <TextInput value={form.clientMobile} onChange={set('clientMobile')} inputMode="numeric" placeholder="98765 43210" />
                </Field>
                <Field label="Email" hint="Optional — record ke liye">
                  <TextInput value={form.clientEmail} onChange={set('clientEmail')} placeholder="rahul@mehta.in" />
                </Field>
                <Field label="Brochure Title">
                  <TextInput value={form.title} onChange={set('title')} placeholder="Website + Meta Ads Growth Plan" />
                </Field>
              </div>
            </Section>

            <Section
              icon={Package}
              title="Services & Packages"
              hint="Website ke asli packages — jo client ko dikhane hain wahi tick karo"
              right={
                <button onClick={loadPackages} className="flex items-center gap-1.5 rounded-xl bg-white/60 px-3 py-1.5 text-[12px] font-bold text-slate-600 hover:bg-white">
                  <RefreshCw size={13} className={loadingPkgs ? 'animate-spin' : ''} /> Sync
                </button>
              }
            >
              <div className="mb-3">
                <div className="field flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
                  <Search size={15} className="text-slate-400" />
                  <input
                    value={pkgSearch}
                    onChange={(e) => setPkgSearch(e.target.value)}
                    placeholder="Service dhundo…"
                    className="w-full bg-transparent text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {loadingPkgs ? (
                <div className="grid place-items-center py-10 text-slate-400"><Loader2 className="animate-spin" size={24} /></div>
              ) : !filteredPkgs.length ? (
                <p className="py-8 text-center text-[13px] font-medium text-slate-400">
                  {pkgSearch ? 'Is naam ki koi service nahi mili.' : 'Koi active service package nahi mila.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredPkgs.map((p) => (
                    <PackageRow
                      key={p.id}
                      pkg={p}
                      picked={pickedFor(p)}
                      onToggle={togglePackage}
                      onToggleOption={toggleOption}
                      hidePrices={form.hidePrices}
                    />
                  ))}
                </div>
              )}

              {form.items.length > 0 && (
                <div className="mt-3 flex items-center gap-2 rounded-2xl bg-emerald-500/10 px-4 py-2.5">
                  <Check size={15} className="text-emerald-600" />
                  <span className="text-[12.5px] font-bold text-emerald-700">
                    {form.items.length} service · {form.items.reduce((n, i) => n + i.options.length, 0)} packages brochure me
                  </span>
                </div>
              )}
            </Section>

            <Section icon={Sparkles} title="Personal Touch" hint="Yahi cheez brochure ko 'template' se 'personal' banati hai">
              <div className="space-y-3">
                <Field label="Intro — cover ke neeche" hint="Client ke saath hui baat ka ek line reference">
                  <TextArea
                    value={form.intro} onChange={set('intro')} rows={3}
                    placeholder="Aapke saath meeting ke baad humne ye plan taiyaar kiya hai…"
                  />
                </Field>
                <Field label="Personal Note — brochure ke end me">
                  <TextArea
                    value={form.note} onChange={set('note')} rows={3}
                    placeholder="Rahul ji, aapke business ke liye main AI & Animated website suggest karunga kyunki…"
                  />
                </Field>
              </div>
            </Section>

            <Section icon={Percent} title="Pricing & Offer">
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <Field label="Discount %" hint="0 rakho to normal price dikhegi">
                  <TextInput
                    type="number" inputMode="numeric" value={String(form.discountPercent)}
                    onChange={(v) => set('discountPercent')(Math.min(100, Math.max(0, Number(v) || 0)))}
                  />
                </Field>
                <Field label="Valid Until" icon={CalendarClock}>
                  <TextInput type="date" value={form.validUntil} onChange={set('validUntil')} />
                </Field>
                <Field label="Price chhupao" hint="Sab jagah 'On Request' dikhega">
                  <Toggle checked={form.hidePrices} onChange={set('hidePrices')} onLabel="On Request" offLabel="Price dikhao" />
                </Field>
                <Field label="GST note">
                  <Toggle checked={form.showGst} onChange={set('showGst')} onLabel="GST note dikhao" offLabel="Chhupao" />
                </Field>
              </div>
            </Section>

            <Section icon={Palette} title="Look & Contact">
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <Field label="Theme Colour">
                  <SelectInput value={form.theme} onChange={set('theme')} options={THEME_OPTIONS} />
                </Field>
                <Field label="Your Name">
                  <TextInput value={form.preparedBy} onChange={set('preparedBy')} placeholder="Harsh Bhavsar" />
                </Field>
                <Field label="Your Designation">
                  <TextInput value={form.preparedByRole} onChange={set('preparedByRole')} placeholder="Business Development" />
                </Field>
                <Field label="Your Phone">
                  <TextInput value={form.preparedByPhone} onChange={set('preparedByPhone')} placeholder={COMPANY_BRAND.phone} />
                </Field>
                <Field label="Your Email" className="sm:col-span-2">
                  <TextInput type="email" value={form.preparedByEmail} onChange={set('preparedByEmail')} placeholder="you@firstownertech.com" />
                </Field>
              </div>
            </Section>
          </div>

          {/* ---------- Right: live preview + actions ---------- */}
          <div className="xl:sticky xl:top-2 xl:self-start">
            <div className="glass-strong overflow-hidden rounded-3xl">
              <div className="flex items-center justify-between gap-2 border-b border-white/50 bg-white/40 px-4 py-3">
                <div className="flex items-center gap-2">
                  <FileText size={15} className="text-brand-600" />
                  <span className="text-[13px] font-extrabold text-slate-700">Live Preview</span>
                </div>
                <button
                  onClick={() => openBrochurePreview(form)}
                  disabled={!ready}
                  className="flex items-center gap-1.5 rounded-xl bg-white/70 px-3 py-1.5 text-[12px] font-bold text-slate-600 hover:bg-white disabled:opacity-40"
                >
                  <Eye size={13} /> Full screen
                </button>
              </div>

              {ready ? (
                <iframe
                  title="Brochure preview"
                  srcDoc={previewHtml}
                  sandbox=""
                  className="h-[520px] w-full border-0 bg-white"
                />
              ) : (
                <div className="grid h-[520px] place-items-center px-8 text-center">
                  <div>
                    <Package size={34} className="mx-auto mb-3 text-slate-300" />
                    <p className="text-[14px] font-bold text-slate-600">Ek service select karo</p>
                    <p className="mt-1.5 text-[12.5px] font-medium text-slate-400">
                      Jaise hi koi service tick karoge, brochure yahan live ban jayegi.
                    </p>
                  </div>
                </div>
              )}

              {/* Share link */}
              <AnimatePresence>
                {shareUrl && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className={`flex items-center gap-2 border-t border-white/50 px-4 py-3 ${dirty ? 'bg-amber-500/10' : 'bg-emerald-500/8'}`}>
                      <Link2 size={14} className={`shrink-0 ${dirty ? 'text-amber-600' : 'text-emerald-600'}`} />
                      <span className={`min-w-0 flex-1 truncate text-[12px] font-semibold ${dirty ? 'text-amber-800' : 'text-emerald-800'}`}>
                        {dirty ? 'Changes save nahi hue — link abhi purani brochure dikhata hai' : shareUrl}
                      </span>
                      <button
                        onClick={() => (dirty ? doSave() : copyLink())}
                        className={`shrink-0 rounded-lg bg-white/70 px-2.5 py-1 text-[11.5px] font-bold hover:bg-white ${dirty ? 'text-amber-700' : 'text-emerald-700'}`}
                      >
                        {dirty ? 'Update' : 'Copy'}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Actions */}
              <div className="space-y-2 border-t border-white/50 bg-white/40 p-4">
                <motion.button
                  whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}
                  onClick={sendWhatsApp}
                  disabled={!ready || saving}
                  className="shine flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25d366] px-5 py-3 text-[14px] font-extrabold text-white shadow-lg disabled:opacity-40"
                  style={{ boxShadow: '0 10px 26px rgba(37,211,102,0.35)' }}
                >
                  {saving ? <Loader2 size={17} className="animate-spin" /> : <MessageCircle size={17} strokeWidth={2.4} />}
                  Send on WhatsApp
                </motion.button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={doSave}
                    disabled={!ready || saving || !dirty}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-300/70 bg-white/60 px-4 py-2.5 text-[12.5px] font-bold text-slate-600 hover:bg-white disabled:opacity-40"
                  >
                    <Save size={14} /> {!dirty ? 'Saved' : editingId ? 'Update' : 'Save & Link'}
                  </button>
                  <button
                    onClick={() => openBrochurePreview(form)}
                    disabled={!ready}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-300/70 bg-white/60 px-4 py-2.5 text-[12.5px] font-bold text-slate-600 hover:bg-white disabled:opacity-40"
                  >
                    <Send size={14} /> Print / PDF
                  </button>
                </div>

                <p className="pt-1 text-center text-[11px] font-medium leading-relaxed text-slate-400">
                  {shareUrl
                    ? 'Client link kholega to usse "Download PDF" ka option milega. Views Saved tab me dikhte hain.'
                    : 'Save karte hi ek share link banega — wahi WhatsApp pe jayega.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
