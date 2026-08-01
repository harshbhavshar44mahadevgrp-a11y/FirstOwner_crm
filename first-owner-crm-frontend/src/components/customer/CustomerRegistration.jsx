import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Search, Info, Link2, Check, MessageCircle, ExternalLink, ClipboardList, X,
} from 'lucide-react'
import RegistrationStats from './RegistrationStats'
import RegistrationTable from './RegistrationTable'
import { formatINR } from '../../lib/format'
import { openWhatsApp } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useCrmCollection } from '../../lib/useCrmCollection'
import {
  computeRegStats, SERVICE_PAGE_LINK, REG_STATUS_META, regMeta,
} from '../../data/customerRegistrations'

function DetailCell({ label, span, children }) {
  return (
    <div className={`rounded-xl border border-slate-200/70 bg-slate-50/60 px-4 py-3 ${span ? 'sm:col-span-2' : ''}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400">{label}</p>
      <div className="mt-1.5 text-[13px] font-bold text-slate-700">{children}</div>
    </div>
  )
}

function RegistrationDetail({ record, onClose }) {
  const r = record
  return (
    <AnimatePresence>
      {r && (
        <motion.div
          className="fixed inset-0 z-[90] grid place-items-center p-3 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <motion.div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 27 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
          >
            <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <ClipboardList size={19} />
                </div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight">Registration Form #{r.formNo}</h3>
                  <p className="text-[12px] font-medium text-white/75">First Owner</p>
                </div>
              </div>
              <motion.button whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors">
                <X size={18} />
              </motion.button>
            </div>
            <div className="scroll-area flex-1 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailCell label="Customer Name">{r.name}</DetailCell>
                <DetailCell label="Mobile">{r.mobile}</DetailCell>
                <DetailCell label="Email">{r.email || <span className="text-slate-400">-</span>}</DetailCell>
                <DetailCell label="Service Name">{r.service}</DetailCell>
                <DetailCell label="Service Date">{r.startDate}</DetailCell>
                <DetailCell label="No Of Persons">{r.persons}</DetailCell>
                <DetailCell label="Delivery Mode">{r.deliveryMode}</DetailCell>
                <DetailCell label="Package Amount">₹{formatINR(r.amount)}</DetailCell>
                <DetailCell label="Paid"><span className="text-emerald-600">₹{formatINR(r.paid)}</span></DetailCell>
                <DetailCell label="Pending">
                  <span className={r.pending > 0 ? 'text-rose-500' : 'text-slate-500'}>₹{formatINR(r.pending)}</span>
                </DetailCell>
                <DetailCell label="Submitted At">{r.submittedAt}</DetailCell>
                <DetailCell label="Status">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${regMeta(r.status).badge}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${regMeta(r.status).dot}`} />
                    {regMeta(r.status).label}
                  </span>
                </DetailCell>
              </div>
            </div>
            <div className="flex shrink-0 justify-end border-t border-white/50 bg-white/40 px-6 py-4">
              <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} onClick={onClose}
                className="rounded-2xl border border-slate-300/70 bg-white/60 px-6 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white transition-colors">
                Close
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default function CustomerRegistration({ onUseData }) {
  const { toast, confirm } = useCrmUI()
  // Server-backed: website ke service page se aayi registrations sab CRM users ko dikhein.
  const { rows, update } = useCrmCollection('customer_registrations')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [copied, setCopied] = useState(false)
  const [viewRow, setViewRow] = useState(null)

  const stats = useMemo(() => computeRegStats(rows), [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (statusFilter === 'approvalMaster') {
        if (r.status !== 'Sent For Approval' && r.status !== 'Pending Approval') return false
      } else if (statusFilter !== 'all' && r.status !== statusFilter) return false
      if (q && !(`${r.name} ${r.mobile} ${r.service} ${r.formNo}`.toLowerCase().includes(q))) return false
      return true
    })
  }, [rows, search, statusFilter])

  // Status change server par save hota hai — refresh ke baad bhi wahi rehta hai
  const setStatus = (id, status) => update(id, { status })

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(SERVICE_PAGE_LINK) } catch { /* clipboard blocked */ }
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
    toast('Service page link copied', 'success')
  }
  const shareWA = () =>
    openWhatsApp('', `Namaste! 🙏 First Owner ki service ke liye registration form yahan bharein:\n${SERVICE_PAGE_LINK}`)
  const openServicePage = () => window.open(SERVICE_PAGE_LINK, '_blank', 'noopener')

  const advance = async (r, to) => {
    try {
      await setStatus(r.id, to)
      toast(`${r.name} → ${REG_STATUS_META[to].label}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }
  const reject = async (r) => {
    try {
      await setStatus(r.id, 'Rejected')
      toast(`${r.name} → Order Rejected`, 'warn')
    } catch (e) { toast(e.message, 'error') }
  }
  const restore = async (r) => {
    try {
      await setStatus(r.id, 'Pending Approval')
      toast(`${r.name} restored → Pending Approval`, 'info')
    } catch (e) { toast(e.message, 'error') }
  }

  const del = async (r) => {
    const ok = await confirm({
      title: `Delete form #${r.formNo}?`,
      message: `${r.name} ki registration Deleted me chali jayegi (Restore kar sakte ho).`,
      confirmLabel: 'Delete',
    })
    if (ok) {
      try {
        await setStatus(r.id, 'Deleted')
        toast(`Form #${r.formNo} deleted`, 'success')
      } catch (e) { toast(e.message, 'error') }
    }
  }

  const useData = (r) => {
    onUseData?.(r)
    toast(`${r.name} Customer Master me add ho gaya`, 'success')
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Customer Registration</h3>
              <p className="mt-1 flex items-start gap-1.5 max-w-2xl text-[12.5px] font-medium text-slate-500">
                <Info size={14} className="mt-0.5 shrink-0 text-brand-500" />
                Share this service page link with customers. Customer service select karke registration form bhar sakta hai.
                Submitted forms yahan pehle aayenge — check karke Verified Data use karein.
              </p>
            </div>
            <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
              <Search size={17} className="text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Customer Registration…"
                className="w-44 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-56"
              />
            </div>
          </div>

          {/* Share buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
              onClick={copyLink}
              className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold transition-colors ${
                copied ? 'bg-emerald-500 text-white' : 'glass shine text-slate-600 hover:text-brand-600'
              }`}
            >
              {copied ? <Check size={15} /> : <Link2 size={15} />}
              {copied ? 'Copied!' : 'Copy Service Page Link'}
            </motion.button>
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
              onClick={shareWA}
              className="shine flex items-center gap-2 rounded-2xl bg-[#25d366] px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 8px 20px rgba(37,211,102,0.4)' }}
            >
              <MessageCircle size={15} /> Share on WhatsApp
            </motion.button>
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
              onClick={openServicePage}
              className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 26px rgba(44,98,65,0.4)' }}
            >
              <ExternalLink size={15} /> Open Service Page
            </motion.button>
          </div>

          {/* Shareable link */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500/8 to-accent-500/8 px-4 py-2.5">
            <span className="text-[11.5px] font-bold uppercase tracking-wide text-slate-500">Shareable Service Page Link:</span>
            <a href={SERVICE_PAGE_LINK} target="_blank" rel="noreferrer"
              className="inline-flex items-center gap-1 text-[12.5px] font-bold text-brand-600 hover:text-brand-700 hover:underline">
              Registration Link <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </div>

      {/* Stats (clickable filters) */}
      <RegistrationStats stats={stats} activeFilter={statusFilter} onFilter={setStatusFilter} />

      {/* Result count */}
      <div className="flex items-center gap-2 px-1 text-[12px] font-semibold text-slate-500">
        <span className="rounded-full bg-brand-500/12 px-2.5 py-0.5 text-brand-700">{filtered.length}</span>
        showing of {rows.length} forms
        {statusFilter !== 'all' && (
          <button onClick={() => setStatusFilter('all')} className="ml-1 font-bold text-brand-600 hover:underline">
            (clear filter)
          </button>
        )}
      </div>

      {/* Table */}
      <RegistrationTable
        items={filtered}
        onView={setViewRow}
        onAdvance={advance}
        onReject={reject}
        onDelete={del}
        onRestore={restore}
        onUseData={useData}
      />

      <RegistrationDetail record={viewRow} onClose={() => setViewRow(null)} />
    </div>
  )
}
