import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { FileText, Search, Pencil, Eye, Download } from 'lucide-react'
import { openQuotationPdf } from '../lib/quotationPdf'
import QuotationModal from '../components/leads/QuotationModal'
import Select from '../components/ui/Select'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useAuth } from '../context/Auth'
import { useCrmUI } from '../context/CrmUI'
import { QUOTATION_STATUS, quotationRow } from '../data/quotation'
import { formatINR } from '../lib/format'
import { exportCSV } from '../lib/exportCSV'

/*
 * Quotations — every quotation made from a lead (Sales Portal or the archived
 * Leads page), stored in `quotations` (crm_quotations). Super admin can open
 * and edit any of them; admins can open them view-only.
 */
const STATUS_TONE = {
  Draft: 'bg-slate-100 text-slate-600', Sent: 'bg-sky-100 text-sky-700', Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700', Expired: 'bg-amber-100 text-amber-700',
}
const shortDate = (iso) => {
  const d = new Date(String(iso || '').length === 10 ? `${iso}T00:00` : iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
const today = () => new Date().toISOString().slice(0, 10)
// A Sent / Draft quotation past its valid-until date reads as Expired.
const statusOf = (q) => (['Draft', 'Sent'].includes(q.status || 'Draft') && q.validUntil && q.validUntil < today() ? 'Expired' : q.status || 'Draft')

const EXPORT_COLS = [
  ['quotationNo', 'Quotation No'], ['quotationDate', 'Date'], ['validUntil', 'Valid until'], ['customerName', 'Client'],
  ['mobile', 'Mobile'], ['email', 'Email'], ['service', 'Service'], ['finalAmount', 'Total (₹)'], ['advance', 'Advance (₹)'],
  ['status', 'Status'], ['bdeName', 'Salesperson'], ['preparedBy', 'Prepared by'],
].map(([key, label]) => ({ key, label }))

export default function Quotations() {
  const { toast, setExporter } = useCrmUI()
  const { roleId, currentUser } = useAuth()
  const canEdit = roleId === 'super-admin'
  const { rows, loading, update } = useCrmCollection('quotations')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(null)

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...rows]
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .filter((r) => (!status || statusOf(r) === status)
        && (!q || `${r.quotationNo} ${r.customerName} ${r.mobile} ${r.service} ${r.bdeName} ${r.preparedBy}`.toLowerCase().includes(q)))
  }, [rows, search, status])

  const totals = useMemo(() => ({
    count: rows.length,
    value: rows.reduce((s, r) => s + (Number(r.finalAmount) || 0), 0),
    approved: rows.filter((r) => statusOf(r) === 'Approved').reduce((s, r) => s + (Number(r.finalAmount) || 0), 0),
    open: rows.filter((r) => ['Draft', 'Sent'].includes(statusOf(r))).length,
  }), [rows])

  useEffect(() => {
    setExporter(() => exportCSV('quotations', list, EXPORT_COLS, { allowEmpty: true }))
  }, [list, setExporter])

  const save = async (form) => {
    try {
      const q = await update(open.id, quotationRow(form, { updatedBy: currentUser?.name || 'Super Admin' }))
      setOpen(null)
      toast(`Quotation ${q?.quotationNo || ''} updated · ₹${formatINR(q?.finalAmount)}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }} className="space-y-5 px-3 pb-12 sm:px-6">
      <div className="flex items-center gap-3 pt-1">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-900 text-white shadow-lg"><FileText size={22} /></div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">Quotations</h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            Every quotation made from a lead. {canEdit ? 'Click one to open and edit it.' : 'Click one to view it.'}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ['Quotations', totals.count],
          ['Open (draft / sent)', totals.open],
          ['Total quoted', `₹${formatINR(totals.value)}`],
          ['Approved value', `₹${formatINR(totals.approved)}`],
        ].map(([label, v]) => (
          <div key={label} className="glass-strong rounded-2xl px-4 py-3.5">
            <p className="text-[11.5px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
            <p className="mt-1 text-[22px] font-extrabold tracking-tight text-slate-800">{v}</p>
          </div>
        ))}
      </div>

      <div className="glass-strong flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center">
        <label className="glass flex flex-1 items-center gap-2.5 rounded-2xl px-4 py-2.5">
          <Search size={16} className="text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search number, client, mobile, service, salesperson…"
            className="w-full bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none" />
        </label>
        <div className="w-full sm:w-[200px]">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} ariaLabel="Filter by status"
            className="glass rounded-2xl px-4 py-2.5 text-[13.5px] font-semibold text-slate-700">
            <option value="">All statuses</option>
            {QUOTATION_STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </div>
      </div>

      <div className="glass-strong overflow-hidden rounded-3xl">
        {loading ? (
          <p className="px-5 py-8 text-center text-[13px] text-slate-400">Loading quotations…</p>
        ) : list.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-slate-400">
            {rows.length ? 'No quotation matches this search.' : 'No quotations yet. They are made from a lead: Sales Portal → open a lead → Make quotation.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  {['Quotation', 'Client', 'Service', 'Total', 'Status', 'Valid until', 'Salesperson', ''].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {list.map((r) => {
                  const st = statusOf(r)
                  return (
                    <tr key={r.id} onClick={() => setOpen(r)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-white/60">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-800">{r.quotationNo || '—'}</p>
                        <p className="text-[11.5px] text-slate-400">{shortDate(r.quotationDate || r.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-700">{r.customerName || '—'}</p>
                        <p className="text-[11.5px] text-slate-400">{r.mobile}</p>
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3 text-slate-600">{r.service || '—'}</td>
                      <td className="px-4 py-3 font-bold tabular-nums text-slate-800">₹{formatINR(r.finalAmount)}</td>
                      <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_TONE[st]}`}>{st}</span></td>
                      <td className="px-4 py-3 text-slate-600">{shortDate(r.validUntil)}</td>
                      <td className="px-4 py-3 text-slate-600">{r.bdeName || r.preparedBy || r.createdBy || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button type="button" title="Download this quotation as PDF"
                          onClick={(e) => { e.stopPropagation(); if (!openQuotationPdf(r)) toast('Allow pop-ups for this site to download the PDF', 'error') }}
                          className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[12px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800">
                          <Download size={13} /> PDF
                        </button>
                        <span className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[12px] font-bold text-slate-500 hover:bg-slate-100">
                          {canEdit ? <><Pencil size={13} /> Edit</> : <><Eye size={13} /> View</>}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <QuotationModal
        open={!!open}
        lead={open && { name: open.customerName, mobile: open.mobile }}
        quote={open}
        readOnly={!canEdit}
        onClose={() => setOpen(null)}
        onSave={save}
      />
    </motion.div>
  )
}
