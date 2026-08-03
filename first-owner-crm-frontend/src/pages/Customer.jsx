import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Search, UserPlus, UserRound, Info, GitMerge, Construction, Download,
  User, Phone, MapPin, CalendarDays, Tag, UserCheck, Wallet, X, MessageCircle,
} from 'lucide-react'
import CustomerTabs from '../components/customer/CustomerTabs'
import CustomerSummary from '../components/customer/CustomerSummary'
import CustomerFilters from '../components/customer/CustomerFilters'
import CustomerTable from '../components/customer/CustomerTable'
import CustomerDetailModal from '../components/customer/CustomerDetailModal'
import CustomerRegistration from '../components/customer/CustomerRegistration'
import DuplicateMerge from '../components/customer/DuplicateMerge'
import FormModal from '../components/ui/FormModal'
import { customers as seed, CUSTOMER_STATUS, CUSTOMER_TYPES } from '../data/customers'
import { useCrmCollection } from '../lib/useCrmCollection'
import { formatINR } from '../lib/format'
import { exportCSV, openWhatsApp } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

/* Editable schema for Add / Edit customer */
const CUSTOMER_FIELDS = [
  { key: 'name', label: 'Customer Name', icon: User },
  { key: 'mobile', label: 'Mobile', type: 'tel', icon: Phone },
  { key: 'type', label: 'Customer Type', type: 'select', options: CUSTOMER_TYPES, icon: Tag },
  { key: 'status', label: 'Status', type: 'select', options: CUSTOMER_STATUS, icon: UserCheck },
  { key: 'lastService', label: 'Last Service / Location', icon: MapPin, full: true },
  { key: 'lastOrderDate', label: 'Last Service Date', type: 'date', icon: CalendarDays },
  { key: 'orders', label: 'Total Orders', type: 'number' },
  { key: 'persons', label: 'Total Persons / Qty', type: 'number' },
  { key: 'business', label: 'Total Business', type: 'number', icon: Wallet },
  { key: 'paid', label: 'Total Paid', type: 'number' },
]

const EXPORT_COLS = [
  { key: 'name', label: 'Customer Name' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'type', label: 'Type' },
  { key: 'orders', label: 'Total Orders' },
  { key: 'persons', label: 'Total Persons / Qty' },
  { key: 'business', label: 'Total Business' },
  { key: 'paid', label: 'Total Paid' },
  { key: 'pending', label: 'Total Pending' },
  { key: 'lastService', label: 'Last Location' },
  { key: 'lastOrderDate', label: 'Last Service Date' },
  { key: 'status', label: 'Status' },
  { key: 'collection', label: 'Collection' },
]

/* Recompute derived fields (pending + collection) from paid/business */
const collOf = (paid, pending) => (pending === 0 ? 'Cleared' : paid === 0 ? 'Pending' : 'Partial')
const withDerived = (c) => {
  const business = Number(c.business) || 0
  const paid = Number(c.paid) || 0
  const pending = business - paid
  return {
    ...c,
    orders: Number(c.orders) || 0,
    persons: Number(c.persons) || 0,
    business,
    paid,
    pending,
    collection: collOf(paid, pending),
  }
}

/* ---- View detail modal (glass / gradient, matches app style) ---- */
function Field({ label, children, full }) {
  return (
    <div className={`rounded-2xl border border-brand-100/70 bg-brand-50/40 px-4 py-3 ${full ? 'sm:col-span-2' : ''}`}>
      <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-brand-700/70">{label}</p>
      <div className="mt-1.5 text-[14px] font-bold text-slate-800">{children}</div>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-white/15 px-4 py-2.5 text-center ring-1 ring-white/25 backdrop-blur">
      <p className="text-[10px] font-bold uppercase tracking-wide text-white/70">{label}</p>
      <p className="mt-1 whitespace-nowrap text-[14px] font-extrabold text-white">{value}</p>
    </div>
  )
}

function CustomerDetails({ c, onClose }) {
  return (
    <AnimatePresence>
      {c && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-start justify-center p-3 sm:p-6"
        >
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />

          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Top bar */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/50 bg-white/70 px-6 py-4 backdrop-blur">
              <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Customer Details</h3>
              <button
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 transition-colors hover:bg-slate-500/10 hover:text-slate-600"
              >
                <X size={17} />
              </button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="space-y-5">
                {/* Banner */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-accent-500 p-5 sm:p-6 shadow-lg"
                >
                  <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-accent-400/25 blur-3xl" />
                  <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">{c.type} · {c.status}</p>
                      <h2 className="mt-1 truncate text-[26px] font-extrabold leading-tight text-white">{c.name}</h2>
                      <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-white/80">
                        <Phone size={13} className="text-white/60" />
                        <span className="tnum">{c.mobile}</span>
                        <span className="text-white/40">·</span>
                        <span className="truncate">{c.lastService}</span>
                      </p>
                    </div>
                    <div className="grid shrink-0 grid-cols-3 gap-2.5">
                      <Stat label="Orders" value={c.orders} />
                      <Stat label="Persons" value={c.persons} />
                      <Stat label="Business" value={`₹${formatINR(c.business)}`} />
                    </div>
                  </div>
                </motion.div>

                {/* Payment */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Field label="Total Business">₹{formatINR(c.business)}</Field>
                  <Field label="Total Paid"><span className="text-emerald-600">₹{formatINR(c.paid)}</span></Field>
                  <Field label="Total Pending">
                    <span className={c.pending > 0 ? 'text-rose-500' : 'text-slate-500'}>₹{formatINR(c.pending)}</span>
                  </Field>
                  <Field label="Collection Status">{c.collection}</Field>
                </div>

                {/* Profile */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Field label="Customer Type">{c.type}</Field>
                  <Field label="Status">{c.status}</Field>
                  <Field label="Last Service / Requirement" full>{c.lastService}</Field>
                  <Field label="Last Service Date"><span className="tnum">{c.lastOrderDate}</span></Field>
                  <Field label="Total Leads">{c.leads ?? '—'}</Field>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 justify-end gap-3 border-t border-white/50 bg-white/70 px-6 py-3.5 backdrop-blur">
              <motion.button
                whileHover={{ y: -2, scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => openWhatsApp(c.mobile, `Namaste ${c.name}! 🙏\nFirst Owner ki taraf se aapko dhanyavaad. Aane wali orders ke liye humse jude rahein.`)}
                className="shine flex items-center gap-2 rounded-2xl bg-[#25d366] px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
                style={{ boxShadow: '0 10px 26px rgba(37,211,102,0.4)' }}
              >
                <MessageCircle size={16} /> WhatsApp
              </motion.button>
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="glass rounded-2xl px-6 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors"
              >
                Close
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function MergePlaceholder({ onTry }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="grid place-items-center"
    >
      <div className="glass-strong glass-sheen depth-2 flex w-full max-w-xl flex-col items-center rounded-3xl px-8 py-16 text-center">
        <div className="mb-5 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <GitMerge size={30} strokeWidth={2} />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-800">Duplicate Merge</h2>
        <p className="mt-2 max-w-md text-[14px] font-medium text-slate-500">
          Duplicate customers ko detect karke merge karne ka tool. Iska photo/details bhej do —
          kaunse fields match karne hain aur merge kaise ho — main isi 3D style me bana dunga. 🚀
        </p>
        <motion.button
          whileHover={{ y: -2, scale: 1.03 }}
          whileTap={{ scale: 0.95 }}
          onClick={onTry}
          className="mt-6 shine inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-6 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
          style={{ boxShadow: '0 10px 26px rgba(44,98,65,0.4)' }}
        >
          <GitMerge size={16} /> Try Merge Tool
        </motion.button>
        <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-500/12 px-4 py-1.5 text-[12.5px] font-bold text-amber-700">
          <Construction size={14} /> Coming soon
        </span>
      </div>
    </motion.div>
  )
}

export default function Customer({ onNavigate }) {
  const { toast, confirm, setExporter } = useCrmUI()
  const [tab, setTab] = useState('master')
  const [search, setSearch] = useState('')
  // Server-backed: customer master shared across every CRM user.
  const { rows, loading: rowsLoading, error: rowsError, add, update, remove } =
    useCrmCollection('customers', seed)
  const { rows: staffRows } = useCrmCollection('staff', [])
  const [addOpen, setAddOpen] = useState(false)
  const [editCust, setEditCust] = useState(null)
  const [viewCust, setViewCust] = useState(null)
  const [filters, setFilters] = useState({
    fromDate: '', toDate: '', dest: '', status: '', type: '', employee: '', collection: '',
  })

  const dests = useMemo(() => [...new Set(rows.map((c) => c.lastService))].sort(), [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((c) => {
      if (c.status === 'Merged') return false // merged duplicates stay in data but hidden from master
      if (q && !(`${c.name} ${c.mobile} ${c.lastService}`.toLowerCase().includes(q))) return false
      if (filters.fromDate && c.lastOrderDate < filters.fromDate) return false
      if (filters.toDate && c.lastOrderDate > filters.toDate) return false
      if (filters.dest && c.lastService !== filters.dest) return false
      if (filters.status && c.status !== filters.status) return false
      if (filters.type && c.type !== filters.type) return false
      if (filters.employee) {
        const emp = filters.employee.toLowerCase()
        const matchStr = `${c.assignedTo || ''} ${c.leadBy || ''} ${c.handler || ''} ${c.employee || ''} ${c.assignedEmployee || ''} ${c.name || ''}`.toLowerCase()
        if (!matchStr.includes(emp)) return false
      }
      if (filters.collection && c.collection !== filters.collection) return false
      return true
    })
  }, [rows, search, filters])

  const totals = useMemo(
    () => ({
      count: filtered.length,
      business: filtered.reduce((s, c) => s + c.business, 0),
      paid: filtered.reduce((s, c) => s + c.paid, 0),
      pending: filtered.reduce((s, c) => s + c.pending, 0),
    }),
    [filtered]
  )

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-customers', filtered, EXPORT_COLS))
  }, [filtered, setExporter])

  const handleAdd = async (v) => {
    try {
      const { id: _drop, ...row } = withDerived({
        leads: null,
        ...v,
        status: v.status || 'New',
        type: v.type || 'Individual',
      })
      await add(row)
      setAddOpen(false)
      toast('Customer add ho gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleEditSave = async (v) => {
    try {
      const { id: _drop, ...patch } = withDerived({ ...editCust, ...v })
      await update(editCust.id, patch)
      setEditCust(null)
      toast('Customer update ho gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  // Merge duplicates: update the kept record, then mark the others as merged.
  const handleMerge = async (keptId, keptPatch, mergedIds) => {
    await update(keptId, keptPatch)
    for (const mid of mergedIds) {
      await update(mid, { status: 'Merged', mergedInto: keptId })
    }
  }

  const handleDelete = async (c) => {
    const ok = await confirm({
      title: `Delete "${c.name}"?`,
      message: 'Ye record permanently hat jayega.',
      confirmLabel: 'Delete',
    })
    if (ok) {
      try {
        await remove(c.id)
        toast(`${c.name} deleted`, 'success')
      } catch (e) { toast(e.message, 'error') }
    }
  }

  const handleExport = () => {
    const ok = exportCSV('first-owner-customers', filtered, EXPORT_COLS)
    toast(
      ok === false ? 'Export ke liye koi data nahi' : 'CSV download ho gaya',
      ok === false ? 'warn' : 'success'
    )
  }

  /* "Use Verified Data" from a registration form → add into Customer Master */
  const handleUseRegistration = async (r) => {
    const { id: _drop, ...row } = withDerived({
      name: r.name,
      mobile: r.mobile,
      type: 'Individual',
      status: 'New',
      lastService: r.service,
      lastOrderDate: r.startDate,
      orders: 1,
      persons: r.persons,
      business: r.amount,
      paid: r.paid,
      leads: null,
    })
    try { await add(row); toast('Customer master me add ho gaya', 'success') }
    catch (e) { toast(e.message, 'error') }
  }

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
        className="flex items-center gap-3 pt-1"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <UserRound size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Clients &amp; <span className="text-gradient">Accounts</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            Client Master and duplicate merge in one workspace
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <CustomerTabs active={tab} setActive={setTab} onNavigate={onNavigate} />

      <motion.div
        key={tab}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      >
        {tab === 'master' ? (
          <div className="space-y-5">
            {rowsLoading && (
              <div className="rounded-2xl bg-brand-500/8 px-4 py-3 text-[13px] font-medium text-brand-700">
                Customers server se load ho rahe hain…
              </div>
            )}
            {rowsError && (
              <div className="rounded-2xl bg-rose-500/8 px-4 py-3 text-[13px] font-medium text-rose-600">{rowsError}</div>
            )}
            {/* Toolbar */}
            <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Customer Master</h3>
                  <p className="mt-1 flex items-start gap-1.5 max-w-2xl text-[12.5px] font-medium text-slate-500">
                    <Info size={14} className="mt-0.5 shrink-0 text-brand-500" />
                    Customer Master shows customers connected with Order Master. View record to see
                    order status, payment history, total business, received and pending collection.
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
                    <Search size={17} className="text-slate-400" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search Customer Master…"
                      className="w-44 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-52"
                    />
                  </div>
                  <motion.button
                    whileHover={{ y: -2, scale: 1.02 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleExport}
                    className="glass shine flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
                  >
                    <Download size={16} />
                    Export
                  </motion.button>
                  <motion.button
                    whileHover={{ y: -2, scale: 1.02 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setAddOpen(true)}
                    className="shine flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
                    style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
                  >
                    <UserPlus size={17} strokeWidth={2.4} />
                    Add Customer
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Summary */}
            <CustomerSummary totals={totals} />

            {/* Filters */}
            <CustomerFilters
              filters={filters}
              setFilters={setFilters}
              dests={dests}
              staff={staffRows || []}
              shown={filtered.length}
              total={rows.length}
            />

            {/* Table */}
            <CustomerTable
              items={filtered}
              onView={(c) => setViewCust(c)}
              onEdit={(c) => setEditCust(c)}
              onDelete={handleDelete}
            />
          </div>
        ) : tab === 'registration' ? (
          <CustomerRegistration onUseData={handleUseRegistration} />
        ) : (
          <DuplicateMerge rows={rows} onMerge={handleMerge} />
        )}
      </motion.div>

      {/* View details — full screenshot-matching modal */}
      <CustomerDetailModal customer={viewCust} onClose={() => setViewCust(null)} />

      {/* Add customer */}
      <FormModal
        open={addOpen}
        title="Add New Customer"
        subtitle="Create a new customer record"
        fields={CUSTOMER_FIELDS}
        initial={{ type: 'Individual', status: 'New', orders: 0, persons: 0, business: 0, paid: 0 }}
        saveLabel="Add Customer"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />

      {/* Edit customer */}
      <FormModal
        open={!!editCust}
        title={`Edit Customer — ${editCust?.name || ''}`}
        subtitle="Update customer details"
        fields={CUSTOMER_FIELDS}
        initial={editCust || {}}
        saveLabel="Save Changes"
        onSave={handleEditSave}
        onClose={() => setEditCust(null)}
      />
    </motion.div>
  )
}
