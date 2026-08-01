import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  Truck, Store, Wallet2, AlertCircle, Pencil, Trash2, Phone, MessageCircle,
  UserRound, IndianRupee, Hash, MapPin, Power, Tag,
} from 'lucide-react'
import { PageHead, StatStrip, Toolbar, DataTable, Chips, Pill, Avatar } from '../components/account/ui'
import FormModal from '../components/ui/FormModal'
import { vendors as seed, VENDOR_TYPES, STATUS } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { formatINR } from '../lib/format'
import { exportCSV, openWhatsApp } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const TYPE_TONE = { 'Hosting & Cloud': 'sky', 'Software & SaaS': 'violet', 'Freelancers & Editors': 'amber', 'Media & Equipment': 'emerald', 'Domain & SSL': 'brand', 'Marketing & PR': 'fuchsia', Other: 'slate' }

const FIELDS = [
  { key: 'name', label: 'Vendor Name', icon: Store },
  { key: 'type', label: 'Vendor Type', type: 'select', options: VENDOR_TYPES, icon: Tag },
  { key: 'contact', label: 'Contact Person', icon: UserRound },
  { key: 'mobile', label: 'Mobile', type: 'tel', icon: Phone },
  { key: 'gstin', label: 'GSTIN', icon: Hash },
  { key: 'city', label: 'City', icon: MapPin },
  { key: 'totalBusiness', label: 'Total Business (₹)', type: 'number', icon: IndianRupee },
  { key: 'paid', label: 'Amount Paid (₹)', type: 'number', icon: IndianRupee },
  { key: 'status', label: 'Status', type: 'select', options: STATUS, icon: Power },
]

const EXPORT_COLS = [
  { key: 'name', label: 'Vendor' }, { key: 'type', label: 'Type' }, { key: 'contact', label: 'Contact' },
  { key: 'mobile', label: 'Mobile' }, { key: 'gstin', label: 'GSTIN' }, { key: 'city', label: 'City' },
  { key: 'totalBusiness', label: 'Total Business' }, { key: 'paid', label: 'Paid' }, { key: 'status', label: 'Status' },
]

export default function Vendor() {
  const { toast, confirm, setExporter } = useCrmUI()
  // Server-backed: vendors shared across every CRM user.
  const { rows: list, add, update, remove } = useCrmCollection('vendors', seed)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')
  const [modal, setModal] = useState({ open: false, row: null })

  const withDue = useMemo(() => list.map((v) => ({ ...v, due: Math.max(0, Number(v.totalBusiness || 0) - Number(v.paid || 0)) })), [list])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return withDue.filter((v) => {
      if (type !== 'all' && v.type !== type) return false
      if (q && !`${v.name} ${v.type} ${v.contact} ${v.mobile} ${v.city} ${v.gstin}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [withDue, search, type])

  const stats = useMemo(() => ({
    vendors: list.length,
    business: withDue.reduce((s, v) => s + Number(v.totalBusiness || 0), 0),
    paid: withDue.reduce((s, v) => s + Number(v.paid || 0), 0),
    due: withDue.reduce((s, v) => s + v.due, 0),
  }), [list, withDue])

  const chipOpts = [{ id: 'all', label: 'All' }, ...VENDOR_TYPES.map((t) => ({ id: t, label: t }))]
  const counts = useMemo(() => {
    const c = { all: list.length }
    VENDOR_TYPES.forEach((t) => { c[t] = list.filter((v) => v.type === t).length })
    return c
  }, [list])

  const doExport = () => exportCSV('first-owner-vendors', filtered, EXPORT_COLS)
  useEffect(() => { setExporter(() => doExport()) }, [filtered, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (v) => {
    const patch = { ...v, totalBusiness: Number(v.totalBusiness) || 0, paid: Number(v.paid) || 0 }
    try {
      if (modal.row) {
        await update(modal.row.id, patch)
        toast('Vendor update ho gaya', 'success')
      } else {
        await add(patch)
        toast(`${patch.name} add ho gaya`, 'success')
      }
      setModal({ open: false, row: null })
    } catch (e) { toast(e.message, 'error') }
  }

  const del = async (v) => {
    const ok = await confirm({ title: 'Delete this vendor?', message: `${v.name} · ${v.type}${v.due > 0 ? ` · ₹${formatINR(v.due)} due pending!` : ''}`, confirmLabel: 'Delete' })
    if (ok) {
      try { await remove(v.id); toast('Vendor deleted', 'success') }
      catch (e) { toast(e.message, 'error') }
    }
  }

  const columns = [
    { key: 'name', label: 'Vendor', render: (v) => <Avatar name={v.name} sub={v.city} /> },
    { key: 'type', label: 'Type', align: 'center', render: (v) => <Pill tone={TYPE_TONE[v.type] || 'slate'}>{v.type}</Pill> },
    {
      key: 'contact', label: 'Contact', render: (v) => (
        <div className="text-[11.5px] font-bold text-slate-500">
          <p>{v.contact}</p>
          <p className="mt-0.5 flex items-center gap-1 text-slate-400"><Phone size={11} /> {v.mobile}</p>
        </div>
      ),
    },
    { key: 'gstin', label: 'GSTIN', render: (v) => <span className="font-mono text-[11.5px] font-bold text-slate-500">{v.gstin}</span> },
    { key: 'totalBusiness', label: 'Total Business', align: 'right', cell: 'tnum', render: (v) => <span className="text-[13px] font-extrabold text-slate-800">₹{formatINR(v.totalBusiness)}</span> },
    { key: 'paid', label: 'Paid', align: 'right', cell: 'tnum', render: (v) => <span className="text-[13px] font-bold text-emerald-600">₹{formatINR(v.paid)}</span> },
    {
      key: 'due', label: 'Outstanding', align: 'right', cell: 'tnum',
      render: (v) => <span className={`text-[13.5px] font-extrabold ${v.due > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{v.due > 0 ? `₹${formatINR(v.due)}` : '—'}</span>,
    },
    { key: 'status', label: 'Status', align: 'center', render: (v) => <Pill tone={v.status === 'Active' ? 'emerald' : 'slate'}>{v.status}</Pill> },
    {
      key: 'act', label: 'Actions', align: 'center', render: (v) => (
        <div className="flex items-center justify-center gap-1">
          <button onClick={() => openWhatsApp(v.mobile, `Hello ${v.contact} 👋 — First Owner se baat kar rahe hain.`)} title="WhatsApp" className="grid h-8 w-8 place-items-center rounded-lg text-[#128c3e] hover:bg-emerald-500/12 transition-colors"><MessageCircle size={15} /></button>
          <button onClick={() => setModal({ open: true, row: v })} className="grid h-8 w-8 place-items-center rounded-lg text-brand-600 hover:bg-brand-500/12 transition-colors"><Pencil size={15} /></button>
          <button onClick={() => del(v)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={Truck} title="Vendor" accent="Master" subtitle="Hosting, software, freelancers, equipment aur marketing vendors — business, payment aur outstanding"
        onRefresh={() => toast('Vendors refreshed', 'info')} onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }} />

      <StatStrip cards={[
        { label: 'Total Business', value: stats.business, prefix: '₹', icon: Store, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'All vendors' },
        { label: 'Paid to Vendors', value: stats.paid, prefix: '₹', icon: Wallet2, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'Settled' },
        { label: 'Outstanding', value: stats.due, prefix: '₹', icon: AlertCircle, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: 'Payable' },
        { label: 'Vendors', value: stats.vendors, icon: Truck, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: 'Registered' },
      ]} />

      <Toolbar title="Vendor List" note="Outstanding = total business − paid. Payment Master se voucher banao to yahan paid update karo."
        search={search} setSearch={setSearch} placeholder="Search vendor, contact, city…"
        addLabel="Add Vendor" onAdd={() => setModal({ open: true, row: null })} />

      <Chips options={chipOpts} value={type} onChange={setType} counts={counts} />

      <div className="flex items-center gap-2 px-1 text-[12px] font-semibold text-slate-500">
        <span className="rounded-full bg-brand-500/12 px-2.5 py-0.5 text-brand-700">{filtered.length}</span>
        showing of {list.length} vendors
        <span className="ml-auto text-[13px] font-extrabold text-rose-600 tnum">
          Filtered outstanding: ₹{formatINR(filtered.reduce((s, v) => s + v.due, 0))}
        </span>
      </div>

      <DataTable columns={columns} rows={filtered} empty="Koi vendor nahi mila" />

      <FormModal
        open={modal.open}
        title={modal.row ? `Edit — ${modal.row.name}` : 'Add Vendor'}
        subtitle={modal.row ? 'Vendor details update karo' : 'Naya vendor register karo'}
        fields={FIELDS}
        initial={modal.row || { type: 'Transport', status: 'Active', totalBusiness: 0, paid: 0, city: 'Ahmedabad' }}
        saveLabel={modal.row ? 'Save Changes' : 'Add Vendor'}
        onSave={save}
        onClose={() => setModal({ open: false, row: null })}
      />
    </motion.div>
  )
}
