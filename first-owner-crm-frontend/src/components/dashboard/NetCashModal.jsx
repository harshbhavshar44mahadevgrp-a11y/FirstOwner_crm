import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Search, PiggyBank, ArrowDownLeft, ArrowUpRight, Wallet, Smartphone, Building2, Zap, Filter, CheckCircle2 } from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { formatINR } from '../../lib/format'

export default function NetCashModal({ open, onClose }) {
  const [activeMode, setActiveMode] = useState('all') // 'all', 'cash', 'upi', 'neft', 'rtgs'
  const [search, setSearch] = useState('')

  // Fetch receipts and payments live from DB
  const { rows: receipts = [] } = useCrmCollection('receipts', [])
  const { rows: payments = [] } = useCrmCollection('payments', [])
  const { rows: expenses = [] } = useCrmCollection('expenses', [])

  // Normalize all transactions into unified ledger
  const allTransactions = useMemo(() => {
    const list = []

    // 1. Receipts (Money IN)
    if (Array.isArray(receipts)) {
      receipts.forEach((r) => {
        const modeRaw = String(r.payMode || r.mode || r.depositTo || 'UPI').trim()
        let modeCategory = 'UPI'
        const mLower = modeRaw.toLowerCase()
        if (mLower.includes('cash')) modeCategory = 'Cash'
        else if (mLower.includes('rtgs')) modeCategory = 'RTGS'
        else if (mLower.includes('neft') || mLower.includes('bank') || mLower.includes('transfer')) modeCategory = 'NEFT'
        else modeCategory = 'UPI'

        list.push({
          id: r.id || `rec_${Math.random()}`,
          type: 'Inflow',
          date: r.date || r.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
          party: r.customerName || r.client || r.party || r.receivedFrom || 'Client Receipt',
          mode: modeCategory,
          modeRaw: modeRaw,
          ref: r.txnId || r.voucherNo || r.reference || r.chequeNo || '—',
          amount: Number(r.amount || 0),
          note: r.note || r.remarks || 'Customer Payment Received',
        })
      })
    }

    // 2. Payments & Expenses (Money OUT)
    if (Array.isArray(payments)) {
      payments.forEach((p) => {
        const modeRaw = String(p.payMode || p.mode || p.paidFrom || 'Cash').trim()
        let modeCategory = 'Cash'
        const mLower = modeRaw.toLowerCase()
        if (mLower.includes('upi')) modeCategory = 'UPI'
        else if (mLower.includes('rtgs')) modeCategory = 'RTGS'
        else if (mLower.includes('neft') || mLower.includes('bank') || mLower.includes('transfer')) modeCategory = 'NEFT'
        else modeCategory = 'Cash'

        list.push({
          id: p.id || `pay_${Math.random()}`,
          type: 'Outflow',
          date: p.date || p.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
          party: p.vendor || p.party || p.paidTo || p.category || 'Vendor Payment',
          mode: modeCategory,
          modeRaw: modeRaw,
          ref: p.voucherNo || p.refNo || p.txnId || '—',
          amount: Number(p.amount || 0),
          note: p.note || p.category || 'Expense Payment',
        })
      })
    }

    if (Array.isArray(expenses)) {
      expenses.forEach((e) => {
        const modeRaw = String(e.mode || e.paymentMode || 'Cash').trim()
        let modeCategory = 'Cash'
        const mLower = modeRaw.toLowerCase()
        if (mLower.includes('upi')) modeCategory = 'UPI'
        else if (mLower.includes('rtgs')) modeCategory = 'RTGS'
        else if (mLower.includes('neft') || mLower.includes('bank')) modeCategory = 'NEFT'
        else modeCategory = 'Cash'

        list.push({
          id: e.id || `exp_${Math.random()}`,
          type: 'Outflow',
          date: e.date || e.createdAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
          party: e.title || e.category || 'Expense Outflow',
          mode: modeCategory,
          modeRaw: modeRaw,
          ref: e.voucherNo || '—',
          amount: Number(e.amount || 0),
          note: e.note || e.category || 'Business Expense',
        })
      })
    }

    // Sort newest first
    return list.sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [receipts, payments, expenses])

  // Compute breakdown per mode
  const modeStats = useMemo(() => {
    const stats = {
      Cash: { inflow: 0, outflow: 0, count: 0 },
      UPI: { inflow: 0, outflow: 0, count: 0 },
      NEFT: { inflow: 0, outflow: 0, count: 0 },
      RTGS: { inflow: 0, outflow: 0, count: 0 },
    }

    allTransactions.forEach((t) => {
      const m = stats[t.mode] || stats.Cash
      m.count += 1
      if (t.type === 'Inflow') {
        m.inflow += t.amount
      } else {
        m.outflow += t.amount
      }
    })

    const grandInflow = Object.values(stats).reduce((s, x) => s + x.inflow, 0)
    const grandOutflow = Object.values(stats).reduce((s, x) => s + x.outflow, 0)
    const grandNet = grandInflow - grandOutflow

    return { stats, grandInflow, grandOutflow, grandNet }
  }, [allTransactions])

  // Filter list by selected mode & search
  const filteredList = useMemo(() => {
    return allTransactions.filter((t) => {
      if (activeMode !== 'all' && t.mode.toLowerCase() !== activeMode.toLowerCase()) {
        return false
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const matchStr = `${t.party} ${t.ref} ${t.note} ${t.mode} ${t.amount}`.toLowerCase()
        if (!matchStr.includes(q)) return false
      }
      return true
    })
  }, [allTransactions, activeMode, search])

  const modesConfig = [
    { id: 'all', label: 'All Methods', icon: PiggyBank, color: 'brand' },
    { id: 'cash', label: 'Cash', icon: Wallet, color: 'emerald' },
    { id: 'upi', label: 'UPI', icon: Smartphone, color: 'sky' },
    { id: 'neft', label: 'NEFT', icon: Building2, color: 'indigo' },
    { id: 'rtgs', label: 'RTGS', icon: Zap, color: 'amber' },
  ]

  if (!open) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-5xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200/80 my-8"
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <X size={18} />
          </button>

          {/* Modal Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25">
                <PiggyBank size={28} />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-800">Net Cash & Payment Breakdown</h2>
                <p className="text-[12.5px] font-medium text-slate-500 mt-0.5">
                  Live cash inflow vs outflow grouped by <span className="font-bold text-emerald-600">Cash, UPI, NEFT, RTGS</span>
                </p>
              </div>
            </div>

            {/* Total Net Cash Badge */}
            <div className="rounded-2xl bg-emerald-50/80 p-3.5 border border-emerald-200/60 flex items-center gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 block">Total Net Cash</span>
                <span className="text-[18px] font-black text-emerald-600">₹{formatINR(modeStats.grandNet)}</span>
              </div>
            </div>
          </div>

          {/* Mode Selector Chips */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 border border-slate-200/50">
            <div className="flex items-center gap-2">
              <Filter size={15} className="text-emerald-600" />
              <span className="text-[13px] font-bold text-slate-700">Select Payment Mode:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {modesConfig.map((m) => {
                const Icon = m.icon
                const active = activeMode === m.id
                return (
                  <button
                    key={m.id}
                    onClick={() => setActiveMode(m.id)}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-bold transition-all ${
                      active
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200/60'
                    }`}
                  >
                    <Icon size={14} />
                    {m.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 4 Mode Summary KPI Cards */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { title: 'Cash Net', mode: 'Cash', icon: Wallet, color: 'emerald', net: modeStats.stats.Cash.inflow - modeStats.stats.Cash.outflow, in: modeStats.stats.Cash.inflow, out: modeStats.stats.Cash.outflow },
              { title: 'UPI Net', mode: 'UPI', icon: Smartphone, color: 'sky', net: modeStats.stats.UPI.inflow - modeStats.stats.UPI.outflow, in: modeStats.stats.UPI.inflow, out: modeStats.stats.UPI.outflow },
              { title: 'NEFT Net', mode: 'NEFT', icon: Building2, color: 'indigo', net: modeStats.stats.NEFT.inflow - modeStats.stats.NEFT.outflow, in: modeStats.stats.NEFT.inflow, out: modeStats.stats.NEFT.outflow },
              { title: 'RTGS Net', mode: 'RTGS', icon: Zap, color: 'amber', net: modeStats.stats.RTGS.inflow - modeStats.stats.RTGS.outflow, in: modeStats.stats.RTGS.inflow, out: modeStats.stats.RTGS.outflow },
            ].map((card) => {
              const Icon = card.icon
              const isSelected = activeMode.toLowerCase() === card.mode.toLowerCase()
              return (
                <button
                  key={card.title}
                  onClick={() => setActiveMode(card.mode.toLowerCase())}
                  className={`rounded-2xl p-3.5 border transition-all text-left ${
                    isSelected ? 'bg-emerald-50/70 border-emerald-500 shadow-md ring-2 ring-emerald-500/20' : 'bg-white border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{card.title}</span>
                    <Icon size={16} className="text-emerald-600" />
                  </div>
                  <div className="mt-1 text-[17px] font-black text-slate-800">₹{formatINR(card.net)}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                    <span className="text-emerald-600">+₹{formatINR(card.in)}</span>
                    <span className="text-rose-500">-₹{formatINR(card.out)}</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Search & Transaction Table */}
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-extrabold text-slate-800">
                  {activeMode === 'all' ? 'All Payment Transactions' : `${activeMode.toUpperCase()} Payment Ledger`}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  {filteredList.length} records
                </span>
              </div>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by party, ref or amount…"
                  className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-[12.5px] font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Party / Customer / Vendor</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Mode</th>
                      <th className="px-4 py-2.5">Reference / Txn ID</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredList.length > 0 ? (
                      filteredList.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-2.5 font-semibold text-slate-500">{t.date}</td>
                          <td className="px-4 py-2.5 font-extrabold text-slate-800">{t.party}</td>
                          <td className="px-4 py-2.5">
                            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              t.type === 'Inflow' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                            }`}>
                              {t.type === 'Inflow' ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                              {t.type}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-bold text-brand-700">
                            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11.5px]">
                              {t.mode}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[11.5px] text-slate-500">{t.ref}</td>
                          <td className="px-4 py-2.5 text-right font-black">
                            <span className={t.type === 'Inflow' ? 'text-emerald-600' : 'text-rose-600'}>
                              {t.type === 'Inflow' ? '+' : '-'}₹{formatINR(t.amount)}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400 font-semibold">
                          No transactions found for {activeMode === 'all' ? 'any payment mode' : activeMode.toUpperCase()}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
