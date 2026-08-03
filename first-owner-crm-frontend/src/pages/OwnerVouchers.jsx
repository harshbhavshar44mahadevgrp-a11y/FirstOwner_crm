import { useState, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Receipt, Plus, Upload, Trash2, Search, Calendar, FileText, Check, X, IndianRupee, Filter
} from 'lucide-react'
import { useCrmUI } from '../context/CrmUI'
import { useCrmCollection } from '../lib/useCrmCollection'
import { formatINR } from '../lib/format'

function AddVoucherModal({ onClose, onSave }) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('Cash')
  const [bankDetails, setBankDetails] = useState('')

  const submit = () => {
    if (!desc.trim() || !amount || Number(amount) <= 0) return
    onSave({
      id: 'v_' + Date.now(),
      date,
      description: desc,
      amount: Number(amount),
      method,
      bankDetails: bankDetails.trim()
    })
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} className="glass-strong depth-3 relative w-full max-w-md overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/40 bg-white/50 px-6 py-4">
          <div>
            <h3 className="text-[17px] font-extrabold text-slate-800">Add Expense</h3>
            <p className="text-[12px] font-medium text-slate-500">Kharcha details manually daalein</p>
          </div>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-xl hover:bg-slate-500/10"><X size={16} /></button>
        </div>
        <div className="space-y-4 p-6">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl bg-white/50 px-4 py-2.5 text-[13px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-violet-500/50" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">Description</label>
            <input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Kya kharcha kiya?" className="w-full rounded-xl bg-white/50 px-4 py-2.5 text-[13px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-violet-500/50" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">Amount (₹)</label>
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="w-full rounded-xl bg-white/50 px-4 py-2.5 text-[13px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-violet-500/50" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">Payment Method</label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded-xl bg-white/50 px-4 py-2.5 text-[13px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-violet-500/50">
              <option>Cash</option>
              <option>UPI</option>
              <option>NEFT</option>
              <option>IMPS</option>
              <option>RTGS</option>
              <option>Debit Card</option>
              <option>Credit Card</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">Bank Details / Client Bank (Optional)</label>
            <input type="text" value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} placeholder="e.g. HDFC Bank, A/C: 12345..." className="w-full rounded-xl bg-white/50 px-4 py-2.5 text-[13px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-violet-500/50" />
          </div>
        </div>
        <div className="flex justify-end gap-3 bg-white/50 px-6 py-4">
          <button onClick={onClose} className="rounded-xl px-4 py-2 text-[13px] font-bold text-slate-600 hover:bg-slate-500/10">Cancel</button>
          <button onClick={submit} className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-6 py-2 text-[13px] font-bold text-white shadow-lg hover:shadow-violet-500/25">
            <Check size={16} /> Save
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function OwnerVouchers() {
  const { rows, add, remove } = useCrmCollection('owner_vouchers', [])
  const { toast, confirm } = useCrmUI()
  const fileRef = useRef(null)
  
  const [q, setQ] = useState('')
  const [filterMethod, setFilterMethod] = useState('All')
  const [filterDate, setFilterDate] = useState('All Time')
  const [adding, setAdding] = useState(false)

  const vouchers = Array.isArray(rows) ? rows : []

  const filtered = useMemo(() => {
    return vouchers
      .filter((v) => {
        if (filterMethod !== 'All' && v.method !== filterMethod) return false
        
        if (filterDate !== 'All Time') {
          const today = new Date().toISOString().split('T')[0]
          const vDate = v.date || ''
          if (filterDate === 'Today' && vDate !== today) return false
          if (filterDate === 'This Month' && vDate.substring(0, 7) !== today.substring(0, 7)) return false
        }
        
        if (q && !(v.description?.toLowerCase().includes(q.toLowerCase()) || v.amount?.toString().includes(q))) return false
        
        return true
      })
      .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
  }, [vouchers, q, filterMethod, filterDate])

  const totalSpent = useMemo(() => vouchers.reduce((acc, v) => acc + (Number(v.amount) || 0), 0), [vouchers])

  const handleFileUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const text = evt.target.result
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
        let added = 0
        // Expecting CSV format: Date, Description, Amount, Method
        for (let i = 1; i < lines.length; i++) {
          const parts = lines[i].split(',').map(p => p.trim())
          if (parts.length >= 3) {
            add({
              id: 'v_' + Date.now() + '_' + i,
              date: parts[0] || new Date().toISOString().split('T')[0],
              description: parts[1] || 'Unknown Expense',
              amount: Number(parts[2]) || 0,
              method: parts[3] || 'CSV Import'
            })
            added++
          }
        }
        if (added > 0) toast(`${added} vouchers imported successfully!`, 'success')
        else toast('File me koi valid rows nahi mili', 'warn')
      } catch (err) {
        toast('Error reading CSV', 'error')
      }
      e.target.value = null
    }
    reader.readAsText(file)
  }

  const handleDelete = async (id) => {
    if (await confirm({ title: 'Delete Expense?', message: 'Kya aap is expense ko hamesha ke liye delete karna chahte hain?', confirmLabel: 'Delete' })) {
      remove(id)
      toast('Expense deleted', 'success')
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-12 pt-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight text-slate-800">
            <Receipt className="text-violet-500" size={28} /> Super Admin Vouchers
          </h1>
          <p className="mt-1 text-[13.5px] font-medium text-slate-500">Track your daily personal and office expenses.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input type="file" accept=".csv" ref={fileRef} className="hidden" onChange={handleFileUpload} />
          <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 rounded-2xl glass px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:text-violet-600">
            <Upload size={16} /> Import CSV
          </motion.button>
          <motion.button whileHover={{ scale: 1.02, y: -1 }} whileTap={{ scale: 0.95 }} onClick={() => setAdding(true)}
            className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg shadow-violet-500/25">
            <Plus size={16} strokeWidth={3} /> Add Expense
          </motion.button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="glass-strong glass-sheen depth-2 rounded-3xl p-6">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-slate-400">Total Spent</p>
          <p className="mt-2 text-3xl font-black text-slate-800">₹{formatINR(totalSpent)}</p>
        </div>
        <div className="glass-strong glass-sheen depth-2 rounded-3xl p-6">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-slate-400">Total Vouchers</p>
          <p className="mt-2 text-3xl font-black text-slate-800">{vouchers.length}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="glass flex flex-wrap items-center justify-between gap-2 rounded-2xl p-2">
        <div className="field flex flex-1 items-center gap-2 rounded-xl px-3 py-2 sm:max-w-xs">
          <Search size={16} className="text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search expenses..."
            className="w-full bg-transparent text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="field flex items-center gap-2 rounded-xl px-3 py-2">
            <Filter size={14} className="text-slate-400" />
            <select value={filterMethod} onChange={(e) => setFilterMethod(e.target.value)} className="bg-transparent text-[12px] font-bold text-slate-700 outline-none">
              <option>All</option>
              <option>Cash</option>
              <option>UPI</option>
              <option>NEFT</option>
              <option>IMPS</option>
              <option>RTGS</option>
              <option>Debit Card</option>
              <option>Credit Card</option>
              <option>CSV Import</option>
            </select>
          </div>
          <div className="field flex items-center gap-2 rounded-xl px-3 py-2">
            <Calendar size={14} className="text-slate-400" />
            <select value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="bg-transparent text-[12px] font-bold text-slate-700 outline-none">
              <option>All Time</option>
              <option>Today</option>
              <option>This Month</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="glass-strong glass-sheen depth-1 overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/40 bg-white/40 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4">Payment Method</th>
                <th className="px-6 py-4 text-right">Amount</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/20">
              <AnimatePresence>
                {filtered.map((v) => (
                  <motion.tr key={v.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="transition-colors hover:bg-white/40">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 font-bold text-slate-600"><Calendar size={14} className="text-violet-400" /> {v.date}</div>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-800">{v.description}</td>
                    <td className="px-6 py-4 font-semibold text-slate-500">
                      <div className="flex flex-col items-start gap-0.5">
                        <span className="rounded-lg bg-white/60 px-2 py-1 text-[11px] font-bold text-slate-700">{v.method}</span>
                        {v.bankDetails && (
                          <span className="text-[11px] font-medium text-slate-400">{v.bankDetails}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right font-black text-slate-800">₹{formatINR(v.amount)}</td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => handleDelete(v.id)} className="rounded-xl p-2 text-rose-500 hover:bg-rose-500/10 transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </motion.tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-16 text-center text-slate-500">
                      <FileText size={40} className="mx-auto mb-3 text-slate-300" />
                      <p className="font-bold">Koi expense nahi mila</p>
                    </td>
                  </tr>
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {adding && <AddVoucherModal onClose={() => setAdding(false)} onSave={(v) => { add(v); setAdding(false); toast('Expense added', 'success') }} />}
      </AnimatePresence>
    </div>
  )
}
