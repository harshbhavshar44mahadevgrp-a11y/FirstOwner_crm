import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  Inbox, HandCoins, Banknote, Receipt, Wallet2, Eye, Pencil, Trash2,
  User, Hash, MapPin, CalendarPlus, CreditCard, Landmark, StickyNote, IndianRupee, UserRound,
} from 'lucide-react'
import { PageHead, StatStrip, Toolbar, DataTable, Chips, Pill, Avatar } from '../components/account/ui'
import FormModal from '../components/ui/FormModal'
import { receipts as seed, PAY_MODES, banks, CASH_ACCOUNT } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { SERVICE_OPTIONS } from '../data/services'
import { formatINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const MODE_TONE = { Cash: 'amber', UPI: 'violet', 'Bank Transfer': 'sky', Cheque: 'brand', Card: 'emerald' }
// Account dropdown ab Banking Master (server) se banta hai — pehle ye khaali
// static array se banta tha, isliye sirf "Cash in Hand" hi dikhta tha.
const accountOptions = (bankRows) => [CASH_ACCOUNT.bankName, ...bankRows.map((b) => b.bankName).filter(Boolean)]

const fieldsWith = (accounts) => [
  { key: 'receiptNo', label: 'Receipt No', icon: Hash, placeholder: 'Blank rakho to auto-generate' },
  { key: 'date', label: 'Receipt Date', type: 'date', icon: CalendarPlus },
  { key: 'customer', label: 'Customer Name', icon: User },
  { key: 'regNo', label: 'Order Reg. No', icon: Hash },
  { key: 'service', label: 'Service / Package', type: 'select', options: SERVICE_OPTIONS, icon: MapPin },
  { key: 'amount', label: 'Amount (₹)', type: 'number', icon: IndianRupee },
  { key: 'mode', label: 'Payment Mode', type: 'select', options: PAY_MODES, icon: CreditCard },
  { key: 'bank', label: 'Deposit To', type: 'select', options: accounts, icon: Landmark },
  { key: 'receivedBy', label: 'Received By', icon: UserRound },
  { key: 'remarks', label: 'Remarks', type: 'textarea', icon: StickyNote },
]

const EXPORT_COLS = [
  { key: 'receiptNo', label: 'Receipt No' }, { key: 'date', label: 'Date' },
  { key: 'customer', label: 'Customer' }, { key: 'regNo', label: 'Reg No' },
  { key: 'service', label: 'Service / Package' }, { key: 'amount', label: 'Amount' },
  { key: 'mode', label: 'Mode' }, { key: 'bank', label: 'Deposited To' },
  { key: 'receivedBy', label: 'Received By' }, { key: 'remarks', label: 'Remarks' },
]

export default function ReceiveMaster() {
  const { toast, confirm, setExporter } = useCrmUI()
  // Server-backed: receipts shared across every CRM user.
  const { rows: list, add, update, remove } = useCrmCollection('receipts', seed)
  // Banking Master ke asli accounts — "Deposit To" dropdown inhi se bharta hai.
  const { rows: bankRows } = useCrmCollection('banking')
  const FIELDS = useMemo(() => fieldsWith(accountOptions(bankRows)), [bankRows])
  const [search, setSearch] = useState('')
  const [mode, setMode] = useState('all')
  const [modal, setModal] = useState({ open: false, row: null })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((r) => {
      if (mode !== 'all' && r.mode !== mode) return false
      if (q && !`${r.receiptNo} ${r.customer} ${r.regNo} ${r.service} ${r.receivedBy}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [list, search, mode])

  const stats = useMemo(() => {
    const total = list.reduce((s, r) => s + Number(r.amount || 0), 0)
    const cash = list.filter((r) => r.mode === 'Cash').reduce((s, r) => s + Number(r.amount || 0), 0)
    return { total, cash, bank: total - cash, count: list.length }
  }, [list])

  const chipOpts = [{ id: 'all', label: 'All' }, ...PAY_MODES.map((m) => ({ id: m, label: m }))]
  const counts = useMemo(() => {
    const c = { all: list.length }
    PAY_MODES.forEach((m) => { c[m] = list.filter((r) => r.mode === m).length })
    return c
  }, [list])

  const doExport = () => exportCSV('first-owner-receipts', filtered, EXPORT_COLS)
  useEffect(() => { setExporter(() => doExport()) }, [filtered, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (v) => {
    const amount = Number(v.amount) || 0
    try {
      if (modal.row) {
        await update(modal.row.id, { ...v, amount })
        toast('Receipt update ho gayi', 'success')
      } else {
        // Receipt no. aaj ki date se — pehle month hardcoded tha (RCP-2607-…),
        // jisse har mahine ki receipt July 2026 ki lagti thi.
        const d = new Date()
        const ym = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`
        const no = v.receiptNo || `RCP-${ym}-${String(list.length + 1).padStart(3, '0')}`
        await add({ ...v, receiptNo: no, amount })
        toast(`Receipt ${no} add ho gayi — ₹${formatINR(amount)} received`, 'success')
      }
      setModal({ open: false, row: null })
    } catch (e) { toast(e.message, 'error') }
  }

  const del = async (r) => {
    const ok = await confirm({ title: 'Delete this receipt?', message: `${r.receiptNo} · ${r.customer} · ₹${formatINR(r.amount)}`, confirmLabel: 'Delete' })
    if (ok) {
      try { await remove(r.id); toast('Receipt deleted', 'success') }
      catch (e) { toast(e.message, 'error') }
    }
  }

  const columns = [
    { key: 'receiptNo', label: 'Receipt No', render: (r) => <span className="font-extrabold text-brand-600">{r.receiptNo}</span> },
    { key: 'date', label: 'Date', cell: 'tnum' },
    { key: 'customer', label: 'Customer', render: (r) => <Avatar name={r.customer} sub={r.regNo} /> },
    { key: 'service', label: 'Service / Requirement', render: (r) => <span className="text-slate-600">{r.service}</span> },
    { key: 'amount', label: 'Amount', align: 'right', cell: 'tnum', render: (r) => <span className="text-[13.5px] font-extrabold text-emerald-600">₹{formatINR(r.amount)}</span> },
    { key: 'mode', label: 'Mode', align: 'center', render: (r) => <Pill tone={MODE_TONE[r.mode] || 'slate'}>{r.mode}</Pill> },
    { key: 'bank', label: 'Deposited To', render: (r) => <span className="text-[12px] font-bold text-slate-500">{r.bank}</span> },
    { key: 'receivedBy', label: 'Received By', render: (r) => <span className="text-[12px] font-bold text-slate-500">{r.receivedBy}</span> },
    {
      key: 'act', label: 'Actions', align: 'center', render: (r) => (
        <div className="flex items-center justify-center gap-1">
          <button onClick={() => toast(`${r.receiptNo} · ${r.customer} · ₹${formatINR(r.amount)} · ${r.mode}`, 'info')} className="grid h-8 w-8 place-items-center rounded-lg text-sky-600 hover:bg-sky-500/12 transition-colors"><Eye size={15} /></button>
          <button onClick={() => setModal({ open: true, row: r })} className="grid h-8 w-8 place-items-center rounded-lg text-brand-600 hover:bg-brand-500/12 transition-colors"><Pencil size={15} /></button>
          <button onClick={() => del(r)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={Inbox} title="Client Invoices" accent="(Receive)" subtitle="Client se aane wale saare payments — receipt entry, mode aur bank tracking"
        onRefresh={() => toast('Receipts refreshed', 'info')} onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }} />

      <StatStrip cards={[
        { label: 'Total Received', value: stats.total, prefix: '₹', icon: HandCoins, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'All receipts' },
        { label: 'Bank / Digital', value: stats.bank, prefix: '₹', icon: Landmark, grad: 'from-sky-500 to-blue-500', glow: 'rgba(141,151,84,0.3)', sub: 'UPI · Transfer · Card · Cheque' },
        { label: 'Cash Received', value: stats.cash, prefix: '₹', icon: Wallet2, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', sub: 'Cash in hand' },
        { label: 'Total Receipts', value: stats.count, icon: Receipt, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: 'Entries' },
      ]} />

      <Toolbar title="Receipt Entries" note="Har customer payment ki entry yahan hoti hai — receipt no, mode aur kis bank me gaya wo track hota hai."
        search={search} setSearch={setSearch} placeholder="Search receipt, customer, reg no…"
        addLabel="Add Receipt" onAdd={() => setModal({ open: true, row: null })} />

      <Chips options={chipOpts} value={mode} onChange={setMode} counts={counts} />

      <div className="flex items-center gap-2 px-1 text-[12px] font-semibold text-slate-500">
        <span className="rounded-full bg-brand-500/12 px-2.5 py-0.5 text-brand-700">{filtered.length}</span>
        showing of {list.length} receipts
        <span className="ml-auto text-[13px] font-extrabold text-emerald-600 tnum">
          Filtered total: ₹{formatINR(filtered.reduce((s, r) => s + Number(r.amount || 0), 0))}
        </span>
      </div>

      <DataTable columns={columns} rows={filtered} empty="Koi receipt nahi mili" />

      <FormModal
        open={modal.open}
        title={modal.row ? `Edit Receipt — ${modal.row.receiptNo}` : 'Add New Receipt'}
        subtitle={modal.row ? 'Receipt details update karo' : 'Customer se receive hua payment record karo'}
        fields={FIELDS}
        initial={modal.row || { date: '2026-07-16', mode: 'UPI', bank: 'HDFC Bank', receivedBy: 'Anand Jethwa' }}
        saveLabel={modal.row ? 'Save Changes' : 'Add Receipt'}
        onSave={save}
        onClose={() => setModal({ open: false, row: null })}
      />
    </motion.div>
  )
}
