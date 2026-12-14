import { useState, useMemo, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import { Search, Plus, MessageSquareText, Users2, User, Phone, MapPin, CalendarClock, Upload, Archive } from 'lucide-react'
import LeadFilters from '../components/leads/LeadFilters'
import LeadTable from '../components/leads/LeadTable'
import LeadDetails from '../components/leads/LeadDetails'
import QuotationModal from '../components/leads/QuotationModal'
import ImportLeadsModal from '../components/leads/ImportLeadsModal'
import FormModal from '../components/ui/FormModal'
import { leads as seedLeads, SERVICES, EMPLOYEES, STATUS_OPTIONS, STAGES } from '../data/leads'
import { useCrmCollection } from '../lib/useCrmCollection'
import { quotationRow, quoteForLead } from '../data/quotation'
import { formatINR } from '../lib/format'
import { exportCSV, openWhatsApp } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'
import { useAuth } from '../context/Auth'

const LEAD_FIELDS = [
  { key: 'name', label: 'Customer Name', icon: User },
  { key: 'mobile', label: 'Mobile', type: 'tel', icon: Phone },
  { key: 'service', label: 'Service / Requirement', type: 'select', options: SERVICES, icon: MapPin },
  { key: 'leadDate', label: 'Lead Date', type: 'date', icon: CalendarClock },
  { key: 'followUp', label: 'Follow-up Date', type: 'date', icon: CalendarClock },
  { key: 'followUpTime', label: 'Meeting Time', type: 'time', icon: CalendarClock },
  { key: 'leadBy', label: 'Lead By', type: 'select', options: EMPLOYEES },
  { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
  { key: 'notes', label: 'Notes', type: 'textarea', full: true },
  { key: 'employeeNotes', label: 'Employee Notes (visible to Admin only)', type: 'textarea', full: true, placeholder: 'Your notes from the client conversation…' },
]

const EXPORT_COLS = [
  { key: 'name', label: 'Customer Name' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'service', label: 'Interested Service' },
  { key: 'leadDate', label: 'Lead Date' },
  { key: 'followUp', label: 'Follow-up Date' },
  { key: 'stage', label: 'Stage', value: (l) => STAGES.find((s) => s.id === l.stage)?.label || l.stage },
  { key: 'leadBy', label: 'Lead By' },
  { key: 'status', label: 'Status' },
]

export default function LeadMaster() {
  const { toast, confirm, setExporter } = useCrmUI()
  const { roleId, currentUser, inMyTeam } = useAuth()
  const meName = currentUser?.name || ''
  const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
  // Server-backed: leads live on the website's server, shared by every user.
  const { rows, loading: rowsLoading, error: rowsError, add, update, remove } =
    useCrmCollection('leads', seedLeads)
  // Assign dropdown ka asli roster — yahan ek hi baar load hota hai, har lead row par nahi
  const { rows: staffRows } = useCrmCollection('staff')
  // Current people in my team only (no Inactive / ex-employees).
  const assignees = useMemo(
    () => [...new Set(staffRows.filter((e) => String(e.status || 'Active') !== 'Inactive' && !e.exEmployee && inMyTeam(e)).map((e) => e.name).filter(Boolean))],
    [staffRows, inMyTeam]
  )
  // Lead By ka dropdown asli staff roster se bhare — EMPLOYEES me sirf
  // 'Super Admin' pada tha, isliye kisi aur ka naam chuna hi nahi ja sakta tha.
  // Lead ka maujooda value bhi rakho, warna Meta campaign wale naam gayab ho jaate.
  const leadFieldsFor = useCallback((lead) => {
    const roster = [...new Set([
      ...assignees,
      ...(meName ? [meName] : []),
      ...(lead?.leadBy ? [lead.leadBy] : []),
      ...EMPLOYEES,
    ].filter(Boolean))]
    return LEAD_FIELDS.map((f) => (f.key === 'leadBy' ? { ...f, options: roster } : f))
  }, [assignees, meName])

  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [quoteLead, setQuoteLead] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [editLead, setEditLead] = useState(null)
  const [waOpen, setWaOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [filters, setFilters] = useState({
    leadDate: '', service: '', employee: '', followUp: '', status: '',
  })

  const onStage = async (id, stage) => {
    try {
      await update(id, { stage })
      toast(`Stage → ${STAGES.find((s) => s.id === stage)?.label || stage}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  // Only Super Admin / Admin can re-assign a lead to another employee
  const canAssign = roleId === 'super-admin' || roleId === 'admin'
  const handleAssign = async (id, employee) => {
    try {
      await update(id, { leadBy: employee, assignedTo: employee })
      toast(`Lead assigned to ${employee}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleImport = async (records) => {
    const today = new Date().toISOString().slice(0, 10)
    const owner = EMPLOYEES[0]
    try {
      // Saved one by one so each import row gets a real server id.
      for (const r of records) {
        await add({
          name: r.name,
          mobile: r.mobile,
          service: r.service || SERVICES[0],
          leadDate: today,
          followUp: r.followUp || today,
          followUpTime: '12:00:00',
          stage: 'new',
          leadBy: r.leadBy || owner,
          assignedTo: r.leadBy || owner,
          updatedBy: r.leadBy || owner,
          status: STATUS_OPTIONS.includes(r.status) ? r.status : 'Warm',
          source: r.source || 'Import',
          amount: 0, packageTotal: 0, registrationNo: '', startDate: '',
        })
      }
      setImportOpen(false)
      toast(`${records.length} lead${records.length === 1 ? '' : 's'} imported`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  // One quotation per lead (crm_quotations): first save creates it, later saves update it.
  const { rows: quoteRows, add: addQuote, update: updateQuote } = useCrmCollection('quotations')
  const handleQuoteSave = async (data) => {
    const old = quoteForLead(quoteRows, quoteLead?.id)
    try {
      const q = old
        ? await updateQuote(old.id, quotationRow(data, { updatedBy: meName }))
        : await addQuote(quotationRow(data, { leadId: quoteLead?.id || '', leadStore: 'leads', createdBy: meName }))
      if (quoteLead) await update(quoteLead.id, { stage: 'quotation' })
      setQuoteLead(null)
      toast(`Quotation ${q?.quotationNo || ''} ${old ? 'updated' : 'saved'} • ₹${formatINR(q?.finalAmount)}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleAdd = async (v) => {
    try {
      await add({
        stage: 'new', source: 'WhatsApp', followUpTime: '12:00:00', amount: 0, packageTotal: 0,
        registrationNo: '', startDate: '',
        assignedTo: v.leadBy || '', updatedBy: v.leadBy || '',
        status: 'Warm', ...v,
      })
      setAddOpen(false)
      toast('New lead added', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleEditSave = async (v) => {
    try {
      // Changing "Lead By" re-assigns the lead (both owner fields move together).
      const moved = canAssign && v.leadBy && v.leadBy !== editLead.leadBy
      await update(editLead.id, { ...v, updatedBy: currentUser?.name || v.leadBy, ...(moved ? { assignedTo: v.leadBy, assignedAt: new Date().toISOString() } : {}) })
      setEditLead(null)
      toast('Lead updated', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleDelete = async (lead) => {
    const ok = await confirm({
      title: `Delete "${lead.name}"?`,
      message: 'This lead will be permanently deleted. This cannot be undone.',
      confirmLabel: 'Delete',
    })
    if (ok) {
      try {
        await remove(lead.id)
        toast(`${lead.name} deleted`, 'success')
      } catch (e) { toast(e.message, 'error') }
    }
  }

  const shareLead = (lead) =>
    openWhatsApp(lead.mobile, `Hello ${lead.name}! 🙏\nThank you for your *${lead.service}* enquiry. The First Owner team will contact you shortly.\n\n— First Owner`)
  const chatLead = (lead) => openWhatsApp(lead.mobile)

  const selected = rows.find((l) => l.id === selectedId) || null

  // Employee ko sirf apni assign ki hui leads dikhti hain; admin/super-admin ko sab
  const myRows = useMemo(
    () => (canAssign ? rows : rows.filter((l) => [l.assignedTo, l.leadBy].some((n) => n && n === meName))),
    [rows, canAssign, meName]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return myRows.filter((l) => {
      if (q && !(`${l.name} ${l.mobile} ${l.service} ${l.leadBy}`.toLowerCase().includes(q))) return false
      if (filters.leadDate && l.leadDate !== filters.leadDate) return false
      if (filters.service && l.service !== filters.service) return false
      if (filters.employee && l.leadBy !== filters.employee) return false
      if (filters.followUp && l.followUp !== filters.followUp) return false
      if (filters.status && l.status !== filters.status) return false
      return true
    })
  }, [myRows, search, filters])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-leads', filtered, EXPORT_COLS))
  }, [filtered, setExporter])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 px-3 pb-12 sm:px-6"
    >
      {/* Page heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-center gap-3 pt-1"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <Users2 size={24} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Leads &amp; <span className="text-gradient">Inquiries</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">Archived · {rows.length} old lead{rows.length === 1 ? '' : 's'} kept for history</p>
        </div>
      </motion.div>

      {/* Archived: new leads live in the Sales Portal. Adding and importing here is off. */}
      <div className="flex items-center gap-2 rounded-2xl bg-amber-500/12 px-4 py-3 text-[12.5px] font-semibold text-amber-800">
        <Archive size={15} className="shrink-0" />
        This page is archived. New leads and Meta leads go to the Sales Portal. You can still view these old leads and make quotations for them.
      </div>

      {/* Toolbar */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.04 }}
        className="glass-strong glass-sheen depth-1 flex flex-col gap-3 rounded-3xl p-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="glass flex flex-1 items-center gap-2.5 rounded-2xl px-4 py-2.5 lg:max-w-md">
          <Search size={17} className="text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Lead Master…"
            className="w-full bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setWaOpen(true)}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
          >
            <MessageSquareText size={16} />
            Edit Stage-wise WA Messages
          </motion.button>
        </div>
      </motion.div>

      {/* Filters */}
      <LeadFilters filters={filters} setFilters={setFilters} shown={filtered.length} total={myRows.length} />

      {/* Server status */}
      {rowsLoading && (
        <div className="rounded-2xl bg-brand-500/8 px-4 py-3 text-[13px] font-medium text-brand-700">
          Loading leads…
        </div>
      )}
      {rowsError && (
        <div className="rounded-2xl bg-rose-500/8 px-4 py-3 text-[13px] font-medium text-rose-600">
          {rowsError}
        </div>
      )}

      {/* Table */}
      <LeadTable
        leads={filtered}
        onStage={onStage}
        onView={(lead) => setSelectedId(lead.id)}
        onQuote={(lead) => setQuoteLead(lead)}
        onEdit={(lead) => setEditLead(lead)}
        onDelete={handleDelete}
        onShare={shareLead}
        onChat={chatLead}
        onAssign={canAssign ? handleAssign : undefined}
        assignees={assignees}
      />

      {/* Import leads */}
      <ImportLeadsModal open={importOpen} onClose={() => setImportOpen(false)} onImport={handleImport} />

      {/* Lead details modal */}
      <LeadDetails lead={selected} onClose={() => setSelectedId(null)} onStage={onStage} />

      {/* Quotation modal */}
      <QuotationModal open={!!quoteLead} lead={quoteLead} quote={quoteLead ? quoteForLead(quoteRows, quoteLead.id) : null} onClose={() => setQuoteLead(null)} onSave={handleQuoteSave} />

      {/* Add lead — employee ke liye "Lead By" khud ke naam par locked, taaki
          lead uske "My Leads" me dikhe; admin/super-admin kisi ko bhi de sakte */}
      <FormModal
        open={addOpen}
        title="Add New Lead"
        subtitle="Create a fresh inquiry in the pipeline"
        fields={canAssign ? leadFieldsFor(null) : LEAD_FIELDS.map((f) => (f.key === 'leadBy' ? { ...f, options: [meName] } : f))}
        initial={{ leadDate: todayISO(), status: 'Warm', ...(meName ? { leadBy: meName } : {}) }}
        saveLabel="Add Lead"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />

      {/* Edit lead */}
      <FormModal
        open={!!editLead}
        title={`Edit Lead — ${editLead?.name || ''}`}
        subtitle="Update inquiry details"
        fields={canAssign ? leadFieldsFor(editLead) : LEAD_FIELDS.map((f) => (f.key === 'leadBy' ? { ...f, options: [editLead?.leadBy || meName] } : f))}
        initial={editLead || {}}
        saveLabel="Save Changes"
        onSave={handleEditSave}
        onClose={() => setEditLead(null)}
      />

      {/* Stage-wise WA messages */}
      <FormModal
        open={waOpen}
        title="Edit Stage-wise WA Messages"
        subtitle="Auto message template for each pipeline stage"
        fields={STAGES.map((s) => ({ key: s.id, label: `${s.label} message`, type: 'textarea', full: true }))}
        initial={{
          new: 'Hello! We have received your enquiry, thank you. 🙏',
          contacted: 'Thanks for speaking with us. Sharing the service details now.',
          quotation: 'Your quotation is ready. Please review it.',
        }}
        saveLabel="Save Messages"
        onSave={() => { setWaOpen(false); toast('Stage-wise WA messages saved', 'success') }}
        onClose={() => setWaOpen(false)}
      />
    </motion.div>
  )
}
