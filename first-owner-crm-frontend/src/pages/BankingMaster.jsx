import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  Landmark, Building2, Wallet2, CheckCircle2, Star, Pencil, Trash2, Power,
  Hash, IndianRupee, UserRound, MapPin, CreditCard,
} from 'lucide-react'
import { PageHead, StatStrip, Toolbar, DataTable, Pill } from '../components/account/ui'
import FormModal from '../components/ui/FormModal'
import { banks as seed, BANK_TYPES, STATUS } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { cashInHand } from '../lib/accountLedger'
import { formatINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const TYPE_TONE = { Current: 'brand', Savings: 'emerald', 'OD / CC': 'amber' }

const FIELDS = [
  { key: 'bankName', label: 'Bank Name', icon: Landmark },
  { key: 'branch', label: 'Branch', icon: MapPin },
  { key: 'accountNo', label: 'Account No', icon: Hash },
  { key: 'ifsc', label: 'IFSC Code', icon: Hash },
  { key: 'type', label: 'Account Type', type: 'select', options: BANK_TYPES, icon: CreditCard },
  { key: 'holder', label: 'Account Holder', icon: UserRound },
  { key: 'openingBalance', label: 'Opening Balance (₹)', type: 'number', icon: IndianRupee },
  { key: 'currentBalance', label: 'Current Balance (₹)', type: 'number', icon: IndianRupee },
  { key: 'status', label: 'Status', type: 'select', options: STATUS, icon: Power },
]

const EXPORT_COLS = [
  { key: 'bankName', label: 'Bank' }, { key: 'branch', label: 'Branch' },
  { key: 'accountNo', label: 'Account No' }, { key: 'ifsc', label: 'IFSC' },
  { key: 'type', label: 'Type' }, { key: 'holder', label: 'Holder' },
  { key: 'openingBalance', label: 'Opening' }, { key: 'currentBalance', label: 'Current Balance' },
  { key: 'status', label: 'Status' },
]

export default function BankingMaster() {
  const { toast, confirm, setExporter } = useCrmUI()
  // Server-backed: bank accounts saare CRM users ke liye ek hi jagah se aate hain.
  const { rows: list, add, update, remove } = useCrmCollection('banking', seed)
  // Cash in hand asli receipts/payments se — pehle constant me hardcoded tha.
  const { rows: receiptRows } = useCrmCollection('receipts', [])
  const { rows: paymentRows } = useCrmCollection('payments', [])
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, row: null })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((b) => !q || `${b.bankName} ${b.branch} ${b.accountNo} ${b.ifsc} ${b.holder}`.toLowerCase().includes(q))
  }, [list, search])

  const stats = useMemo(() => {
    const active = list.filter((b) => b.status === 'Active')
    return {
      banks: list.length,
      balance: active.reduce((s, b) => s + Number(b.currentBalance || 0), 0),
      active: active.length,
      cash: cashInHand(receiptRows, paymentRows),
    }
  }, [list, receiptRows, paymentRows])

  const doExport = () => exportCSV('first-owner-banks', filtered, EXPORT_COLS)
  useEffect(() => { setExporter(() => doExport()) }, [filtered, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (v) => {
    const patch = { ...v, openingBalance: Number(v.openingBalance) || 0, currentBalance: Number(v.currentBalance) || 0 }
    try {
      if (modal.row) {
        await update(modal.row.id, patch)
        toast('Bank account update ho gaya', 'success')
      } else {
        await add({ primary: false, ...patch })
        toast(`${patch.bankName} add ho gaya`, 'success')
      }
      setModal({ open: false, row: null })
    } catch (e) { toast(e.message, 'error') }
  }

  // Primary flag server par bhi ek hi account par rehna chahiye — purana hata ke naya set
  const setPrimary = async (b) => {
    try {
      const touched = list.filter((x) => x.primary || String(x.id) === String(b.id))
      for (const x of touched) await update(x.id, { primary: String(x.id) === String(b.id) })
      toast(`${b.bankName} ab primary account hai ⭐`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const toggle = async (b) => {
    const status = b.status === 'Active' ? 'Inactive' : 'Active'
    try {
      await update(b.id, { status })
      toast(`${b.bankName} → ${status}`, status === 'Active' ? 'success' : 'warn')
    } catch (e) { toast(e.message, 'error') }
  }

  const del = async (b) => {
    const ok = await confirm({ title: 'Delete this bank account?', message: `${b.bankName} · ${b.accountNo}`, confirmLabel: 'Delete' })
    if (ok) {
      try { await remove(b.id); toast('Bank account deleted', 'success') }
      catch (e) { toast(e.message, 'error') }
    }
  }

  const mask = (no) => (no ? `•••• ${String(no).slice(-4)}` : '—')

  const columns = [
    {
      key: 'bankName', label: 'Bank', render: (b) => (
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-sm"><Landmark size={16} /></div>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-[13px] font-bold text-slate-800">
              {b.bankName} {b.primary && <Star size={12} className="fill-amber-400 text-amber-400" />}
            </p>
            <span className="text-[10.5px] font-semibold text-slate-400">{b.branch}</span>
          </div>
        </div>
      ),
    },
    { key: 'accountNo', label: 'Account No', cell: 'tnum', render: (b) => <span className="font-mono text-[12.5px] font-bold text-slate-600">{mask(b.accountNo)}</span> },
    { key: 'ifsc', label: 'IFSC', render: (b) => <span className="font-mono text-[12px] font-bold text-slate-500">{b.ifsc}</span> },
    { key: 'type', label: 'Type', align: 'center', render: (b) => <Pill tone={TYPE_TONE[b.type] || 'slate'}>{b.type}</Pill> },
    { key: 'holder', label: 'Holder', render: (b) => <span className="text-[12px] font-bold text-slate-500">{b.holder}</span> },
    { key: 'openingBalance', label: 'Opening', align: 'right', cell: 'tnum', render: (b) => <span className="text-slate-500">₹{formatINR(b.openingBalance)}</span> },
    {
      key: 'currentBalance', label: 'Current Balance', align: 'right', cell: 'tnum',
      render: (b) => <span className={`text-[13.5px] font-extrabold ${b.currentBalance < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>₹{formatINR(b.currentBalance, 2)}</span>,
    },
    { key: 'status', label: 'Status', align: 'center', render: (b) => <Pill tone={b.status === 'Active' ? 'emerald' : 'slate'}>{b.status}</Pill> },
    {
      key: 'act', label: 'Actions', align: 'center', render: (b) => (
        <div className="flex items-center justify-center gap-1">
          {!b.primary && <button onClick={() => setPrimary(b)} title="Set primary" className="grid h-8 w-8 place-items-center rounded-lg text-amber-500 hover:bg-amber-500/12 transition-colors"><Star size={15} /></button>}
          <button onClick={() => toggle(b)} title="Activate / deactivate" className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-500/12 transition-colors"><Power size={15} /></button>
          <button onClick={() => setModal({ open: true, row: b })} className="grid h-8 w-8 place-items-center rounded-lg text-brand-600 hover:bg-brand-500/12 transition-colors"><Pencil size={15} /></button>
          <button onClick={() => del(b)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={Landmark} title="Company" accent="Bank Accounts" subtitle="Company ke saare bank accounts — balance, IFSC, primary account aur status"
        onRefresh={() => toast('Bank accounts refreshed', 'info')} onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }} />

      <StatStrip cards={[
        { label: 'Total Bank Balance', value: stats.balance, prefix: '₹', decimals: 2, icon: Landmark, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'Active accounts only' },
        { label: 'Cash in Hand', value: stats.cash, prefix: '₹', icon: Wallet2, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', sub: 'Office cash' },
        { label: 'Bank Accounts', value: stats.banks, icon: Building2, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'Total registered' },
        { label: 'Active Accounts', value: stats.active, icon: CheckCircle2, grad: 'from-sky-500 to-blue-500', glow: 'rgba(141,151,84,0.3)', sub: 'Usable for payments' },
      ]} />

      <Toolbar title="Bank Accounts" note="Receive aur Payment Master me yahi accounts dropdown me aate hain. ⭐ se primary account set karo."
        search={search} setSearch={setSearch} placeholder="Search bank, IFSC, holder…"
        addLabel="Add Bank" onAdd={() => setModal({ open: true, row: null })} />

      <DataTable columns={columns} rows={filtered} empty="Koi bank account nahi mila" />

      <FormModal
        open={modal.open}
        title={modal.row ? `Edit — ${modal.row.bankName}` : 'Add Bank Account'}
        subtitle={modal.row ? 'Bank account details update karo' : 'Naya bank account register karo'}
        fields={FIELDS}
        initial={modal.row || { type: 'Current', status: 'Active', holder: 'First Owner Pvt Ltd' }}
        saveLabel={modal.row ? 'Save Changes' : 'Add Bank'}
        onSave={save}
        onClose={() => setModal({ open: false, row: null })}
      />
    </motion.div>
  )
}
