import { useState, useRef, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  Building2, Phone, Mail, Globe, ReceiptText, MapPin, Image as ImageIcon,
  Upload, FileText, Check, Share2, UserCog, MessageCircle, Sparkles,
} from 'lucide-react'
import Tilt3D from '../components/Tilt3D'
import { useCrmCollection } from '../lib/useCrmCollection'
import { exportCSV, openWhatsApp } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

function Field({ label, icon: Icon, value, onChange, placeholder, type = 'text' }) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
        <Icon size={13} className="text-brand-500" />
        {label}
      </label>
      <div className="field flex items-center rounded-xl px-3 py-2.5">
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
        />
      </div>
    </div>
  )
}

export default function TotalCompany() {
  const { toast, setExporter } = useCrmUI()
  // Server-backed: company profile ek hi row (id: 'company') hai jo poore CRM me shared hai.
  const { rows, add, update: saveProfile } = useCrmCollection('company_profile')
  const [form, setForm] = useState({
    name: 'First Owner',
    phone: '+91 6357313310 | +91 6357317630',
    email: 'info@firstowner.com',
    website: 'www.firstowner.com',
    gst: 'GSTIN',
    city: 'Ahmedabad',
    logo: 'uploads/crm-1781420212-4f789641.jpg',
    address: '811/A Golden Triangle Complex, S P Stadium Road, Navranpura, Ahmedabad',
    footer: 'Thank you for choosing First Owner',
  })
  const [saved, setSaved] = useState(false)
  const fileRef = useRef(null)

  // Server se profile aate hi form usi se bhar do
  const profile = rows.find((r) => String(r.id) === 'company') || rows[0]
  useEffect(() => {
    if (profile) setForm((f) => ({ ...f, ...profile }))
  }, [profile])

  const update = (key) => (val) => setForm((f) => ({ ...f, [key]: val }))
  const save = async () => {
    try {
      // Row missing ho to pehli baar bana do, warna usi ko update karo
      if (profile) await saveProfile(profile.id, form)
      else await add(form)
      setSaved(true)
      setTimeout(() => setSaved(false), 1800)
      toast('Company profile saved', 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const onFile = (e) => {
    const f = e.target.files?.[0]
    if (f) {
      setForm((s) => ({ ...s, logo: `uploads/${f.name}` }))
      toast(`Logo "${f.name}" selected`, 'success')
    }
  }

  const companyText = () =>
    `${form.name}\n${form.address}\n📞 ${form.phone}\n✉️ ${form.email}\n🌐 ${form.website}\nGST: ${form.gst}\n\n${form.footer}`
  const adminText = () =>
    `First Owner CRM — Admin Profile\nCompany: ${form.name}\n📞 ${form.phone}\n✉️ ${form.email}\n🌐 ${form.website}`

  const copyShare = (label, text) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast(`${label} copied to clipboard`, 'success'),
        () => toast(`${label} ready to share`, 'info'),
      )
    } else {
      toast(`${label} ready to share`, 'info')
    }
  }

  useEffect(() => {
    setExporter(() =>
      exportCSV('first-owner-company-profile', [form], [
        { key: 'name', label: 'Company Name' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
        { key: 'website', label: 'Website' },
        { key: 'gst', label: 'GST Number' },
        { key: 'city', label: 'City' },
        { key: 'address', label: 'Address' },
        { key: 'footer', label: 'Report Footer' },
      ]),
    )
  }, [form, setExporter])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 px-6 pb-12"
    >
      {/* Heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <Building2 size={23} strokeWidth={2.1} />
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              Total <span className="text-gradient">Companies</span>
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Company profile, address, contact, GST and website settings
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }}
            onClick={() => copyShare('Company profile', companyText())}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <Share2 size={15} /> Share Company Profile
          </motion.button>
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }}
            onClick={() => copyShare('Admin profile', adminText())}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <UserCog size={15} /> Share Admin Profile
          </motion.button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
        {/* ---- Form card ---- */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.06 }}
          className="glass-strong glass-sheen depth-2 rounded-3xl p-6"
        >
          <div className="mb-5 flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
              <Sparkles size={16} strokeWidth={2.3} />
            </div>
            <div>
              <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">First Owner Company Profile Form</h3>
              <p className="text-[11.5px] font-medium text-slate-500">Company profile settings for CRM header, reports and office records.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field label="Company Name" icon={Building2} value={form.name}    onChange={update('name')} />
            <Field label="Phone Number" icon={Phone}     value={form.phone}   onChange={update('phone')} />
            <Field label="Email"        icon={Mail}      value={form.email}   onChange={update('email')} />
            <Field label="Website"      icon={Globe}     value={form.website} onChange={update('website')} />
            <Field label="GST Number"   icon={ReceiptText} value={form.gst}   onChange={update('gst')} />
            <Field label="City"         icon={MapPin}    value={form.city}    onChange={update('city')} />
          </div>

          {/* Logo */}
          <div className="mt-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
              <ImageIcon size={13} className="text-brand-500" /> Company Logo
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="field flex flex-1 items-center gap-2 rounded-xl px-3 py-2.5">
                <span className="truncate text-[13px] font-semibold text-slate-600">{form.logo}</span>
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
              <motion.button
                whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                onClick={() => fileRef.current?.click()}
                className="glass shine flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold text-brand-600"
              >
                <Upload size={15} /> Choose File
              </motion.button>
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <FileText size={12} /> This logo appears on printable report headers.
            </p>
          </div>

          {/* Address */}
          <div className="mt-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
              <MapPin size={13} className="text-brand-500" /> Address
            </label>
            <div className="field rounded-xl px-3 py-2.5">
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => update('address')(e.target.value)}
                className="w-full resize-none bg-transparent text-[13.5px] font-semibold text-slate-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Report Footer */}
          <div className="mt-4">
            <Field label="Report Footer" icon={FileText} value={form.footer} onChange={update('footer')} />
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
              onClick={save}
              className={`shine flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg transition-colors ${
                saved ? 'bg-emerald-500' : 'bg-gradient-to-r from-emerald-500 to-teal-500'
              }`}
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
            >
              {saved ? <Check size={16} /> : null}
              {saved ? 'Saved!' : 'Save Company Profile'}
            </motion.button>
            <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }}
              onClick={() => { openWhatsApp('', companyText()); toast('WhatsApp share opened', 'success') }}
              className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-[#128c3e] hover:bg-[#25d366]/10 transition-colors">
              <MessageCircle size={15} /> Share Company by WhatsApp
            </motion.button>
            <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }}
              onClick={() => { openWhatsApp('', adminText()); toast('WhatsApp share opened', 'success') }}
              className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-[#128c3e] hover:bg-[#25d366]/10 transition-colors">
              <MessageCircle size={15} /> Share Admin by WhatsApp
            </motion.button>
          </div>
        </motion.div>

        {/* ---- Live preview card ---- */}
        <Tilt3D max={7} lift={14} className="scene rounded-3xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
            className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
          >
            <div className="border-b border-white/50 bg-gradient-to-r from-brand-500/10 to-accent-500/10 px-5 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-brand-600">Live Preview · Report Header</p>
            </div>
            <div className="p-6">
              {/* Header row */}
              <div className="flex items-center gap-3">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 via-violet-500 to-accent-400 text-white shadow-lg">
                  <Building2 size={26} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[18px] font-extrabold tracking-tight text-slate-800">{form.name || 'Company Name'}</p>
                  <p className="truncate text-[12px] font-semibold text-brand-600">{form.website || 'website'}</p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5 text-[12.5px] font-medium text-slate-600">
                <p className="flex items-center gap-2"><Phone size={14} className="text-slate-400" /> {form.phone || '—'}</p>
                <p className="flex items-center gap-2"><Mail size={14} className="text-slate-400" /> {form.email || '—'}</p>
                <p className="flex items-center gap-2"><ReceiptText size={14} className="text-slate-400" /> GST: {form.gst || '—'}</p>
                <p className="flex items-start gap-2"><MapPin size={14} className="mt-0.5 shrink-0 text-slate-400" /> <span>{form.address || '—'}</span></p>
              </div>

              <div className="mt-5 rounded-2xl bg-gradient-to-r from-brand-500/8 to-accent-500/8 px-4 py-3 text-center">
                <p className="text-[12px] font-semibold italic text-slate-600">“{form.footer || 'Report footer text'}”</p>
              </div>

              <p className="mt-3 text-center text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">{form.city}</p>
            </div>
          </motion.div>
        </Tilt3D>
      </div>
    </motion.div>
  )
}
