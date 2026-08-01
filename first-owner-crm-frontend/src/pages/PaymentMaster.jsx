import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  Send, Banknote, Wallet2, FileText, Clock, Eye, Pencil, Trash2, Check,
  Hash, CalendarPlus, CreditCard, Landmark, StickyNote, IndianRupee, UserRound, Tag, Users,
} from 'lucide-react'
import { PageHead, StatStrip, Toolbar, DataTable, Chips, Pill, Avatar } from '../components/account/ui'
import FormModal from '../components/ui/FormModal'
import { payments as seed, PAY_MODES, PAYMENT_CATEGORIES, PARTY_TYPES, banks, CASH_ACCOUNT } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { formatINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const MODE_TONE = { Cash: 'amber', UPI: 'violet', 'Bank Transfer': 'sky', Cheque: 'brand', Card: 'emerald' }
// Account dropdown ab Banking Master (server) se banta hai — pehle ye khaali
// static array se banta tha, isliye sirf "Cash in Hand" hi dikhta tha.
const accountOptions = (bankRows) => [CASH_ACCOUNT.bankName, ...bankRows.map((b) => b.bankName).filter(Boolean)]

const fieldsWith = (accounts) => [
  { key: 'voucherNo', label: 'Voucher No', icon: Hash, placeholder: 'Blank rakho to auto-generate' },
  { key: 'date', label: 'Payment Date', type: 'date', icon: CalendarPlus },
  { key: 'paidTo', label: 'Paid To', icon: UserRound },
  { key: 'partyType', label: 'Party Type', type: 'select', options: PARTY_TYPES, icon: Users },
  { key: 'category', label: 'Expense Category', type: 'select', options: PAYMENT_CATEGORIES, icon: Tag },
  { key: 'amount', label: 'Amount (₹)', type: 'number', icon: IndianRupee },
  { key: 'mode', label: 'Payment Mode', type: 'select', options: PAY_MODES, icon: CreditCard },
  { key: 'bank', label: 'Paid From', type: 'select', options: accounts, icon: Landmark },
  { key: 'approvedBy', label: 'Approved By', icon: UserRound },
  { key: 'status', label: 'Status', type: 'select', options: ['Approved', 'Pending'], icon: Check },
  { key: 'remarks', label: 'Remarks', type: 'textarea', icon: StickyNote },
]

const EXPORT_COLS = [
  { key: 'voucherNo', label: 'Voucher No' }, { key: 'date', label: 'Date' },
  { key: 'paidTo', label: 'Paid To' }, { key: 'partyType', label: 'Party Type' },
  { key: 'category', label: 'Category' }, { key: 'amount', label: 'Amount' },
  { key: 'mode', label: 'Mode' }, { key: 'bank', label: 'Paid From' },
  { key: 'approvedBy', label: 'Approved By' }, { key: 'status', label: 'Status' },
]

export default function PaymentMaster() {
  const { toast, confirm, setExporter } = useCrmUI()
  // Server-backed: payment vouchers shared across every CRM user.
  const { rows: list, add, update, remove } = useCrmCollection('payments', seed)
  // Banking Master ke asli accounts — "Paid From" dropdown inhi se bharta hai.
  const { rows: bankRows } = useCrmCollection('banking')
  const FIELDS = useMemo(() => fieldsWith(accountOptions(bankRows)), [bankRows])
  const [search, setSearch] = useState('')
  const [cat, setCat] = useState('all')
  const [modal, setModal] = useState({ open: false, row: null })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false
      if (q && !`${p.voucherNo} ${p.paidTo} ${p.category} ${p.approvedBy}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [list, search, cat])

  const stats = useMemo(() => {
    const approved = list.filter((p) => p.status === 'Approved')
    const pending = list.filter((p) => p.status === 'Pending')
    return {
      total: approved.reduce((s, p) => s + Number(p.amount || 0), 0),
      pending: pending.reduce((s, p) => s + Number(p.amount || 0), 0),
      pendingCount: pending.length,
      count: list.length,
      vendor: list.filter((p) => p.partyType === 'Vendor').reduce((s, p) => s + Number(p.amount || 0), 0),
    }
  }, [list])

  const usedCats = useMemo(() => [...new Set(list.map((p) => p.category))], [list])
  const chipOpts = [{ id: 'all', label: 'All' }, ...usedCats.map((c) => ({ id: c, label: c }))]
  const counts = useMemo(() => {
    const c = { all: list.length }
    usedCats.forEach((k) => { c[k] = list.filter((p) => p.category === k).length })
    return c
  }, [list, usedCats])

  const doExport = () => exportCSV('first-owner-payments', filtered, EXPORT_COLS)
  useEffect(() => { setExporter(() => doExport()) }, [filtered, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (v) => {
    const amount = Number(v.amount) || 0
    try {
      if (modal.row) {
        await update(modal.row.id, { ...v, amount })
        toast('Payment voucher update ho gaya', 'success')
      } else {
        const no = v.voucherNo || `PV-2607-${String(list.length + 1).padStart(3, '0')}`
        await add({ ...v, voucherNo: no, amount, status: v.status || 'Pending' })
        toast(`Voucher ${no} add ho gaya — ₹${formatINR(amount)} paid`, 'success')
      }
      setModal({ open: false, row: null })
    } catch (e) { toast(e.message, 'error') }
  }

  const approve = async (p) => {
    try {
      await update(p.id, { status: 'Approved' })
      toast(`${p.voucherNo} approve ho gaya ✅`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const del = async (p) => {
    const ok = await confirm({ title: 'Delete this voucher?', message: `${p.voucherNo} · ${p.paidTo} · ₹${formatINR(p.amount)}`, confirmLabel: 'Delete' })
    if (ok) {
      try { await remove(p.id); toast('Voucher deleted', 'success') }
      catch (e) { toast(e.message, 'error') }
    }
  }

  const columns = [
    { key: 'voucherNo', label: 'Voucher No', render: (p) => <span className="font-extrabold text-brand-600">{p.voucherNo}</span> },
    { key: 'date', label: 'Date', cell: 'tnum' },
    { key: 'paidTo', label: 'Paid To', render: (p) => <Avatar name={p.paidTo} sub={p.partyType} /> },
    { key: 'category', label: 'Category', render: (p) => <span className="text-[12px] font-bold text-slate-600">{p.category}</span> },
    { key: 'amount', label: 'Amount', align: 'right', cell: 'tnum', render: (p) => <span className="text-[13.5px] font-extrabold text-rose-600">₹{formatINR(p.amount)}</span> },
    { key: 'mode', label: 'Mode', align: 'center', render: (p) => <Pill tone={MODE_TONE[p.mode] || 'slate'}>{p.mode}</Pill> },
    { key: 'bank', label: 'Paid From', render: (p) => <span className="text-[12px] font-bold text-slate-500">{p.bank}</span> },
    { key: 'status', label: 'Status', align: 'center', render: (p) => <Pill tone={p.status === 'Approved' ? 'emerald' : 'amber'}>{p.status}</Pill> },
    {
      key: 'act', label: 'Actions', align: 'center', render: (p) => (
        <div className="flex items-center justify-center gap-1">
          {p.status === 'Pending' && (
            <button onClick={() => approve(p)} title="Approve" className="grid h-8 w-8 place-items-center rounded-lg text-emerald-600 hover:bg-emerald-500/12 transition-colors"><Check size={15} /></button>
          )}
          <button onClick={() => toast(`${p.voucherNo} · ${p.paidTo} · ₹${formatINR(p.amount)} · ${p.remarks || '—'}`, 'info')} className="grid h-8 w-8 place-items-center rounded-lg text-sky-600 hover:bg-sky-500/12 transition-colors"><Eye size={15} /></button>
          <button onClick={() => setModal({ open: true, row: p })} className="grid h-8 w-8 place-items-center rounded-lg text-brand-600 hover:bg-brand-500/12 transition-colors"><Pencil size={15} /></button>
          <button onClick={() => del(p)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={Send} title="Payment" accent="Master" subtitle="Vendor, staff aur office ke saare payments — voucher entry, approval aur mode tracking"
        onRefresh={() => toast('Payments refreshed', 'info')} onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }} />

      <StatStrip cards={[
        { label: 'Total Paid', value: stats.total, prefix: '₹', icon: Banknote, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: 'Approved vouchers' },
        { label: 'Vendor Payments', value: stats.vendor, prefix: '₹', icon: Wallet2, grad: 'from-sky-500 to-blue-500', glow: 'rgba(141,151,84,0.3)', sub: 'Hosting · SaaS · Editors' },
        { label: 'Pending Approval', value: stats.pending, prefix: '₹', icon: Clock, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', tint: 'text-amber-600', sub: `${stats.pendingCount} voucher(s)` },
        { label: 'Total Vouchers', value: stats.count, icon: FileText, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: 'Entries' },
      ]} />

      <Toolbar title="Payment Vouchers" note="Har payment-out ki entry — kis vendor/staff ko, kis category me, kis bank se gaya. Pending voucher ko ✓ se approve karo."
        search={search} setSearch={setSearch} placeholder="Search voucher, party, category…"
        addLabel="Add Payment" onAdd={() => setModal({ open: true, row: null })} />

      <Chips options={chipOpts} value={cat} onChange={setCat} counts={counts} />

      <div className="flex items-center gap-2 px-1 text-[12px] font-semibold text-slate-500">
        <span className="rounded-full bg-brand-500/12 px-2.5 py-0.5 text-brand-700">{filtered.length}</span>
        showing of {list.length} vouchers
        <span className="ml-auto text-[13px] font-extrabold text-rose-600 tnum">
          Filtered total: ₹{formatINR(filtered.reduce((s, p) => s + Number(p.amount || 0), 0))}
        </span>
      </div>

      <DataTable columns={columns} rows={filtered} empty="Koi payment voucher nahi mila" />

      <FormModal
        open={modal.open}
        title={modal.row ? `Edit Voucher — ${modal.row.voucherNo}` : 'Add New Payment'}
        subtitle={modal.row ? 'Voucher details update karo' : 'Vendor / staff ko kiya gaya payment record karo'}
        fields={FIELDS}
        initial={modal.row || { date: '2026-07-16', mode: 'Bank Transfer', bank: 'HDFC Bank', partyType: 'Vendor', status: 'Pending', approvedBy: 'Anand Jethwa' }}
        saveLabel={modal.row ? 'Save Changes' : 'Add Payment'}
        onSave={save}
        onClose={() => setModal({ open: false, row: null })}
      />
    </motion.div>
  )
}
