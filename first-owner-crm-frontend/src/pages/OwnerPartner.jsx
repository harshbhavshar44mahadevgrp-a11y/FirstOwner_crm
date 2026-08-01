import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  Handshake, PiggyBank, TrendingDown, Users, Percent, Pencil, Trash2, Phone, Mail,
  UserRound, IndianRupee, CalendarPlus, Power, BadgeCheck,
} from 'lucide-react'
import { PageHead, StatStrip, Toolbar, DataTable, Pill, Avatar } from '../components/account/ui'
import FormModal from '../components/ui/FormModal'
import { owners as seed, OWNER_ROLES, STATUS } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { formatINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const ROLE_TONE = { Owner: 'brand', Partner: 'sky', Investor: 'violet' }

const FIELDS = [
  { key: 'name', label: 'Full Name', icon: UserRound },
  { key: 'role', label: 'Role', type: 'select', options: OWNER_ROLES, icon: BadgeCheck },
  { key: 'share', label: 'Profit Share (%)', type: 'number', icon: Percent },
  { key: 'capital', label: 'Capital Invested (₹)', type: 'number', icon: IndianRupee },
  { key: 'drawings', label: 'Drawings / Withdrawn (₹)', type: 'number', icon: IndianRupee },
  { key: 'mobile', label: 'Mobile', type: 'tel', icon: Phone },
  { key: 'email', label: 'Email', type: 'email', icon: Mail },
  { key: 'joinDate', label: 'Joining Date', type: 'date', icon: CalendarPlus },
  { key: 'status', label: 'Status', type: 'select', options: STATUS, icon: Power },
]

const EXPORT_COLS = [
  { key: 'name', label: 'Name' }, { key: 'role', label: 'Role' }, { key: 'share', label: 'Share %' },
  { key: 'capital', label: 'Capital' }, { key: 'drawings', label: 'Drawings' },
  { key: 'mobile', label: 'Mobile' }, { key: 'email', label: 'Email' },
  { key: 'joinDate', label: 'Joined' }, { key: 'status', label: 'Status' },
]

export default function OwnerPartner() {
  const { toast, confirm, setExporter } = useCrmUI()
  // Server-backed: owners/partners saare CRM users ke liye shared.
  const { rows: list, add, update, remove } = useCrmCollection('owners', seed)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, row: null })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((o) => !q || `${o.name} ${o.role} ${o.mobile} ${o.email}`.toLowerCase().includes(q))
  }, [list, search])

  const stats = useMemo(() => {
    const capital = list.reduce((s, o) => s + Number(o.capital || 0), 0)
    const drawings = list.reduce((s, o) => s + Number(o.drawings || 0), 0)
    return { partners: list.length, capital, drawings, net: capital - drawings, share: list.reduce((s, o) => s + Number(o.share || 0), 0) }
  }, [list])

  const doExport = () => exportCSV('first-owner-owners-partners', filtered, EXPORT_COLS)
  useEffect(() => { setExporter(() => doExport()) }, [filtered, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (v) => {
    const patch = { ...v, share: Number(v.share) || 0, capital: Number(v.capital) || 0, drawings: Number(v.drawings) || 0 }
    try {
      if (modal.row) {
        await update(modal.row.id, patch)
        toast('Partner details update ho gayi', 'success')
      } else {
        await add(patch)
        toast(`${patch.name} add ho gaye`, 'success')
      }
      setModal({ open: false, row: null })
    } catch (e) { toast(e.message, 'error') }
  }

  const del = async (o) => {
    const ok = await confirm({ title: 'Remove this partner?', message: `${o.name} · ${o.role} · ${o.share}% share`, confirmLabel: 'Remove' })
    if (ok) {
      try { await remove(o.id); toast('Partner removed', 'success') }
      catch (e) { toast(e.message, 'error') }
    }
  }

  const columns = [
    { key: 'name', label: 'Name', render: (o) => <Avatar name={o.name} sub={`Joined ${o.joinDate}`} /> },
    { key: 'role', label: 'Role', align: 'center', render: (o) => <Pill tone={ROLE_TONE[o.role] || 'slate'}>{o.role}</Pill> },
    {
      key: 'share', label: 'Profit Share', align: 'center', render: (o) => (
        <div className="mx-auto w-24">
          <p className="text-[13px] font-extrabold text-slate-800 tnum">{o.share}%</p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
            <motion.div initial={{ width: 0 }} animate={{ width: `${o.share}%` }} transition={{ duration: 0.8 }}
              className="h-full rounded-full bg-gradient-to-r from-brand-500 to-accent-400" />
          </div>
        </div>
      ),
    },
    { key: 'capital', label: 'Capital', align: 'right', cell: 'tnum', render: (o) => <span className="text-[13px] font-extrabold text-emerald-600">₹{formatINR(o.capital)}</span> },
    { key: 'drawings', label: 'Drawings', align: 'right', cell: 'tnum', render: (o) => <span className="text-[13px] font-bold text-rose-600">₹{formatINR(o.drawings)}</span> },
    {
      key: 'net', label: 'Net Balance', align: 'right', cell: 'tnum',
      render: (o) => <span className="text-[13.5px] font-extrabold text-slate-800">₹{formatINR(Number(o.capital || 0) - Number(o.drawings || 0))}</span>,
    },
    {
      key: 'contact', label: 'Contact', render: (o) => (
        <div className="text-[11.5px] font-bold text-slate-500">
          <p className="flex items-center gap-1"><Phone size={11} /> {o.mobile}</p>
          <p className="mt-0.5 flex items-center gap-1 text-slate-400"><Mail size={11} /> {o.email}</p>
        </div>
      ),
    },
    { key: 'status', label: 'Status', align: 'center', render: (o) => <Pill tone={o.status === 'Active' ? 'emerald' : 'slate'}>{o.status}</Pill> },
    {
      key: 'act', label: 'Actions', align: 'center', render: (o) => (
        <div className="flex items-center justify-center gap-1">
          <button onClick={() => setModal({ open: true, row: o })} className="grid h-8 w-8 place-items-center rounded-lg text-brand-600 hover:bg-brand-500/12 transition-colors"><Pencil size={15} /></button>
          <button onClick={() => del(o)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={Handshake} title="Directors &" accent="Partners" subtitle="Company ke directors, partners aur investors — capital, drawings aur profit share"
        onRefresh={() => toast('Partners refreshed', 'info')} onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }} />

      <StatStrip cards={[
        { label: 'Total Capital', value: stats.capital, prefix: '₹', icon: PiggyBank, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'Invested in company' },
        { label: 'Total Drawings', value: stats.drawings, prefix: '₹', icon: TrendingDown, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: 'Withdrawn' },
        { label: 'Net Capital', value: stats.net, prefix: '₹', icon: IndianRupee, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'Capital − drawings' },
        { label: 'Partners', value: stats.partners, icon: Users, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: `${stats.share}% share allocated` },
      ]} />

      <Toolbar title="Owners & Partners" note="Profit share ka total 100% hona chahiye. Drawings = partner ne company se nikale hue paise."
        search={search} setSearch={setSearch} placeholder="Search name, role, mobile…"
        addLabel="Add Partner" onAdd={() => setModal({ open: true, row: null })} />

      {stats.share !== 100 && (
        <div className="glass flex items-center gap-2 rounded-2xl px-4 py-3 text-[12.5px] font-semibold text-amber-700">
          <Percent size={14} /> Dhyan do: total profit share <b>{stats.share}%</b> hai — 100% hona chahiye.
        </div>
      )}

      <DataTable columns={columns} rows={filtered} empty="Koi partner nahi mila" />

      <FormModal
        open={modal.open}
        title={modal.row ? `Edit — ${modal.row.name}` : 'Add Owner / Partner'}
        subtitle={modal.row ? 'Partner details update karo' : 'Naya owner, partner ya investor add karo'}
        fields={FIELDS}
        initial={modal.row || { role: 'Partner', status: 'Active', share: 0, capital: 0, drawings: 0 }}
        saveLabel={modal.row ? 'Save Changes' : 'Add Partner'}
        onSave={save}
        onClose={() => setModal({ open: false, row: null })}
      />
    </motion.div>
  )
}
