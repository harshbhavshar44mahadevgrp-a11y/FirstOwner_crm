import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Search, Plus, Layers, Workflow, Construction,
  FileType2, Building2, MapPin, CalendarDays, Flag, UserRound, Hash,
} from 'lucide-react'
import { useCrmCollection } from '../lib/useCrmCollection'
import SpecialTabs from '../components/special/SpecialTabs'
import SpecialFilters from '../components/special/SpecialFilters'
import SpecialTable from '../components/special/SpecialTable'
import SpecialFormDetails from '../components/special/SpecialFormDetails'
import SpecialFormReport from '../components/special/SpecialFormReport'
import InvoiceMaster from '../components/special/InvoiceMaster'
import { useAuth } from '../context/Auth'
import FormModal from '../components/ui/FormModal'
import {
  specialForms as seed, SPECIAL_TABS, FORM_TYPES, SPECIAL_STATUS, SELF_DECLARATION,
} from '../data/specialGroups'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

const SPECIAL_FIELDS = [
  { key: 'formType', label: 'Form Type', type: 'select', options: FORM_TYPES, icon: FileType2 },
  { key: 'org', label: 'Organization / Company', icon: Building2 },
  { key: 'service', label: 'Service / Project Name', icon: MapPin },
  { key: 'startDate', label: 'Start Date', type: 'date', icon: CalendarDays },
  { key: 'permissionLimit', label: 'Form Permission Limit', type: 'number', icon: Hash },
  { key: 'validityDate', label: 'Validity Date', type: 'date', icon: CalendarDays },
  { key: 'status', label: 'Status', type: 'select', options: SPECIAL_STATUS, icon: Flag },
  { key: 'createdBy', label: 'Created By', icon: UserRound },
  { key: 'notes', label: 'Notes', type: 'textarea', full: true },
]

const EXPORT_COLS = [
  { key: 'formType', label: 'Form Type' },
  { key: 'org', label: 'Organization / Company' },
  { key: 'service', label: 'Service / Project Name' },
  { key: 'startDate', label: 'Start Date' },
  { key: 'filled', label: 'Filled Forms', value: (r) => r.filled ?? 0 },
  { key: 'permissionLimit', label: 'Permission Limit' },
  { key: 'status', label: 'Status' },
  { key: 'createdBy', label: 'Created By' },
  { key: 'createdAt', label: 'Created At' },
  { key: 'validityDate', label: 'Validity Date' },
  { key: 'lastSubmission', label: 'Last Submission' },
]

const nowStamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ') + ':00'
const randToken = () =>
  Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
const slugify = (s) =>
  (s || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function TabPlaceholder({ tabId }) {
  const tab = SPECIAL_TABS.find((t) => t.id === tabId)
  const Icon = tab?.icon || Construction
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
          <Icon size={30} strokeWidth={2} />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-800">{tab?.label}</h2>
        <p className="mt-2 max-w-md text-[14px] font-medium text-slate-500">
          Yeh tab ready hai. Iska photo/details bhej do — kaunse columns aur actions chahiye —
          main isi 3D animated style me bana dunga. 🚀
        </p>
        <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-500/12 px-4 py-1.5 text-[12.5px] font-bold text-amber-700">
          <Construction size={14} /> Coming soon
        </span>
      </div>
    </motion.div>
  )
}

export default function SpecialGroup() {
  const { toast, setExporter } = useCrmUI()
  // Server-backed: special group forms shared across every CRM user.
  const { rows, add, update } = useCrmCollection('special_groups', seed)
  const { filterTabs } = useAuth()
  // Employee ko sirf Invoice Master khula hai; Special Form aur uski report
  // purane CRM me bhi super-admin ke liye hi thi.
  const tabs = useMemo(() => filterTabs('special-group', SPECIAL_TABS), [filterTabs])
  const [tabRaw, setTab] = useState('form')
  const tab = tabs.some((t) => t.id === tabRaw) ? tabRaw : (tabs[0]?.id || 'form')
  const [search, setSearch] = useState('')
  const [viewRow, setViewRow] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [editRow, setEditRow] = useState(null)
  const [filters, setFilters] = useState({
    formType: '', service: '', org: '', startDate: '', status: '',
  })

  const services = useMemo(() => [...new Set(rows.map((r) => r.service))].sort(), [rows])
  const orgs = useMemo(() => [...new Set(rows.map((r) => r.org))].sort(), [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (q && !(`${r.org} ${r.service} ${r.createdBy} ${r.formType}`.toLowerCase().includes(q))) return false
      if (filters.formType && r.formType !== filters.formType) return false
      if (filters.service && r.service !== filters.service) return false
      if (filters.org && r.org !== filters.org) return false
      if (filters.startDate && r.startDate !== filters.startDate) return false
      if (filters.status && r.status !== filters.status) return false
      return true
    })
  }, [rows, search, filters])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-special-forms', filtered, EXPORT_COLS))
  }, [filtered, setExporter])

  const handleCreate = async (v) => {
    const stamp = nowStamp()
    const token = randToken()
    try {
      // The server assigns the id, so the share link is stamped in right after.
      const created = await add({
        formType: v.formType || 'General',
        org: v.org || '',
        service: v.service || '',
        serviceId: 0,
        startDate: v.startDate || '',
        token,
        filled: null,
        permissionLimit: Number(v.permissionLimit) || 0,
        lastSubmission: null,
        status: v.status || 'Active',
        notes: v.notes || '',
        selfDeclaration: SELF_DECLARATION,
        createdBy: v.createdBy || 'You',
        formCreatedAt: stamp,
        validityDate: v.validityDate || '',
      })
      await update(created.id, {
        refId: created.id,
        link: `https://firstowner.crm/f/${slugify(v.org)}-${created.id}`,
      })
      setCreateOpen(false)
      toast('Special form ban gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleEditSave = async (v) => {
    try {
      await update(editRow.id, {
        ...v,
        permissionLimit: Number(v.permissionLimit) || editRow.permissionLimit,
        updatedAt: nowStamp(),
      })
      setEditRow(null)
      toast('Special form update ho gaya', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleReport = (r) => {
    setTab('report')
    toast(`${r.org} report • ${r.filled ?? 0}/${r.permissionLimit} forms filled`, 'info')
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
          <Layers size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Special Client <span className="text-gradient">Group</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            Special Client Group: Special Form → Special Form Report → Invoice Master
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <SpecialTabs active={tab} setActive={setTab} tabs={tabs} />

      <motion.div
        key={tab}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      >
        {tab === 'form' ? (
          <div className="space-y-5">
            {/* Toolbar */}
            <div className="glass-strong glass-sheen depth-1 rounded-3xl p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Special Form</h3>
                  <p className="mt-1 max-w-2xl text-[12.5px] font-medium text-slate-500">
                    Create links for Company, School, Society, Group or General Customers. General
                    Clients select the service and start date on the public form.
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
                    <Search size={17} className="text-slate-400" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search Special Form…"
                      className="w-44 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-52"
                    />
                  </div>
                  <motion.button
                    whileHover={{ y: -2, scale: 1.02 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setCreateOpen(true)}
                    className="shine flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
                    style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
                  >
                    <Plus size={17} strokeWidth={2.6} />
                    Create Special Form
                  </motion.button>
                </div>
              </div>

              {/* Workflow line */}
              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-gradient-to-r from-brand-500/8 to-accent-500/8 px-4 py-3">
                <Workflow size={15} className="mt-0.5 shrink-0 text-brand-500" />
                <p className="text-[12px] font-medium text-slate-600">
                  <span className="font-bold text-slate-700">Workflow:</span> Select Form Type → for
                  General Form, client selects service/date → Copy Link → share link → all
                  submissions appear only in Special Form Report.
                </p>
              </div>
            </div>

            {/* Filters */}
            <SpecialFilters
              filters={filters}
              setFilters={setFilters}
              services={services}
              orgs={orgs}
              shown={filtered.length}
              total={rows.length}
            />

            {/* Table */}
            <SpecialTable
              items={filtered}
              onView={setViewRow}
              onEdit={setEditRow}
              onReport={handleReport}
            />
          </div>
        ) : tab === 'report' ? (
          <SpecialFormReport />
        ) : tab === 'invoice' ? (
          <InvoiceMaster />
        ) : (
          <TabPlaceholder tabId={tab} />
        )}
      </motion.div>

      {/* Registration form details modal */}
      <SpecialFormDetails record={viewRow} onClose={() => setViewRow(null)} />

      {/* Create special form */}
      <FormModal
        open={createOpen}
        title="Create Special Form"
        subtitle="Generate a registration link for a group / organization"
        fields={SPECIAL_FIELDS}
        initial={{ formType: 'General', status: 'Active' }}
        saveLabel="Create Form"
        onSave={handleCreate}
        onClose={() => setCreateOpen(false)}
      />

      {/* Edit special form */}
      <FormModal
        open={!!editRow}
        title={`Edit Special Form — ${editRow?.org || ''}`}
        subtitle="Update this registration form"
        fields={SPECIAL_FIELDS}
        initial={editRow || {}}
        saveLabel="Save Changes"
        onSave={handleEditSave}
        onClose={() => setEditRow(null)}
      />
    </motion.div>
  )
}
