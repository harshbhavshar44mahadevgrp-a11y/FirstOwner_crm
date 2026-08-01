import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  PiggyBank, Wallet2, Landmark, ArrowLeftRight, ArrowDownLeft, ArrowUpRight,
  TrendingUp, CalendarPlus, IndianRupee, StickyNote,
} from 'lucide-react'
import { PageHead, StatStrip, Toolbar, DataTable, Chips, Pill } from '../components/account/ui'
import FormModal from '../components/ui/FormModal'
import { CASH_ACCOUNT } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { buildLedger, cashInHand } from '../lib/accountLedger'
import { formatINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const MODE_TONE = { Cash: 'amber', UPI: 'violet', 'Bank Transfer': 'sky', Cheque: 'brand', Card: 'emerald', Transfer: 'slate' }

const transferFields = (accounts) => [
  { key: 'date', label: 'Transfer Date', type: 'date', icon: CalendarPlus },
  { key: 'from', label: 'From Account', type: 'select', options: accounts, icon: Landmark },
  { key: 'to', label: 'To Account', type: 'select', options: accounts, icon: Landmark },
  { key: 'amount', label: 'Amount (₹)', type: 'number', icon: IndianRupee },
  { key: 'remarks', label: 'Remarks', type: 'textarea', icon: StickyNote },
]

const EXPORT_COLS = [
  { key: 'date', label: 'Date' }, { key: 'particulars', label: 'Particulars' },
  { key: 'account', label: 'Account' }, { key: 'mode', label: 'Mode' },
  { key: 'type', label: 'In/Out' }, { key: 'amount', label: 'Amount' },
]

export default function CashBank() {
  const { toast, setExporter } = useCrmUI()
  // Ledger stored nahi hai — Receive (in) + Payment (out) ki asli entries se banta hai.
  const { rows: bankRows } = useCrmCollection('banking', [])
  const { rows: receiptRows } = useCrmCollection('receipts', [])
  const { rows: paymentRows } = useCrmCollection('payments', [])
  // Transfer entries sirf is session ke liye — inka apna server collection nahi hai
  const [transfers, setTransfers] = useState([])
  const [search, setSearch] = useState('')
  const [account, setAccount] = useState('all')
  const [transferOpen, setTransferOpen] = useState(false)

  const activeBanks = useMemo(() => bankRows.filter((b) => b.status === 'Active'), [bankRows])
  const ACCOUNTS = useMemo(() => [CASH_ACCOUNT.bankName, ...activeBanks.map((b) => b.bankName)], [activeBanks])

  const rows = useMemo(
    () => [...transfers, ...buildLedger(receiptRows, paymentRows)],
    [transfers, receiptRows, paymentRows]
  )

  const bankTotal = useMemo(() => activeBanks.reduce((s, b) => s + Number(b.currentBalance || 0), 0), [activeBanks])
  const cashTotal = useMemo(() => cashInHand(receiptRows, paymentRows), [receiptRows, paymentRows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (account !== 'all' && r.account !== account) return false
      if (q && !`${r.particulars} ${r.account} ${r.mode}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [rows, search, account])

  /* Running balance: work forward from an opening that lands on the account's current balance */
  const withBalance = useMemo(() => {
    const selected = account === 'all'
      ? cashTotal + bankTotal
      : account === CASH_ACCOUNT.bankName
        ? cashTotal
        : Number(activeBanks.find((b) => b.bankName === account)?.currentBalance || 0)

    const asc = [...filtered].sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1))
    const net = asc.reduce((s, r) => s + (r.type === 'in' ? r.amount : -r.amount), 0)
    let run = selected - net
    const mapped = asc.map((r) => {
      run += r.type === 'in' ? r.amount : -r.amount
      return { ...r, balance: run }
    })
    return mapped.reverse() // newest first for display
  }, [filtered, account, cashTotal, bankTotal, activeBanks])

  const stats = useMemo(() => {
    const inn = filtered.filter((r) => r.type === 'in').reduce((s, r) => s + r.amount, 0)
    const out = filtered.filter((r) => r.type === 'out').reduce((s, r) => s + r.amount, 0)
    return { inn, out, net: inn - out }
  }, [filtered])

  const chipOpts = [{ id: 'all', label: 'All Accounts' }, ...ACCOUNTS.map((a) => ({ id: a, label: a }))]
  const counts = useMemo(() => {
    const c = { all: rows.length }
    ACCOUNTS.forEach((a) => { c[a] = rows.filter((r) => r.account === a).length })
    return c
  }, [rows, ACCOUNTS])

  const doExport = () => exportCSV('first-owner-cash-bank-ledger', filtered, EXPORT_COLS)
  useEffect(() => { setExporter(() => doExport()) }, [filtered, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const doTransfer = (v) => {
    const amount = Number(v.amount) || 0
    if (!v.from || !v.to) { toast('From aur To account choose karo', 'warn'); return }
    if (v.from === v.to) { toast('From aur To account alag hone chahiye', 'warn'); return }
    if (amount <= 0) { toast('Valid amount daalo', 'warn'); return }
    // Ledger ki asli id 1..n receipts/payments se aati hai — transfer rows ko
    // alag range di hai taaki dono kabhi clash na karein.
    const base = 1000000 + transfers.length
    const date = v.date || '2026-07-16'
    setTransfers((rs) => [
      { id: base + 1, date, particulars: `Transfer to ${v.to}${v.remarks ? ` — ${v.remarks}` : ''}`, account: v.from, mode: 'Transfer', type: 'out', amount },
      { id: base + 2, date, particulars: `Transfer from ${v.from}${v.remarks ? ` — ${v.remarks}` : ''}`, account: v.to, mode: 'Transfer', type: 'in', amount },
      ...rs,
    ])
    setTransferOpen(false)
    toast(`₹${formatINR(amount)} — ${v.from} se ${v.to} me transfer ho gaya ✅`, 'success')
  }

  const columns = [
    { key: 'date', label: 'Date', cell: 'tnum' },
    { key: 'particulars', label: 'Particulars', render: (r) => <span className="font-bold text-slate-700">{r.particulars}</span> },
    { key: 'account', label: 'Account', render: (r) => <span className="text-[12px] font-bold text-slate-500">{r.account}</span> },
    { key: 'mode', label: 'Mode', align: 'center', render: (r) => <Pill tone={MODE_TONE[r.mode] || 'slate'}>{r.mode}</Pill> },
    { key: 'in', label: 'In (Credit)', align: 'right', cell: 'tnum', render: (r) => (r.type === 'in' ? <span className="font-extrabold text-emerald-600">+₹{formatINR(r.amount)}</span> : <span className="text-slate-300">—</span>) },
    { key: 'out', label: 'Out (Debit)', align: 'right', cell: 'tnum', render: (r) => (r.type === 'out' ? <span className="font-extrabold text-rose-600">−₹{formatINR(r.amount)}</span> : <span className="text-slate-300">—</span>) },
    { key: 'balance', label: 'Balance', align: 'right', cell: 'tnum', render: (r) => <span className="text-[13px] font-extrabold text-slate-800">₹{formatINR(r.balance)}</span> },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={PiggyBank} title="Cash & Bank" accent="Balance" subtitle="Cash aur bank ka live ledger — har entry ke saath running balance"
        onRefresh={() => toast('Ledger refreshed', 'info')} onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }}>
        <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={() => setTransferOpen(true)}
          className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
          style={{ boxShadow: '0 10px 26px rgba(179,154,99,0.4)' }}>
          <ArrowLeftRight size={16} /> Transfer
        </motion.button>
      </PageHead>

      <StatStrip cards={[
        { label: 'Cash in Hand', value: cashTotal, prefix: '₹', icon: Wallet2, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', tint: 'text-amber-600', sub: 'Office cash' },
        { label: 'Bank Balance', value: bankTotal, prefix: '₹', decimals: 2, icon: Landmark, grad: 'from-sky-500 to-blue-500', glow: 'rgba(141,151,84,0.3)', sub: 'Active bank accounts' },
        { label: 'Total Balance', value: cashTotal + bankTotal, prefix: '₹', decimals: 2, icon: PiggyBank, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'Cash + bank' },
        { label: 'Net Movement', value: stats.net, prefix: '₹', icon: TrendingUp, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', tint: stats.net >= 0 ? 'text-emerald-600' : 'text-rose-600', sub: 'In − out (filtered)' },
      ]} />

      <Toolbar title="Cash / Bank Ledger" note="Receive aur Payment Master ki entries yahan reflect hoti hain. Transfer se cash ↔ bank paisa move karo."
        search={search} setSearch={setSearch} placeholder="Search particulars, account…" />

      <Chips options={chipOpts} value={account} onChange={setAccount} counts={counts} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-3">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/12 text-emerald-600"><ArrowDownLeft size={15} /></div>
          <div><p className="text-[10.5px] font-bold uppercase text-slate-400">Total In</p><p className="text-[14px] font-extrabold text-emerald-600 tnum">₹{formatINR(stats.inn)}</p></div>
        </div>
        <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-3">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-500/12 text-rose-600"><ArrowUpRight size={15} /></div>
          <div><p className="text-[10.5px] font-bold uppercase text-slate-400">Total Out</p><p className="text-[14px] font-extrabold text-rose-600 tnum">₹{formatINR(stats.out)}</p></div>
        </div>
        <div className="glass col-span-2 flex items-center gap-2.5 rounded-2xl px-4 py-3 sm:col-span-1">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/12 text-brand-600"><TrendingUp size={15} /></div>
          <div><p className="text-[10.5px] font-bold uppercase text-slate-400">Entries</p><p className="text-[14px] font-extrabold text-slate-800 tnum">{filtered.length}</p></div>
        </div>
      </div>

      <DataTable columns={columns} rows={withBalance} empty="Koi ledger entry nahi mili" />

      <FormModal
        open={transferOpen}
        title="Transfer Money"
        subtitle="Cash se bank ya bank se bank paisa move karo — dono taraf entry ban jayegi"
        fields={transferFields(ACCOUNTS)}
        initial={{ date: '2026-07-16', from: CASH_ACCOUNT.bankName, to: 'HDFC Bank' }}
        saveLabel="Transfer Now"
        onSave={doTransfer}
        onClose={() => setTransferOpen(false)}
      />
    </motion.div>
  )
}
