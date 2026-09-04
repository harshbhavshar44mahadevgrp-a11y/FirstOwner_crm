import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  Inbox, HandCoins, Banknote, Receipt, Wallet2, Eye, Pencil, Trash2, PlusCircle,
  User, Hash, MapPin, CalendarPlus, CreditCard, Landmark, StickyNote, IndianRupee, UserRound, AlertCircle, CheckCircle2, Clock, Send
} from 'lucide-react'
import { PageHead, StatStrip, Toolbar, DataTable, Chips, Pill, Avatar } from '../components/account/ui'
import FormModal from '../components/ui/FormModal'
import DetailModal from '../components/staff/DetailModal'
import PaymentRequestModal from '../components/account/PaymentRequestModal'
import { receipts as seed, PAY_MODES, accountOptions, CASH_ACCOUNT } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { SERVICE_OPTIONS } from '../data/services'
import { formatINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const MODE_TONE = { Cash: 'amber', UPI: 'violet', 'Bank Transfer': 'sky', Cheque: 'brand', Card: 'emerald' }

const fieldsWith = (accounts) => [
  { key: 'receiptNo', label: 'Receipt No', icon: Hash, placeholder: 'Blank rakho to auto-generate' },
  { key: 'date', label: 'Receipt Date', type: 'date', icon: CalendarPlus },
  { key: 'customer', label: 'Customer Name', icon: User },
  { key: 'regNo', label: 'Order Reg. No', icon: Hash },
  { key: 'service', label: 'Service / Package', type: 'select', options: SERVICE_OPTIONS, icon: MapPin },
  { key: 'totalAmount', label: 'Total Deal / Invoice Value (₹)', type: 'number', icon: IndianRupee, placeholder: 'Total deal amount e.g. 50000' },
  { key: 'amount', label: 'Advance Received Now (₹)', type: 'number', icon: IndianRupee, placeholder: 'Advance / payment received now e.g. 20000' },
  { key: 'balance', label: 'Balance Pending (₹)', type: 'number', icon: IndianRupee, placeholder: 'Remaining balance (auto-computed if blank)' },
  { key: 'nextDate', label: 'Agla Payment Kab (Waada)', type: 'date', icon: CalendarPlus },
  { key: 'mode', label: 'Payment Mode', type: 'select', options: PAY_MODES, icon: CreditCard },
  { key: 'bank', label: 'Deposit To', type: 'select', options: accounts, icon: Landmark },
  { key: 'receivedBy', label: 'Received By', icon: UserRound },
  { key: 'remarks', label: 'Remarks / Notes', type: 'textarea', icon: StickyNote },
]

const EXPORT_COLS = [
  { key: 'receiptNo', label: 'Receipt No' }, { key: 'date', label: 'Date' },
  { key: 'customer', label: 'Customer' }, { key: 'regNo', label: 'Reg No' },
  { key: 'service', label: 'Service / Package' },
  { key: 'totalAmount', label: 'Total Invoice Value' },
  { key: 'amount', label: 'Advance Received' },
  { key: 'balance', label: 'Balance Pending' },
  { key: 'nextDate', label: 'Agla Payment (Waada)' },
  { key: 'status', label: 'Payment Status' },
  { key: 'mode', label: 'Mode' }, { key: 'bank', label: 'Deposited To' },
  { key: 'receivedBy', label: 'Received By' }, { key: 'remarks', label: 'Remarks' },
]

export default function ReceiveMaster() {
  const { toast, confirm, setExporter } = useCrmUI()
  const { rows: list, add, update, remove } = useCrmCollection('receipts', seed)
  const { rows: bankRows } = useCrmCollection('banking')
  const FIELDS = useMemo(() => fieldsWith(accountOptions(bankRows)), [bankRows])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modal, setModal] = useState({ open: false, row: null })
  const [viewRow, setViewRow] = useState(null)
  const [askRow, setAskRow] = useState(null)   // payment request bhejne wala client

  const enrichedList = useMemo(() => {
    return list.map((r) => {
      const rec = Number(r.amount || 0)
      const tot = Number(r.totalAmount || r.amount || 0)
      const bal = r.balance !== undefined && r.balance !== null && r.balance !== '' 
        ? Number(r.balance) 
        : Math.max(0, tot - rec)

      let status = 'Fully Paid'
      if (bal > 0 && rec > 0) status = 'Partial / Advance'
      else if (bal > 0 && rec === 0) status = 'Pending'
      else if (bal === 0 && rec === 0) status = 'Pending'

      return {
        ...r,
        totalAmount: tot,
        amount: rec,
        balance: bal,
        status,
      }
    })
  }, [list])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return enrichedList.filter((r) => {
      if (statusFilter !== 'all') {
        if (statusFilter === 'partial' && r.status !== 'Partial / Advance') return false
        if (statusFilter === 'fully-paid' && r.status !== 'Fully Paid') return false
        if (statusFilter === 'pending' && r.status !== 'Pending') return false
        if (PAY_MODES.includes(statusFilter) && r.mode !== statusFilter) return false
      }
      if (q && !`${r.receiptNo} ${r.customer} ${r.regNo} ${r.service} ${r.receivedBy} ${r.status}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [enrichedList, search, statusFilter])

  const stats = useMemo(() => {
    const totalValue = enrichedList.reduce((s, r) => s + Number(r.totalAmount || 0), 0)
    const totalReceived = enrichedList.reduce((s, r) => s + Number(r.amount || 0), 0)
    const totalPending = enrichedList.reduce((s, r) => s + Number(r.balance || 0), 0)
    const partialCount = enrichedList.filter((r) => r.status === 'Partial / Advance').length
    const fullyPaidCount = enrichedList.filter((r) => r.status === 'Fully Paid').length
    return { totalValue, totalReceived, totalPending, partialCount, fullyPaidCount, count: enrichedList.length }
  }, [enrichedList])

  const chipOpts = [
    { id: 'all', label: 'All Entries' },
    { id: 'partial', label: 'Advance / Partial' },
    { id: 'fully-paid', label: 'Fully Paid' },
    { id: 'pending', label: 'Pending' },
    ...PAY_MODES.map((m) => ({ id: m, label: m }))
  ]

  const counts = useMemo(() => {
    const c = {
      all: enrichedList.length,
      partial: enrichedList.filter((r) => r.status === 'Partial / Advance').length,
      'fully-paid': enrichedList.filter((r) => r.status === 'Fully Paid').length,
      pending: enrichedList.filter((r) => r.status === 'Pending').length,
    }
    PAY_MODES.forEach((m) => { c[m] = enrichedList.filter((r) => r.mode === m).length })
    return c
  }, [enrichedList])

  const doExport = () => exportCSV('first-owner-client-invoices', filtered, EXPORT_COLS)
  useEffect(() => { setExporter(() => doExport()) }, [filtered, setExporter])

  const save = async (v) => {
    const amount = Number(v.amount) || 0
    const totalAmount = Number(v.totalAmount) || amount
    const computedBalance = Math.max(0, totalAmount - amount)
    const balance = v.balance !== undefined && v.balance !== null && v.balance !== ''
      ? Number(v.balance)
      : computedBalance

    try {
      if (modal.row) {
        await update(modal.row.id, { ...v, amount, totalAmount, balance })
        toast('Invoice receipt update ho gayi', 'success')
      } else {
        const d = new Date()
        const ym = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`
        const no = v.receiptNo || `RCP-${ym}-${String(list.length + 1).padStart(3, '0')}`
        await add({ ...v, receiptNo: no, amount, totalAmount, balance })
        toast(`Receipt ${no} add ho gayi — Advance ₹${formatINR(amount)} received, Balance ₹${formatINR(balance)} pending`, 'success')
      }
      setModal({ open: false, row: null })
    } catch (e) { toast(e.message, 'error') }
  }

  const handleNextInstallment = (r) => {
    const d = new Date()
    const ym = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`
    const nextNo = `RCP-${ym}-${String(list.length + 1).padStart(3, '0')}`
    
    setModal({
      open: true,
      row: null,
      initial: {
        receiptNo: nextNo,
        date: new Date().toISOString().split('T')[0],
        customer: r.customer,
        regNo: r.regNo,
        service: r.service,
        totalAmount: r.balance,
        amount: '',
        balance: 0,
        mode: 'UPI',
        bank: r.bank || 'HDFC Bank',
        receivedBy: r.receivedBy || 'Anand Jethwa',
        remarks: `Next installment payment against receipt ${r.receiptNo}`,
      }
    })
  }

  const del = async (r) => {
    const ok = await confirm({
      title: 'Delete this receipt entry?',
      message: `${r.receiptNo} · ${r.customer} · Advance ₹${formatINR(r.amount)} (Balance ₹${formatINR(r.balance)})`,
      confirmLabel: 'Delete'
    })
    if (ok) {
      try { await remove(r.id); toast('Receipt deleted', 'success') }
      catch (e) { toast(e.message, 'error') }
    }
  }

  const columns = [
    {
      key: 'receiptNo',
      label: 'Receipt No',
      render: (r) => (
        <div>
          <span className="font-extrabold text-brand-600 block">{r.receiptNo}</span>
          <span className="text-[11px] font-semibold text-slate-400">{r.date}</span>
        </div>
      )
    },
    { key: 'customer', label: 'Customer', render: (r) => <Avatar name={r.customer} sub={r.regNo || 'Direct'} /> },
    { key: 'service', label: 'Service / Package', render: (r) => <span className="text-slate-700 font-medium text-[13px]">{r.service}</span> },
    {
      key: 'totalAmount',
      label: 'Total Value',
      align: 'right',
      cell: 'tnum',
      render: (r) => <span className="text-[13px] font-bold text-slate-700">₹{formatINR(r.totalAmount)}</span>
    },
    {
      key: 'amount',
      label: 'Advance / Received',
      align: 'right',
      cell: 'tnum',
      render: (r) => <span className="text-[13.5px] font-extrabold text-emerald-600">₹{formatINR(r.amount)}</span>
    },
    {
      key: 'balance',
      label: 'Balance Pending',
      align: 'right',
      cell: 'tnum',
      render: (r) => (
        <span className={`text-[13.5px] font-extrabold ${r.balance > 0 ? 'text-amber-600 font-black' : 'text-slate-400'}`}>
          ₹{formatINR(r.balance)}
        </span>
      )
    },
    {
      key: 'status',
      label: 'Payment Status',
      align: 'center',
      render: (r) => {
        if (r.status === 'Fully Paid') return <Pill tone="emerald">Fully Paid</Pill>
        if (r.status === 'Partial / Advance') return <Pill tone="amber">Advance Paid (Bal ₹{formatINR(r.balance)})</Pill>
        return <Pill tone="rose">Pending</Pill>
      }
    },
    { key: 'mode', label: 'Mode', align: 'center', render: (r) => <Pill tone={MODE_TONE[r.mode] || 'slate'}>{r.mode}</Pill> },
    { key: 'bank', label: 'Deposited To', render: (r) => <span className="text-[12px] font-bold text-slate-600">{r.bank}</span> },
    {
      key: 'act',
      label: 'Actions',
      align: 'center',
      render: (r) => (
        <div className="flex items-center justify-center gap-1">
          {r.balance > 0 && (
            <button
              onClick={() => setAskRow(r)}
              title="Client ko payment request bhejo (WhatsApp)"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-extrabold bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 transition-all border border-emerald-500/20"
            >
              <Send size={13} /> Payment Ask
            </button>
          )}
          {r.balance > 0 && (
            <button
              onClick={() => handleNextInstallment(r)}
              title="Next installment entry karo"
              className="grid h-8 w-8 place-items-center rounded-lg text-amber-600 hover:bg-amber-500/12 transition-colors"
            ><PlusCircle size={15} /></button>
          )}
          <button onClick={() => setViewRow(r)} className="grid h-8 w-8 place-items-center rounded-lg text-sky-600 hover:bg-sky-500/12 transition-colors" title="View Receipt Details"><Eye size={15} /></button>
          <button onClick={() => setModal({ open: true, row: r })} className="grid h-8 w-8 place-items-center rounded-lg text-brand-600 hover:bg-brand-500/12 transition-colors" title="Edit"><Pencil size={15} /></button>
          <button onClick={() => del(r)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-500/12 transition-colors" title="Delete"><Trash2 size={15} /></button>
        </div>
      ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead
        icon={Inbox}
        title="Client Invoices"
        accent="(Receive & Advance Tracking)"
        subtitle="Client advance payments, total invoice value aur remaining balance tracking"
        onRefresh={() => toast('Client Invoices refreshed', 'info')}
        onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }}
      />

      <StatStrip cards={[
        { label: 'Advance Received', value: stats.totalReceived, prefix: '₹', icon: HandCoins, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'Total collected so far' },
        { label: 'Balance Pending', value: stats.totalPending, prefix: '₹', icon: AlertCircle, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', tint: 'text-amber-600', sub: `${stats.partialCount} clients with pending balance` },
        { label: 'Total Invoice Value', value: stats.totalValue, prefix: '₹', icon: Landmark, grad: 'from-sky-500 to-blue-500', glow: 'rgba(141,151,84,0.3)', sub: 'Sum of all client deals' },
        { label: 'Fully Paid Deals', value: stats.fullyPaidCount, icon: CheckCircle2, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: `${stats.count} total receipts recorded` },
      ]} />

      <Toolbar
        title="Receipt & Advance Entries"
        note="Har client advance aur remaining balance yahan auto-track hota hai. Installment aate hi +Installment click karke next payment add karo."
        search={search}
        setSearch={setSearch}
        placeholder="Search receipt, customer, reg no, status…"
        addLabel="Add New Receipt"
        onAdd={() => setModal({ open: true, row: null, initial: { date: new Date().toISOString().split('T')[0], mode: 'UPI', bank: 'HDFC Bank', receivedBy: 'Anand Jethwa' } })}
      />

      <Chips options={chipOpts} value={statusFilter} onChange={setStatusFilter} counts={counts} />

      <div className="flex items-center gap-2 px-1 text-[12px] font-semibold text-slate-500">
        <span className="rounded-full bg-brand-500/12 px-2.5 py-0.5 text-brand-700">{filtered.length}</span>
        showing of {list.length} receipts
        <span className="ml-auto flex items-center gap-4 text-[13px]">
          <span className="font-extrabold text-emerald-600 tnum">
            Received: ₹{formatINR(filtered.reduce((s, r) => s + Number(r.amount || 0), 0))}
          </span>
          <span className="font-extrabold text-amber-600 tnum">
            Pending Bal: ₹{formatINR(filtered.reduce((s, r) => s + Number(r.balance || 0), 0))}
          </span>
        </span>
      </div>

      <DataTable columns={columns} rows={filtered} empty="Koi client invoice/receipt nahi mili" onRowClick={(r) => setViewRow(r)} />

      <PaymentRequestModal open={Boolean(askRow)} row={askRow} onClose={() => setAskRow(null)} />

      <DetailModal
        open={Boolean(viewRow)}
        title={`Receipt Details — ${viewRow?.receiptNo || ''}`}
        subtitle={`${viewRow?.customer || 'Client'} · Payment & Advance Summary`}
        name={viewRow?.customer}
        items={[
          { label: 'Receipt No', value: viewRow?.receiptNo },
          { label: 'Receipt Date', value: viewRow?.date },
          { label: 'Customer Name', value: viewRow?.customer, full: true },
          { label: 'Service / Package', value: viewRow?.service, full: true },
          { label: 'Total Invoice Value', value: viewRow?.totalAmount ? `₹${formatINR(viewRow.totalAmount)}` : '—' },
          { label: 'Advance / Received', value: viewRow?.amount ? `₹${formatINR(viewRow.amount)}` : '—' },
          { label: 'Balance Pending', value: viewRow?.balance !== undefined ? `₹${formatINR(viewRow.balance)}` : '—' },
          { label: 'Agla Payment (Waada)', value: viewRow?.nextDate || '—' },
          { label: 'Payment Status', value: viewRow?.status },
          { label: 'Payment Mode', value: viewRow?.mode },
          { label: 'Deposited To Bank', value: viewRow?.bank },
          { label: 'Received By', value: viewRow?.receivedBy || 'Anand Jethwa' },
          { label: 'Notes', value: viewRow?.remarks || 'Client advance payment tracked', full: true },
        ]}
        onClose={() => setViewRow(null)}
      />

      <FormModal
        open={modal.open}
        title={modal.row ? `Edit Receipt — ${modal.row.receiptNo}` : 'Add New Receipt / Advance'}
        subtitle={modal.row ? 'Receipt & balance details update karo' : 'Total deal amount, advance received aur remaining balance record karo'}
        fields={FIELDS}
        initial={modal.initial || (modal.row ? {
          ...modal.row,
          totalAmount: modal.row.totalAmount || modal.row.amount || '',
          amount: modal.row.amount || '',
          balance: modal.row.balance !== undefined ? modal.row.balance : Math.max(0, Number(modal.row.totalAmount || modal.row.amount || 0) - Number(modal.row.amount || 0)),
        } : { date: new Date().toISOString().split('T')[0], mode: 'UPI', bank: 'HDFC Bank', receivedBy: 'Anand Jethwa' })}
        saveLabel={modal.row ? 'Save Changes' : 'Add Receipt'}
        onSave={save}
        onClose={() => setModal({ open: false, row: null, initial: null })}
      />
    </motion.div>
  )
}
