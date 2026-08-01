import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts'
import {
  ClipboardList, BookOpen, HandCoins, Banknote, TrendingUp, PieChart,
  ArrowDownLeft, ArrowUpRight, AlertCircle, Wallet2, IndianRupee,
} from 'lucide-react'
import { PageHead, StatStrip, DataTable, Chips, Pill } from '../components/account/ui'
import { REPORT_TABS } from '../data/accounts'
import { useCrmCollection } from '../lib/useCrmCollection'
import { buildLedger, cashInHand } from '../lib/accountLedger'
import { formatINR, compactINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const DUE_TONE = { Cleared: 'emerald', Partial: 'amber', Overdue: 'rose' }

/* Receivables ka koi server source nahi hai — order ka total/due kahin store
   nahi hota, aur receipt sirf mila hua paisa batati hai. Isliye ye tab abhi
   khaali rehta hai (fake numbers banane se behtar). */
const RECEIVABLE_ROWS = []

const daysSince = (d) => {
  const t = Date.parse(d)
  if (Number.isNaN(t)) return 0
  return Math.max(0, Math.floor((Date.now() - t) / 86400000))
}

function CashTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const get = (k) => payload.find((p) => p.dataKey === k)?.value ?? 0
  const net = get('inflow') - get('outflow')
  return (
    <div className="glass-strong rounded-xl px-3 py-2 text-[12px] shadow-lg">
      <p className="mb-1 font-bold text-slate-700">{label}</p>
      <p className="font-semibold text-emerald-600">Inflow: ₹{formatINR(get('inflow'))}</p>
      <p className="font-semibold text-rose-600">Outflow: ₹{formatINR(get('outflow'))}</p>
      <p className={`font-bold ${net >= 0 ? 'text-brand-600' : 'text-rose-600'}`}>Net: ₹{formatINR(net)}</p>
    </div>
  )
}

export default function AccountReports() {
  const { toast, setExporter } = useCrmUI()
  const [tab, setTab] = useState('daybook')

  // Har report asli server collections se banti hai — koi stored report array nahi.
  const { rows: receiptRows } = useCrmCollection('receipts', [])
  const { rows: paymentRows } = useCrmCollection('payments', [])
  const { rows: expenseRows } = useCrmCollection('expenses', [])
  const { rows: vendorRows } = useCrmCollection('vendors', [])
  const { rows: bankRows } = useCrmCollection('banking', [])

  /* Day book = receipts (credit) + payments (debit) ka ledger */
  const ledgerRows = useMemo(() => buildLedger(receiptRows, paymentRows), [receiptRows, paymentRows])
  const cashTotal = useMemo(() => cashInHand(receiptRows, paymentRows), [receiptRows, paymentRows])
  const bankTotal = useMemo(
    () => bankRows.filter((b) => b.status === 'Active').reduce((s, b) => s + Number(b.currentBalance || 0), 0),
    [bankRows]
  )

  /* Payables = vendor ka baaki paisa + jo payment voucher abhi pending hai */
  const payableRows = useMemo(() => {
    const vendorDues = vendorRows.map((v) => {
      const total = Number(v.totalBusiness || 0)
      const paid = Number(v.paid || 0)
      const due = Math.max(0, total - paid)
      return {
        vendor: v.name, type: v.type || 'Other', billNo: '—',
        total, paid, due, days: 0, status: due > 0 ? 'Partial' : 'Cleared',
      }
    })
    const pendingVouchers = paymentRows.filter((p) => p.status === 'Pending').map((p) => {
      const amount = Number(p.amount || 0)
      const days = daysSince(p.date)
      return {
        vendor: p.paidTo, type: p.partyType || 'Other', billNo: p.voucherNo || '—',
        total: amount, paid: 0, due: amount, days, status: days > 15 ? 'Overdue' : 'Partial',
      }
    })
    return [...pendingVouchers, ...vendorDues].sort((a, b) => b.due - a.due)
  }, [vendorRows, paymentRows])

  /* Cash flow = month-wise receipts (inflow) vs payments (outflow) */
  const cashflowRows = useMemo(() => {
    const map = new Map()
    const bucket = (date) => {
      const t = Date.parse(date)
      if (Number.isNaN(t)) return null
      const d = new Date(t)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      if (!map.has(key)) map.set(key, { key, month: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), inflow: 0, outflow: 0 })
      return map.get(key)
    }
    receiptRows.forEach((r) => { const b = bucket(r.date); if (b) b.inflow += Number(r.amount || 0) })
    paymentRows.forEach((p) => { const b = bucket(p.date); if (b) b.outflow += Number(p.amount || 0) })
    return [...map.values()]
      .sort((a, b) => (a.key < b.key ? -1 : 1))
      .map((c) => ({ ...c, net: c.inflow - c.outflow }))
  }, [receiptRows, paymentRows])

  /* Expense summary = expenses collection, category-wise */
  const expenseRowsByCat = useMemo(() => {
    const map = new Map()
    expenseRows.forEach((e) => {
      const category = e.category || e.main || e.head || 'Other'
      const cur = map.get(category) || { category, bills: 0, amount: 0 }
      cur.bills += 1
      cur.amount += Number(e.amount || 0)
      map.set(category, cur)
    })
    const list = [...map.values()].sort((a, b) => b.amount - a.amount)
    const total = list.reduce((s, e) => s + e.amount, 0)
    return list.map((e) => ({ ...e, share: total ? Math.round((e.amount / total) * 100) : 0 }))
  }, [expenseRows])

  /* ---- per-tab config ---- */
  const config = useMemo(() => {
    if (tab === 'daybook') {
      const inn = ledgerRows.filter((r) => r.type === 'in').reduce((s, r) => s + r.amount, 0)
      const out = ledgerRows.filter((r) => r.type === 'out').reduce((s, r) => s + r.amount, 0)
      const closing = cashTotal + bankTotal
      return {
        name: 'first-owner-daybook',
        cards: [
          { label: 'Opening Balance', value: closing - (inn - out), prefix: '₹', decimals: 2, icon: Wallet2, grad: 'from-slate-500 to-slate-600', glow: 'rgba(110,109,98,0.25)', sub: 'Period start' },
          { label: 'Total Inflow', value: inn, prefix: '₹', icon: ArrowDownLeft, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'Receipts' },
          { label: 'Total Outflow', value: out, prefix: '₹', icon: ArrowUpRight, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: 'Payments' },
          { label: 'Closing Balance', value: closing, prefix: '₹', decimals: 2, icon: IndianRupee, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'Cash + bank' },
        ],
        rows: ledgerRows,
        cols: [
          { key: 'date', label: 'Date', cell: 'tnum' },
          { key: 'particulars', label: 'Particulars', render: (r) => <span className="font-bold text-slate-700">{r.particulars}</span> },
          { key: 'account', label: 'Account', render: (r) => <span className="text-[12px] font-bold text-slate-500">{r.account}</span> },
          { key: 'mode', label: 'Mode', align: 'center', render: (r) => <Pill tone="slate">{r.mode}</Pill> },
          { key: 'in', label: 'Credit', align: 'right', cell: 'tnum', render: (r) => (r.type === 'in' ? <span className="font-extrabold text-emerald-600">+₹{formatINR(r.amount)}</span> : <span className="text-slate-300">—</span>) },
          { key: 'out', label: 'Debit', align: 'right', cell: 'tnum', render: (r) => (r.type === 'out' ? <span className="font-extrabold text-rose-600">−₹{formatINR(r.amount)}</span> : <span className="text-slate-300">—</span>) },
        ],
        exportCols: [{ key: 'date', label: 'Date' }, { key: 'particulars', label: 'Particulars' }, { key: 'account', label: 'Account' }, { key: 'type', label: 'In/Out' }, { key: 'amount', label: 'Amount' }],
      }
    }

    if (tab === 'receivable') {
      const due = RECEIVABLE_ROWS.reduce((s, r) => s + r.due, 0)
      const overdue = RECEIVABLE_ROWS.filter((r) => r.status === 'Overdue').reduce((s, r) => s + r.due, 0)
      return {
        name: 'first-owner-receivables',
        cards: [
          { label: 'Total Receivable', value: due, prefix: '₹', icon: HandCoins, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', tint: 'text-amber-600', sub: 'Customers se aana hai' },
          { label: 'Overdue', value: overdue, prefix: '₹', icon: AlertCircle, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: '15+ din purana' },
          { label: 'Already Received', value: RECEIVABLE_ROWS.reduce((s, r) => s + r.received, 0), prefix: '₹', icon: ArrowDownLeft, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', sub: 'Collected' },
          { label: 'Open Orders', value: RECEIVABLE_ROWS.filter((r) => r.due > 0).length, icon: BookOpen, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'Due pending' },
        ],
        rows: RECEIVABLE_ROWS,
        cols: [
          { key: 'customer', label: 'Customer', render: (r) => <span className="font-bold text-slate-800">{r.customer}</span> },
          { key: 'regNo', label: 'Reg No', render: (r) => <span className="font-mono text-[11.5px] font-bold text-slate-500">{r.regNo}</span> },
          { key: 'service', label: 'Service / Requirement', render: (r) => <span className="text-[12px] text-slate-600">{r.service}</span> },
          { key: 'total', label: 'Total', align: 'right', cell: 'tnum', render: (r) => <>₹{formatINR(r.total)}</> },
          { key: 'received', label: 'Received', align: 'right', cell: 'tnum', render: (r) => <span className="font-bold text-emerald-600">₹{formatINR(r.received)}</span> },
          { key: 'due', label: 'Due', align: 'right', cell: 'tnum', render: (r) => <span className={`font-extrabold ${r.due > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{r.due > 0 ? `₹${formatINR(r.due)}` : '—'}</span> },
          { key: 'days', label: 'Age', align: 'center', render: (r) => <span className="text-[12px] font-bold text-slate-500">{r.days ? `${r.days}d` : '—'}</span> },
          { key: 'status', label: 'Status', align: 'center', render: (r) => <Pill tone={DUE_TONE[r.status] || 'slate'}>{r.status}</Pill> },
        ],
        exportCols: [{ key: 'customer', label: 'Customer' }, { key: 'regNo', label: 'Reg No' }, { key: 'service', label: 'Service / Requirement' }, { key: 'total', label: 'Total' }, { key: 'received', label: 'Received' }, { key: 'due', label: 'Due' }, { key: 'status', label: 'Status' }],
      }
    }

    if (tab === 'payable') {
      const due = payableRows.reduce((s, p) => s + p.due, 0)
      const overdue = payableRows.filter((p) => p.status === 'Overdue').reduce((s, p) => s + p.due, 0)
      return {
        name: 'first-owner-payables',
        cards: [
          { label: 'Total Payable', value: due, prefix: '₹', icon: Banknote, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: 'Vendors ko dena hai' },
          { label: 'Overdue', value: overdue, prefix: '₹', icon: AlertCircle, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', tint: 'text-amber-600', sub: '15+ din purana' },
          { label: 'Already Paid', value: payableRows.reduce((s, p) => s + p.paid, 0), prefix: '₹', icon: ArrowUpRight, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', sub: 'Settled' },
          { label: 'Open Bills', value: payableRows.filter((p) => p.due > 0).length, icon: ClipboardList, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'Due pending' },
        ],
        rows: payableRows,
        cols: [
          { key: 'vendor', label: 'Vendor', render: (p) => <span className="font-bold text-slate-800">{p.vendor}</span> },
          { key: 'type', label: 'Type', align: 'center', render: (p) => <Pill tone="sky">{p.type}</Pill> },
          { key: 'billNo', label: 'Bill No', render: (p) => <span className="font-mono text-[11.5px] font-bold text-slate-500">{p.billNo}</span> },
          { key: 'total', label: 'Total', align: 'right', cell: 'tnum', render: (p) => <>₹{formatINR(p.total)}</> },
          { key: 'paid', label: 'Paid', align: 'right', cell: 'tnum', render: (p) => <span className="font-bold text-emerald-600">₹{formatINR(p.paid)}</span> },
          { key: 'due', label: 'Due', align: 'right', cell: 'tnum', render: (p) => <span className={`font-extrabold ${p.due > 0 ? 'text-rose-600' : 'text-slate-400'}`}>{p.due > 0 ? `₹${formatINR(p.due)}` : '—'}</span> },
          { key: 'days', label: 'Age', align: 'center', render: (p) => <span className="text-[12px] font-bold text-slate-500">{p.days ? `${p.days}d` : '—'}</span> },
          { key: 'status', label: 'Status', align: 'center', render: (p) => <Pill tone={DUE_TONE[p.status] || 'slate'}>{p.status}</Pill> },
        ],
        exportCols: [{ key: 'vendor', label: 'Vendor' }, { key: 'type', label: 'Type' }, { key: 'billNo', label: 'Bill No' }, { key: 'total', label: 'Total' }, { key: 'paid', label: 'Paid' }, { key: 'due', label: 'Due' }, { key: 'status', label: 'Status' }],
      }
    }

    if (tab === 'cashflow') {
      const inn = cashflowRows.reduce((s, c) => s + c.inflow, 0)
      const out = cashflowRows.reduce((s, c) => s + c.outflow, 0)
      return {
        name: 'first-owner-cashflow',
        cards: [
          { label: 'Total Inflow', value: inn, prefix: '₹', icon: ArrowDownLeft, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', tint: 'text-emerald-600', sub: 'Last 6 months' },
          { label: 'Total Outflow', value: out, prefix: '₹', icon: ArrowUpRight, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: 'Last 6 months' },
          { label: 'Net Cash Flow', value: inn - out, prefix: '₹', icon: TrendingUp, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'Inflow − outflow' },
          { label: 'Avg Monthly Net', value: cashflowRows.length ? Math.round((inn - out) / cashflowRows.length) : 0, prefix: '₹', icon: IndianRupee, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: 'Per month' },
        ],
        rows: cashflowRows,
        cols: [
          { key: 'month', label: 'Month', render: (c) => <span className="font-extrabold text-slate-800">{c.month}</span> },
          { key: 'inflow', label: 'Inflow', align: 'right', cell: 'tnum', render: (c) => <span className="font-bold text-emerald-600">₹{formatINR(c.inflow)}</span> },
          { key: 'outflow', label: 'Outflow', align: 'right', cell: 'tnum', render: (c) => <span className="font-bold text-rose-600">₹{formatINR(c.outflow)}</span> },
          { key: 'net', label: 'Net', align: 'right', cell: 'tnum', render: (c) => <span className={`font-extrabold ${c.net >= 0 ? 'text-brand-600' : 'text-rose-600'}`}>₹{formatINR(c.net)}</span> },
        ],
        exportCols: [{ key: 'month', label: 'Month' }, { key: 'inflow', label: 'Inflow' }, { key: 'outflow', label: 'Outflow' }, { key: 'net', label: 'Net' }],
      }
    }

    // expense
    const total = expenseRowsByCat.reduce((s, e) => s + e.amount, 0)
    return {
      name: 'first-owner-expense-summary',
      cards: [
        { label: 'Total Expense', value: total, prefix: '₹', icon: Banknote, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.3)', tint: 'text-rose-600', sub: 'All categories' },
        { label: 'Top Category', raw: expenseRowsByCat[0]?.category, icon: PieChart, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', sub: `₹${formatINR(expenseRowsByCat[0]?.amount || 0)}` },
        { label: 'Categories', value: expenseRowsByCat.length, icon: ClipboardList, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'In use' },
        { label: 'Total Bills', value: expenseRowsByCat.reduce((s, e) => s + e.bills, 0), icon: BookOpen, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: 'Vouchers' },
      ],
      rows: expenseRowsByCat,
      cols: [
        { key: 'category', label: 'Category', render: (e) => <span className="font-bold text-slate-800">{e.category}</span> },
        { key: 'bills', label: 'Bills', align: 'center', render: (e) => <span className="font-bold text-slate-500">{e.bills}</span> },
        { key: 'amount', label: 'Amount', align: 'right', cell: 'tnum', render: (e) => <span className="font-extrabold text-rose-600">₹{formatINR(e.amount)}</span> },
        {
          key: 'share', label: 'Share', render: (e) => (
            <div className="w-40">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400"><span>{e.share}%</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200/70">
                <motion.div initial={{ width: 0 }} animate={{ width: `${e.share}%` }} transition={{ duration: 0.8 }}
                  className="h-full rounded-full bg-gradient-to-r from-brand-500 to-accent-400" />
              </div>
            </div>
          ),
        },
      ],
      exportCols: [{ key: 'category', label: 'Category' }, { key: 'bills', label: 'Bills' }, { key: 'amount', label: 'Amount' }, { key: 'share', label: 'Share %' }],
    }
  }, [tab, ledgerRows, cashTotal, bankTotal, payableRows, cashflowRows, expenseRowsByCat])

  const doExport = () => exportCSV(config.name, config.rows, config.exportCols)
  useEffect(() => { setExporter(() => doExport()) }, [config, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={ClipboardList} title="Financial" accent="Reports" subtitle="Day book, receivables, payables, cash flow aur expense — sab ek jagah"
        onRefresh={() => toast('Reports refreshed', 'info')} onExport={() => { const ok = doExport(); toast(ok === false ? 'Export ke liye data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success') }} />

      <Chips options={REPORT_TABS} value={tab} onChange={setTab} />

      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="space-y-5">
        <StatStrip cards={config.cards} />

        {tab === 'cashflow' && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="glass-strong glass-sheen depth-2 rounded-3xl p-5">
            <div className="mb-3 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg"><TrendingUp size={19} /></div>
              <div>
                <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Month-wise Cash Flow</h3>
                <p className="text-[12px] font-medium text-slate-500">Inflow vs outflow with net cash line</p>
              </div>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={cashflowRows} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cfIn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#359463" stopOpacity="0.95" /><stop offset="100%" stopColor="#57a97b" stopOpacity="0.65" />
                    </linearGradient>
                    <linearGradient id="cfOut" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.95" /><stop offset="100%" stopColor="#fb7185" stopOpacity="0.65" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" stroke="rgba(110,109,98,0.14)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#6e6d62', fontSize: 11, fontWeight: 700 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#a5a294', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => compactINR(v)} />
                  <Tooltip content={<CashTooltip />} cursor={{ fill: 'rgba(61,128,85,0.06)' }} />
                  <Legend wrapperStyle={{ fontSize: 12, fontWeight: 600 }} iconType="circle" />
                  <Bar dataKey="inflow" name="Inflow" fill="url(#cfIn)" radius={[6, 6, 0, 0]} barSize={22} />
                  <Bar dataKey="outflow" name="Outflow" fill="url(#cfOut)" radius={[6, 6, 0, 0]} barSize={22} />
                  <Line dataKey="net" name="Net Cash" type="monotone" stroke="#2c6241" strokeWidth={3} dot={{ r: 4, fill: '#2c6241' }} activeDot={{ r: 6 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        )}

        <DataTable columns={config.cols} rows={config.rows} empty="Is report me koi data nahi" />
      </motion.div>
    </motion.div>
  )
}
