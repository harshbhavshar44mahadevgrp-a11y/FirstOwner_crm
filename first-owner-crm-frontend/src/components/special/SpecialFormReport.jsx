import { useState, useMemo } from 'react'
import { motion } from 'motion/react'
import { Search, SlidersHorizontal, RotateCcw, Inbox } from 'lucide-react'
import BaseSelect from '../ui/Select'
import { FORM_TYPES } from '../../data/specialGroups'
import { REPORT_STATUS, REPORT_AADHAAR } from '../../data/specialFormReport'
import { useCrmCollection } from '../../lib/useCrmCollection'

const COLS =
  'grid-cols-[1.5fr_0.8fr_1.3fr_1.5fr_0.9fr_1.2fr_1fr_1.5fr_0.85fr_0.85fr_0.85fr_0.9fr_1fr]'

const formTypeStyle = {
  School:    'bg-sky-500/12 text-sky-600',
  Corporate: 'bg-indigo-500/12 text-indigo-600',
  Society:   'bg-emerald-500/12 text-emerald-600',
  Group:     'bg-violet-500/12 text-violet-600',
  General:   'bg-amber-500/12 text-amber-600',
}
const statusStyle = {
  Submitted: 'bg-sky-500/12 text-sky-600 ring-sky-500/30',
  Verified:  'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  Approved:  'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  Rejected:  'bg-rose-500/12 text-rose-600 ring-rose-500/30',
  Pending:   'bg-amber-500/12 text-amber-600 ring-amber-500/30',
}
const aadhaarStyle = {
  Verified: 'bg-emerald-500/12 text-emerald-600',
  Pending: 'bg-amber-500/12 text-amber-600',
  'Not Uploaded': 'bg-slate-400/15 text-slate-500',
}

const dash = (v) => (v ? v : <span className="text-slate-300">-</span>)

function FField({ label, children }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-bold text-slate-500">{label}</label>
      {children}
    </div>
  )
}
function Select({ value, onChange, options, allLabel = 'All' }) {
  return (
    <BaseSelect
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="field rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-700"
    >
      <option value="">{allLabel}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </BaseSelect>
  )
}
function DateInput({ value, onChange }) {
  return (
    <div className="field rounded-xl px-3 py-2">
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none"
      />
    </div>
  )
}

const EMPTY = { fromDate: '', toDate: '', formType: '', org: '', service: '', startDate: '', status: '', aadhaar: '' }

function Row({ r, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.015, 0.25), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -2 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_14px_36px_rgba(46,54,36,0.12)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        <span className="tnum truncate text-[12px] font-bold text-brand-700" title={r.submissionNo}>{r.submissionNo}</span>
        <span><span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${formTypeStyle[r.formType] || 'bg-slate-400/12 text-slate-600'}`}>{r.formType}</span></span>
        <span className="truncate text-[12.5px] font-semibold text-slate-700" title={r.org}>{r.org}</span>
        <span className="truncate text-[12.5px] font-semibold text-slate-600" title={r.service}>{r.service}</span>
        <span className="tnum text-[12px] font-semibold text-slate-500">{r.startDate}</span>
        <span className="truncate text-[12.5px] font-bold text-slate-800" title={r.participant}>{r.participant}</span>
        <span className="tnum text-[12px] font-semibold text-slate-600">{r.mobile}</span>
        <span className="truncate text-[12px] font-medium text-slate-500" title={r.email}>{dash(r.email)}</span>
        <span className="text-[12px] font-medium text-slate-500">{dash(r.participantType)}</span>
        <span className="text-[12px] font-medium text-slate-500">{dash(r.designation)}</span>
        <span className="text-[12px] font-medium text-slate-500">{dash(r.department)}</span>
        <span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${statusStyle[r.status]}`}>{r.status}</span></span>
        <span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${aadhaarStyle[r.aadhaar]}`}>{r.aadhaar}</span></span>
      </div>
    </motion.div>
  )
}

export default function SpecialFormReport() {
  // Server-backed: har CRM user ko wahi submissions dikhein.
  const { rows: seed } = useCrmCollection('special_submissions')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(EMPTY)
  const set = (k) => (v) => setFilters((f) => ({ ...f, [k]: v }))

  const orgs = useMemo(() => [...new Set(seed.map((r) => r.org))].sort(), [seed])
  const services = useMemo(() => [...new Set(seed.map((r) => r.service))].sort(), [seed])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return seed.filter((r) => {
      if (q && !(`${r.submissionNo} ${r.participant} ${r.mobile} ${r.org} ${r.service} ${r.email}`.toLowerCase().includes(q))) return false
      const day = (r.submitDate || '').slice(0, 10)
      if (filters.fromDate && day < filters.fromDate) return false
      if (filters.toDate && day > filters.toDate) return false
      if (filters.formType && r.formType !== filters.formType) return false
      if (filters.org && r.org !== filters.org) return false
      if (filters.service && r.service !== filters.service) return false
      if (filters.startDate && r.startDate !== filters.startDate) return false
      if (filters.status && r.status !== filters.status) return false
      if (filters.aadhaar && r.aadhaar !== filters.aadhaar) return false
      return true
    })
  }, [seed, search, filters])

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Special Form Report</h3>
            <p className="mt-1 max-w-2xl text-[12.5px] font-medium text-slate-500">
              All Company, School, Society, Group and General Customer submissions in one separate report view.
              General entries show the client-selected service and start date.
            </p>
          </div>
          <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
            <Search size={17} className="text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Special Form Report"
              className="w-48 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-60"
            />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="flex items-center gap-2 text-[14px] font-extrabold tracking-tight text-slate-700">
            <SlidersHorizontal size={15} className="text-brand-500" /> Filters
          </h4>
          <span className="rounded-full bg-brand-500/12 px-3 py-1 text-[12px] font-bold text-brand-700">
            Showing {filtered.length} of {seed.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <FField label="Submit From Date"><DateInput value={filters.fromDate} onChange={set('fromDate')} /></FField>
          <FField label="Submit To Date"><DateInput value={filters.toDate} onChange={set('toDate')} /></FField>
          <FField label="Form Type"><Select value={filters.formType} onChange={set('formType')} options={FORM_TYPES} /></FField>
          <FField label="Organization"><Select value={filters.org} onChange={set('org')} options={orgs} /></FField>
          <FField label="Service / Requirement"><Select value={filters.service} onChange={set('service')} options={services} /></FField>
          <FField label="Start Date"><DateInput value={filters.startDate} onChange={set('startDate')} /></FField>
          <FField label="Status"><Select value={filters.status} onChange={set('status')} options={REPORT_STATUS} /></FField>
          <FField label="Aadhaar Status"><Select value={filters.aadhaar} onChange={set('aadhaar')} options={REPORT_AADHAAR} /></FField>
          <div className="flex items-end">
            <motion.button
              whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
              onClick={() => { setFilters(EMPTY); setSearch('') }}
              className="glass shine flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
            >
              <RotateCcw size={14} /> Clear Filter
            </motion.button>
          </div>
        </div>
      </div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
      >
        <div className="scroll-area overflow-x-auto">
          <div className="min-w-[1960px]">
            <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
              <span>Submission No</span>
              <span>Form Type</span>
              <span>Organization</span>
              <span>Service / Project Name</span>
              <span>Start Date</span>
              <span>Participant Name</span>
              <span>Mobile</span>
              <span>Email</span>
              <span>Participant Type</span>
              <span>Designation</span>
              <span>Department</span>
              <span>Status</span>
              <span>Aadhaar</span>
            </div>

            <div className="space-y-1.5 p-2.5">
              {filtered.length > 0 ? (
                filtered.map((r, i) => <Row key={r.id} r={r} index={i} />)
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-3 py-16 text-center"
                >
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                    <Inbox size={30} />
                  </div>
                  <p className="text-[15px] font-bold text-slate-600">No submissions match these filters</p>
                  <p className="text-[13px] text-slate-400">Clear the filters to see all submissions.</p>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
