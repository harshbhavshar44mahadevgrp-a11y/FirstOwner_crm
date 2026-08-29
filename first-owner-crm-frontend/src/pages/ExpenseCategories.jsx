import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Wallet, Search, Plus, RefreshCw, Download, Info, AlertTriangle, Trash2, X } from 'lucide-react'
import ExpenseSummary from '../components/expense/ExpenseSummary'
import ExpenseCategoryTable from '../components/expense/ExpenseCategoryTable'
import ExpenseCategoryModal from '../components/expense/ExpenseCategoryModal'
import { expenseCategories as seed, MAIN_META } from '../data/expenseCategories'
import { useCrmCollection } from '../lib/useCrmCollection'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const EXPORT_COLS = [
  { key: 'main', label: 'Main Category' },
  { key: 'sub', label: 'Sub Category' },
  { key: 'status', label: 'Status' },
  { key: 'note', label: 'Note' },
]

function ConfirmDelete({ record, onCancel, onConfirm }) {
  return (
    <AnimatePresence>
      {record && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={onCancel}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="glass-strong glass-sheen depth-3 relative z-10 w-full max-w-sm overflow-hidden rounded-3xl p-6 text-center"
          >
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-3xl bg-gradient-to-br from-rose-500 to-red-500 text-white shadow-lg">
              <AlertTriangle size={26} />
            </div>
            <h3 className="text-[17px] font-extrabold tracking-tight text-slate-800">Delete this category?</h3>
            <p className="mt-1.5 text-[13px] font-medium text-slate-500">
              <span className="font-bold text-slate-700">{record.main}</span> ›{' '}
              <span className="font-bold text-slate-700">{record.sub}</span> master list se hat jayegi.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <motion.button
                whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
                onClick={onCancel}
                className="flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors"
              >
                <X size={15} /> Cancel
              </motion.button>
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
                onClick={onConfirm}
                className="shine flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-500 to-red-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
                style={{ boxShadow: '0 10px 26px rgba(244,63,94,0.4)' }}
              >
                <Trash2 size={15} /> Delete
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function FilterChip({ label, count, active, color, onClick }) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-bold transition-all ${
        active ? 'bg-gradient-to-r from-brand-600 to-accent-500 text-white shadow-md' : 'glass text-slate-600 hover:text-brand-600'
      }`}
    >
      {color && !active && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
      {label}
      <span className={`rounded-full px-1.5 text-[11px] font-extrabold ${active ? 'bg-white/25 text-white' : 'bg-brand-500/12 text-brand-700'}`}>{count}</span>
    </motion.button>
  )
}

export default function ExpenseCategories() {
  const { toast, setExporter } = useCrmUI()
  // Server-backed: expense category master saare CRM users me ek jaisa rehta hai.
  const { rows: list, add, update, remove, reload } = useCrmCollection('expense_categories', seed, undefined, { seedIfEmpty: true })
  const [search, setSearch] = useState('')
  const [mainFilter, setMainFilter] = useState('all')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [modal, setModal] = useState({ open: false, mode: 'add', record: null })
  const [confirm, setConfirm] = useState(null)

  const mains = useMemo(() => [...new Set(list.map((c) => c.main))].sort(), [list])
  const mainCounts = useMemo(() => {
    const m = {}
    list.forEach((c) => { m[c.main] = (m[c.main] || 0) + 1 })
    return m
  }, [list])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return list.filter((c) => {
      if (mainFilter !== 'all' && c.main !== mainFilter) return false
      if (q && !`${c.main} ${c.sub} ${c.note || ''} ${c.status}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [list, search, mainFilter])

  const totals = useMemo(
    () => ({
      main: new Set(list.map((c) => c.main)).size,
      sub: list.length,
      active: list.filter((c) => c.status === 'Active').length,
      inactive: list.filter((c) => c.status === 'Inactive').length,
    }),
    [list]
  )

  const handleRefresh = () => {
    setRefreshing(true)
    setRefreshKey((k) => k + 1)
    reload()
    setTimeout(() => setRefreshing(false), 900)
    toast('Categories refreshed', 'info')
  }

  const openAdd = () => setModal({ open: true, mode: 'add', record: null })
  const openView = (record) => setModal({ open: true, mode: 'view', record })
  const openEdit = (record) => setModal({ open: true, mode: 'edit', record })
  const closeModal = () => setModal((m) => ({ ...m, open: false }))

  const handleSave = async (data) => {
    try {
      if (modal.mode === 'edit' && modal.record) {
        await update(modal.record.id, data)
        toast('Category update ho gayi', 'success')
      } else {
        await add(data)
        toast('Nayi category add ho gayi', 'success')
      }
      closeModal()
    } catch (e) { toast(e.message, 'error') }
  }

  const toggleStatus = async (id) => {
    const row = list.find((c) => c.id === id)
    if (!row) return
    const status = row.status === 'Active' ? 'Inactive' : 'Active'
    try {
      await update(id, { status })
      toast(`${row.sub} → ${status}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const confirmDelete = async () => {
    const row = confirm
    setConfirm(null)
    try {
      await remove(row.id)
      toast(`${row.sub} deleted`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const doExport = () => exportCSV('first-owner-expense-categories', filtered, EXPORT_COLS)

  const handleExport = () => {
    const ok = doExport()
    toast(ok === false ? 'Export ke liye koi data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success')
  }

  useEffect(() => {
    setExporter(() => doExport())
  }, [filtered, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 px-6 pb-12"
    >
      {/* Heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <Wallet size={23} strokeWidth={2.1} />
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              <span className="text-gradient">Expense Categories</span>
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Add main and sub expense categories for IT &amp; digital marketing accounting
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={handleRefresh}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.94 }} whileHover={{ y: -1 }}
            onClick={handleExport}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 28px rgba(44,98,65,0.4)' }}
          >
            <Download size={15} />
            Export CSV
          </motion.button>
        </div>
      </motion.div>

      {/* Summary */}
      <ExpenseSummary totals={totals} />

      {/* Toolbar */}
      <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Expense Categories</h3>
            <p className="mt-1 flex items-start gap-1.5 max-w-2xl text-[12.5px] font-medium text-slate-500">
              <Info size={14} className="mt-0.5 shrink-0 text-brand-500" />
              Admin can add Main Expense Category and Sub Expense Category. Expense forms across the CRM use this master list.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
              <Search size={17} className="text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Expense Categories…"
                className="w-44 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-56"
              />
            </div>
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={openAdd}
              className="shine flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
            >
              <Plus size={17} strokeWidth={2.6} />
              Add
            </motion.button>
          </div>
        </div>
      </div>

      {/* Main-category filter chips — pick a group instead of scrolling all */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterChip label="All" count={list.length} active={mainFilter === 'all'} onClick={() => setMainFilter('all')} />
        {mains.map((m) => (
          <FilterChip
            key={m}
            label={m}
            count={mainCounts[m] || 0}
            active={mainFilter === m}
            color={MAIN_META[m]?.text}
            onClick={() => setMainFilter(m)}
          />
        ))}
      </div>

      {/* Result count */}
      <div className="flex items-center gap-2 px-1 text-[12px] font-semibold text-slate-500">
        <span className="rounded-full bg-brand-500/12 px-2.5 py-0.5 text-brand-700">{filtered.length}</span>
        showing of {list.length} categories
        {mainFilter !== 'all' && (
          <button onClick={() => setMainFilter('all')} className="ml-1 font-bold text-brand-600 hover:underline">
            (clear group)
          </button>
        )}
      </div>

      {/* Table */}
      <ExpenseCategoryTable
        key={refreshKey}
        items={filtered}
        onView={openView}
        onEdit={openEdit}
        onDelete={setConfirm}
        onToggle={toggleStatus}
      />

      <ExpenseCategoryModal
        open={modal.open}
        mode={modal.mode}
        record={modal.record}
        mains={mains}
        onClose={closeModal}
        onSave={handleSave}
      />

      <ConfirmDelete
        record={confirm}
        onCancel={() => setConfirm(null)}
        onConfirm={confirmDelete}
      />
    </motion.div>
  )
}
