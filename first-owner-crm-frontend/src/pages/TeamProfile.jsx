import { useState, useEffect, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  IdCard, Save, Check, X, Trash2, RefreshCw, Clock, BadgeCheck, Ban,
  ExternalLink, Loader2, Plus, Camera, Instagram, Linkedin, Facebook,
  Youtube, Globe, Twitter, Eye,
} from 'lucide-react'
import { useAuth } from '../context/Auth'
import { useCrmUI } from '../context/CrmUI'
import {
  saveProfile, listProfiles, approveProfile, rejectProfile, deleteProfile,
  uploadPhoto, profileLiveUrl, photoSrc,
} from '../lib/profileApi'
import Select from '../components/ui/Select'

/*
 * Website Profile — a team member's public page on the main website.
 *   Employee    : apni photo + experience + study + social links bharo
 *                 → "Approval ke liye bhejo"
 *   Super Admin : pending profiles dekho → Approve (website pe live at
 *                 /team/<slug>) / Reject / Delete
 * Data lives on the SERVER (main website), so both roles see the same queue.
 * Any edit to an approved profile goes back to pending — nothing reaches the
 * website without a super-admin's OK.
 */

const statusTone = {
  pending: 'bg-amber-500/12 text-amber-600',
  approved: 'bg-emerald-500/12 text-emerald-600',
  rejected: 'bg-rose-500/12 text-rose-600',
}
const statusLabel = { pending: 'Approval pending', approved: 'Live on website', rejected: 'Rejected' }

const SOCIAL_FIELDS = [
  { key: 'instagram', label: 'Instagram', icon: Instagram, ph: 'instagram.com/yourname' },
  { key: 'linkedin', label: 'LinkedIn', icon: Linkedin, ph: 'linkedin.com/in/yourname' },
  { key: 'facebook', label: 'Facebook', icon: Facebook, ph: 'facebook.com/yourname' },
  { key: 'youtube', label: 'YouTube', icon: Youtube, ph: 'youtube.com/@yourname' },
  { key: 'twitter', label: 'X / Twitter', icon: Twitter, ph: 'x.com/yourname' },
  { key: 'website', label: 'Website / Blog', icon: Globe, ph: 'yoursite.com' },
]

const EMPTY = {
  name: '', role: '', group: 'team', department: '', city: '', photo: '',
  tagline: '', bio: '', about: '', expYears: '', joinedYear: '', quote: '',
  experience: [], education: [],
  skills: '', certifications: '', achievements: '', languages: '', specialities: '',
  showContact: false, email: '', phone: '', whatsapp: '',
  social: { instagram: '', linkedin: '', facebook: '', youtube: '', twitter: '', website: '' },
}

const csv = (arr) => (Array.isArray(arr) ? arr.join(', ') : arr || '')
const toList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean)

// Server row → editable form shape.
function toForm(p, user) {
  if (!p) return { ...EMPTY, name: user?.name || '', role: user?.role || '', email: user?.email || '', phone: user?.mobile || '' }
  return {
    ...EMPTY, ...p,
    expYears: p.expYears ?? '',
    experience: p.experience || [],
    education: p.education || [],
    skills: csv(p.skills), certifications: csv(p.certifications),
    achievements: csv(p.achievements), languages: csv(p.languages), specialities: csv(p.specialities),
    social: { ...EMPTY.social, ...(p.social || {}) },
  }
}

// Form shape → API payload.
const toPayload = (f) => ({
  ...f,
  expYears: f.expYears === '' ? undefined : Number(f.expYears),
  skills: toList(f.skills), certifications: toList(f.certifications),
  achievements: toList(f.achievements), languages: toList(f.languages), specialities: toList(f.specialities),
  experience: (f.experience || []).filter((e) => (e.title || '').trim()),
  education: (f.education || []).filter((e) => (e.degree || '').trim()),
})

const inputCls =
  'w-full rounded-2xl border border-slate-200 bg-white/70 px-4 py-2.5 text-[13.5px] font-medium text-slate-700 outline-none focus:border-brand-400'
const labelCls = 'mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500'

function Field({ label, children, full }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <label className={labelCls}>{label}</label>
      {children}
    </div>
  )
}

export default function TeamProfile() {
  const { currentUser, roleId } = useAuth()
  const { toast, confirm } = useCrmUI()
  const isSuperAdmin = roleId === 'super-admin'

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState('')
  const [busy, setBusy] = useState('')       // '' | 'save' | 'photo' | <id>
  const [form, setForm] = useState(EMPTY)
  const [preview, setPreview] = useState(null)

  // Super-admin sees every profile; everyone else only their own.
  const load = useCallback(async () => {
    setLoading(true); setLoadErr('')
    try {
      const all = await listProfiles(isSuperAdmin ? {} : { authorId: currentUser?.id })
      setRows(all)
      const own = all.find((p) => String(p.authorId ?? '') === String(currentUser?.id ?? ''))
      setForm(toForm(own, currentUser))
    } catch (e) { setLoadErr(e.message || 'Load nahi ho paya.') }
    setLoading(false)
  }, [isSuperAdmin, currentUser])

  useEffect(() => { load() }, [load])

  const mine = useMemo(
    () => rows.find((p) => String(p.authorId ?? '') === String(currentUser?.id ?? '')),
    [rows, currentUser?.id],
  )
  const counts = useMemo(() => ({
    pending: rows.filter((p) => p.status === 'pending').length,
    approved: rows.filter((p) => p.status === 'approved').length,
    rejected: rows.filter((p) => p.status === 'rejected').length,
  }), [rows])

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setSocial = (k, v) => setForm((f) => ({ ...f, social: { ...f.social, [k]: v } }))

  const addRow = (key, blank) => setForm((f) => ({ ...f, [key]: [...(f[key] || []), blank] }))
  const setRow = (key, i, patch) =>
    setForm((f) => ({ ...f, [key]: f[key].map((r, j) => (j === i ? { ...r, ...patch } : r)) }))
  const delRow = (key, i) => setForm((f) => ({ ...f, [key]: f[key].filter((_, j) => j !== i) }))

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy('photo')
    try {
      const url = await uploadPhoto(file)
      set('photo', url)
      toast('Photo upload ho gayi', 'success')
    } catch (err) { toast(err.message, 'error') }
    setBusy('')
  }

  const save = async () => {
    if (!form.name.trim()) return toast('Apna naam likho', 'warn')
    if (!form.role.trim()) return toast('Role / position likho', 'warn')
    setBusy('save')
    try {
      await saveProfile(toPayload(form), { id: currentUser?.id, name: currentUser?.name })
      toast('Profile Super Admin ko approval ke liye bhej di', 'success')
      load()
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const decide = async (row, action) => {
    if (action === 'reject') {
      const ok = await confirm({
        title: `${row.name} ki profile reject karein?`,
        message: 'Ye profile website pe publish nahi hogi. Member ko rejected dikhega.',
        confirmLabel: 'Reject', tone: 'rose',
      })
      if (!ok) return
    }
    setBusy(row.id)
    try {
      if (action === 'approve') {
        await approveProfile(row.id, currentUser?.name || 'Super Admin')
        toast('Approved — profile website pe live ho gayi', 'success')
      } else {
        await rejectProfile(row.id, currentUser?.name || 'Super Admin', '')
        toast('Profile reject kar di', 'warn')
      }
      load()
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const remove = async (row) => {
    const ok = await confirm({
      title: `${row.name} ki profile delete karein?`,
      message: 'Ye poori tarah hat jayegi — website se bhi.',
      confirmLabel: 'Delete', tone: 'rose',
    })
    if (!ok) return
    setBusy(row.id)
    try { await deleteProfile(row.id); toast('Delete ho gayi', 'warn'); load() }
    catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12"
    >
      {/* heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="flex items-center gap-3 pt-1"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <IdCard size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Company &amp; <span className="text-gradient">Tech Profile</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            {isSuperAdmin
              ? 'Team members ki profiles approve karo — approve karte hi website ke Team page pe live.'
              : 'Apni photo, experience aur study bharo — approve hote hi website ke Team page pe aapka apna page ban jayega.'}
          </p>
        </div>
      </motion.div>

      {/* stat cards (super admin) */}
      {isSuperAdmin && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { k: 'pending', label: 'Pending', n: counts.pending, icon: Clock, grad: 'from-amber-500 to-orange-400' },
            { k: 'approved', label: 'Live', n: counts.approved, icon: BadgeCheck, grad: 'from-emerald-500 to-teal-400' },
            { k: 'rejected', label: 'Rejected', n: counts.rejected, icon: Ban, grad: 'from-rose-500 to-pink-400' },
          ].map((c) => (
            <div key={c.k} className="glass-strong glass-sheen depth-1 rounded-3xl p-4 flex items-center gap-3">
              <div className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br ${c.grad} text-white shadow`}>
                <c.icon size={19} strokeWidth={2.2} />
              </div>
              <div>
                <div className="text-[22px] font-extrabold tracking-tight text-slate-800 tnum">{c.n}</div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{c.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* my profile status */}
      {mine && (
        <div className="glass-strong glass-sheen depth-1 flex flex-wrap items-center gap-3 rounded-3xl p-4">
          <span className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${statusTone[mine.status]}`}>
            {statusLabel[mine.status] || mine.status}
          </span>
          <span className="text-[12.5px] font-medium text-slate-500">
            {mine.status === 'approved'
              ? 'Aapki profile website pe live hai — ye link Instagram pe share kar sakte ho.'
              : mine.status === 'rejected'
                ? `Super Admin ne reject kiya${mine.reviewNote ? ` — ${mine.reviewNote}` : ''}. Sudhar ke dobara bhejo.`
                : 'Super Admin ke approval ka intezaar hai.'}
          </span>
          {mine.status === 'approved' && (
            <a href={profileLiveUrl(mine.slug)} target="_blank" rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 px-3 py-1.5 text-[12.5px] font-bold text-emerald-600 hover:bg-emerald-50">
              <ExternalLink size={14} /> /team/{mine.slug}
            </a>
          )}
        </div>
      )}

      {/* ── the form ── */}
      <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <h2 className="mb-4 text-[16px] font-extrabold text-slate-800">
          {mine ? 'Apni profile update karo' : 'Apni profile banao'}
        </h2>

        {/* photo + basics */}
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-3xl border-2 border-brand-200 bg-slate-100">
            {form.photo
              ? <img src={photoSrc(form.photo)} alt="" className="h-full w-full object-cover" />
              : <Camera size={26} className="text-slate-400" />}
          </div>
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg">
              {busy === 'photo' ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
              {form.photo ? 'Photo badlo' : 'Photo upload karo'}
              <input type="file" accept="image/*" className="hidden" onChange={pickPhoto} disabled={busy === 'photo'} />
            </label>
            <p className="mt-1.5 text-[11.5px] text-slate-500">Square photo best lagti hai (JPG/PNG, 5MB tak).</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Naam *"><input className={inputCls} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Anand Jethwa" /></Field>
          <Field label="Role / Position *"><input className={inputCls} value={form.role} onChange={(e) => set('role', e.target.value)} placeholder="Full Stack Developer" /></Field>
          <Field label="Section">
            <Select className={inputCls} value={form.group} onChange={(e) => set('group', e.target.value)}>
              <option value="team">Team</option>
              <option value="management">Management</option>
            </Select>
          </Field>
          <Field label="Department"><input className={inputCls} value={form.department} onChange={(e) => set('department', e.target.value)} placeholder="Development / Marketing" /></Field>
          <Field label="City"><input className={inputCls} value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Ahmedabad" /></Field>
          <Field label="Experience (years)"><input type="number" min="0" className={inputCls} value={form.expYears} onChange={(e) => set('expYears', e.target.value)} placeholder="5" /></Field>
          <Field label="First Owner join year"><input className={inputCls} value={form.joinedYear} onChange={(e) => set('joinedYear', e.target.value)} placeholder="2021" /></Field>
          <Field label="Tagline (ek line)"><input className={inputCls} value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Full stack developer, 40+ projects delivered" /></Field>
          <Field label="Short bio (Google me yahi dikhega)" full>
            <textarea rows={2} className={inputCls} value={form.bio} onChange={(e) => set('bio', e.target.value)}
              placeholder="2-3 line me apne baare me — kaam, experience, speciality." />
          </Field>
          <Field label="About / apni kahani (lambi)" full>
            <textarea rows={5} className={inputCls} value={form.about} onChange={(e) => set('about', e.target.value)}
              placeholder="Tech me kaise aaye, kaunse projects lead kiye, kya sikhaya… (paragraph alag karne ke liye enter dabao)" />
          </Field>
          <Field label="Favourite quote" full><input className={inputCls} value={form.quote} onChange={(e) => set('quote', e.target.value)} placeholder="Code karo, ship karo, repeat…" /></Field>
        </div>

        {/* experience */}
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[14px] font-extrabold text-slate-800">Work Experience</h3>
            <button onClick={() => addRow('experience', { title: '', org: '', from: '', to: '', desc: '' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[12.5px] font-bold text-slate-600 hover:bg-slate-50">
              <Plus size={14} /> Add
            </button>
          </div>
          <div className="space-y-2.5">
            {!form.experience.length && <p className="text-[12.5px] text-slate-500">Abhi koi experience add nahi kiya.</p>}
            {form.experience.map((e, i) => (
              <div key={i} className="rounded-2xl border border-slate-200/70 bg-white/60 p-3">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input className={inputCls} value={e.title || ''} onChange={(ev) => setRow('experience', i, { title: ev.target.value })} placeholder="Designation (e.g. Frontend Developer)" />
                  <input className={inputCls} value={e.org || ''} onChange={(ev) => setRow('experience', i, { org: ev.target.value })} placeholder="Company / Organisation" />
                  <input className={inputCls} value={e.from || ''} onChange={(ev) => setRow('experience', i, { from: ev.target.value })} placeholder="From (2019)" />
                  <input className={inputCls} value={e.to || ''} onChange={(ev) => setRow('experience', i, { to: ev.target.value })} placeholder="To (Present)" />
                  <textarea rows={2} className={`${inputCls} sm:col-span-2`} value={e.desc || ''} onChange={(ev) => setRow('experience', i, { desc: ev.target.value })} placeholder="Kya kaam kiya (optional)" />
                </div>
                <button onClick={() => delRow('experience', i)} className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-rose-500 hover:text-rose-600">
                  <Trash2 size={13} /> Hatao
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* education */}
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[14px] font-extrabold text-slate-800">Education / Study</h3>
            <button onClick={() => addRow('education', { degree: '', school: '', year: '' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[12.5px] font-bold text-slate-600 hover:bg-slate-50">
              <Plus size={14} /> Add
            </button>
          </div>
          <div className="space-y-2.5">
            {!form.education.length && <p className="text-[12.5px] text-slate-500">Abhi koi study add nahi ki.</p>}
            {form.education.map((e, i) => (
              <div key={i} className="rounded-2xl border border-slate-200/70 bg-white/60 p-3">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input className={inputCls} value={e.degree || ''} onChange={(ev) => setRow('education', i, { degree: ev.target.value })} placeholder="Degree (B.Com)" />
                  <input className={inputCls} value={e.school || ''} onChange={(ev) => setRow('education', i, { school: ev.target.value })} placeholder="College / School" />
                  <input className={inputCls} value={e.year || ''} onChange={(ev) => setRow('education', i, { year: ev.target.value })} placeholder="Year (2018)" />
                </div>
                <button onClick={() => delRow('education', i)} className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-rose-500 hover:text-rose-600">
                  <Trash2 size={13} /> Hatao
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* lists */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Field label="Skills (comma se alag karo)"><input className={inputCls} value={form.skills} onChange={(e) => set('skills', e.target.value)} placeholder="React, Node.js, Figma, SEO" /></Field>
          <Field label="Languages"><input className={inputCls} value={form.languages} onChange={(e) => set('languages', e.target.value)} placeholder="Gujarati, Hindi, English" /></Field>
          <Field label="Certifications" full><input className={inputCls} value={form.certifications} onChange={(e) => set('certifications', e.target.value)} placeholder="Basic Mountaineering Course (NIM), Wilderness First Aid" /></Field>
          <Field label="Achievements" full><input className={inputCls} value={form.achievements} onChange={(e) => set('achievements', e.target.value)} placeholder="40+ websites delivered, AWS Certified 2025" /></Field>
          <Field label="Specialization" full><input className={inputCls} value={form.specialities} onChange={(e) => set('specialities', e.target.value)} placeholder="Client Relations, Operations, Technical Support" /></Field>
        </div>

        {/* social */}
        <div className="mt-6">
          <h3 className="mb-2 text-[14px] font-extrabold text-slate-800">Social links</h3>
          <p className="mb-3 text-[12px] text-slate-500">Ye links aapke profile page pe dikhenge — SEO ke liye bhi acche hain.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {SOCIAL_FIELDS.map((s) => (
              <div key={s.key}>
                <label className={`${labelCls} flex items-center gap-1.5`}><s.icon size={13} /> {s.label}</label>
                <input className={inputCls} value={form.social[s.key] || ''} onChange={(e) => setSocial(s.key, e.target.value)} placeholder={s.ph} />
              </div>
            ))}
          </div>
        </div>

        {/* contact */}
        <div className="mt-6">
          <label className="flex items-center gap-2 text-[13px] font-bold text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!!form.showContact} onChange={(e) => set('showContact', e.target.checked)} />
            Contact details website pe dikhaun
          </label>
          {form.showContact && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Email"><input className={inputCls} value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
              <Field label="Phone"><input className={inputCls} value={form.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
              <Field label="WhatsApp"><input className={inputCls} value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="919876543210" /></Field>
            </div>
          )}
        </div>

        <motion.button
          whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
          onClick={save} disabled={busy === 'save'}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg disabled:opacity-60"
        >
          {busy === 'save' ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Approval ke liye bhejo
        </motion.button>
        <p className="mt-2 text-[11.5px] text-slate-500">
          Har save ke baad profile dobara Super Admin ke approval me jayegi — approve hone tak website pe purani/koi profile nahi badlegi.
        </p>
      </div>

      {/* ── super-admin queue ── */}
      {isSuperAdmin && (
        <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-slate-800">Saari profiles</h2>
            <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={load}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[12.5px] font-bold text-slate-600 hover:bg-slate-50">
              <RefreshCw size={14} /> Refresh
            </motion.button>
          </div>

          {loading ? (
            <div className="py-10 text-center text-[13px] font-medium text-slate-500">
              <Loader2 size={20} className="mx-auto mb-2 animate-spin text-brand-500" /> Load ho raha hai…
            </div>
          ) : loadErr ? (
            <div className="rounded-2xl bg-rose-500/8 p-4 text-[13px] font-medium text-rose-600">{loadErr}</div>
          ) : !rows.length ? (
            <div className="py-10 text-center">
              <div className="mb-2 text-3xl">🪪</div>
              <div className="text-[13.5px] font-bold text-slate-700">Abhi koi profile nahi</div>
              <div className="text-[12.5px] text-slate-500">Jab team members profile bharenge, yahan dikhengi.</div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {rows.map((p) => (
                <motion.div key={p.id} layout
                  className="row-glow flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/70 bg-white/60 px-4 py-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl bg-slate-100 text-[15px] font-extrabold text-slate-500">
                    {p.photo ? <img src={photoSrc(p.photo)} alt="" className="h-full w-full object-cover" /> : (p.name || '?')[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-extrabold text-slate-800">{p.name}</div>
                    <div className="text-[12px] font-medium text-slate-500">
                      {p.role}{p.group === 'management' ? ' · Management' : ''}{p.city ? ` · ${p.city}` : ''}
                    </div>
                  </div>
                  <span className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${statusTone[p.status] || 'bg-slate-500/10 text-slate-600'}`}>
                    {statusLabel[p.status] || p.status}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => setPreview(p)} title="Dekho"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                      <Eye size={15} />
                    </button>
                    {p.status === 'approved' && (
                      <a href={profileLiveUrl(p.slug)} target="_blank" rel="noreferrer" title="Website pe dekho"
                        className="rounded-lg border border-slate-200 p-2 text-emerald-600 hover:bg-emerald-50">
                        <ExternalLink size={15} />
                      </a>
                    )}
                    {p.status !== 'approved' && (
                      <button onClick={() => decide(p, 'approve')} disabled={busy === p.id} title="Approve"
                        className="rounded-lg border border-emerald-200 p-2 text-emerald-600 hover:bg-emerald-50 disabled:opacity-50">
                        {busy === p.id ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                      </button>
                    )}
                    {p.status !== 'rejected' && (
                      <button onClick={() => decide(p, 'reject')} disabled={busy === p.id} title="Reject"
                        className="rounded-lg border border-amber-200 p-2 text-amber-600 hover:bg-amber-50 disabled:opacity-50">
                        <Ban size={15} />
                      </button>
                    )}
                    <button onClick={() => remove(p)} disabled={busy === p.id} title="Delete"
                      className="rounded-lg border border-rose-200 p-2 text-rose-500 hover:bg-rose-50 disabled:opacity-50">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── preview modal ── */}
      <AnimatePresence>
        {preview && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm"
            onClick={() => setPreview(null)}
          >
            <motion.div
              initial={{ scale: 0.94, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94, y: 16 }}
              onClick={(e) => e.stopPropagation()}
              className="scroll-area max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-start gap-4">
                <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-3xl bg-slate-100 text-[26px] font-extrabold text-slate-400">
                  {preview.photo ? <img src={photoSrc(preview.photo)} alt="" className="h-full w-full object-cover" /> : (preview.name || '?')[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[19px] font-extrabold text-slate-800">{preview.name}</h3>
                  <div className="text-[13px] font-bold text-brand-600">{preview.role}</div>
                  {preview.tagline && <p className="mt-1 text-[13px] text-slate-500">{preview.tagline}</p>}
                </div>
                <button onClick={() => setPreview(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
              </div>

              {preview.bio && <p className="mb-3 text-[13.5px] leading-relaxed text-slate-600">{preview.bio}</p>}
              {preview.about && <p className="mb-4 whitespace-pre-line text-[13px] leading-relaxed text-slate-500">{preview.about}</p>}

              {!!preview.experience?.length && (
                <div className="mb-4">
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Experience</div>
                  {preview.experience.map((e, i) => (
                    <div key={i} className="mb-1.5 text-[13px] text-slate-600">
                      <b className="text-slate-800">{e.title}</b>{e.org ? ` — ${e.org}` : ''}
                      {(e.from || e.to) ? ` (${[e.from, e.to || 'Present'].filter(Boolean).join(' – ')})` : ''}
                    </div>
                  ))}
                </div>
              )}
              {!!preview.education?.length && (
                <div className="mb-4">
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Education</div>
                  {preview.education.map((e, i) => (
                    <div key={i} className="mb-1.5 text-[13px] text-slate-600">
                      <b className="text-slate-800">{e.degree}</b>{e.school ? ` — ${e.school}` : ''}{e.year ? ` (${e.year})` : ''}
                    </div>
                  ))}
                </div>
              )}
              {!!preview.skills?.length && (
                <div className="mb-4 flex flex-wrap gap-1.5">
                  {preview.skills.map((s) => (
                    <span key={s} className="rounded-lg bg-brand-500/10 px-2.5 py-1 text-[11.5px] font-bold text-brand-600">{s}</span>
                  ))}
                </div>
              )}


              {isSuperAdmin && (
                <div className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
                  {preview.status !== 'approved' && (
                    <button onClick={() => { decide(preview, 'approve'); setPreview(null) }}
                      className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-[13px] font-bold text-white shadow">
                      <Check size={15} /> Approve
                    </button>
                  )}
                  {preview.status !== 'rejected' && (
                    <button onClick={() => { decide(preview, 'reject'); setPreview(null) }}
                      className="inline-flex items-center gap-2 rounded-2xl border border-amber-200 px-4 py-2 text-[13px] font-bold text-amber-600 hover:bg-amber-50">
                      <Ban size={15} /> Reject
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
