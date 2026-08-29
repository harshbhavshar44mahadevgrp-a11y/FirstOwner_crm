import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  FileText, Plus, Trash2, Printer, Pencil, ArrowLeft, Save, Copy, Search,
} from 'lucide-react'
import { Pill, ActionBtn } from '../components/staff/ui'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useCrmUI } from '../context/CrmUI'
import { invoiceTotals, openInvoicePrint, amountInWords } from '../lib/invoiceMasterTemplate'

/*
 * Invoice Master — super-admin / admin yahan se GST tax invoice banate hain.
 * Layout aur design lib/invoiceMasterTemplate.js me fix hai; ye page sirf
 * uske fields bharta hai. Invoices crm_invoices collection me save hoti hain.
 */

const COMPANY_DEFAULT = {
  name: 'FIRST OWNER MEDIA LLP',
  address1: '',
  address2: '',
  city: '',
  pincode: '',
  state: 'Gujarat',
  country: 'India',
  gstin: '',
  phone: '',
  email: '',
  website: '',
  paymentQr: '',
}

const blankItem = () => ({ description: '', qty: 1, rate: '' })

const todayISO = () => new Date().toISOString().slice(0, 10)

const blankInvoice = (company) => ({
  invoiceNo: '',
  invoiceDate: todayISO(),
  client: { name: '', address1: '', address2: '', city: '', pincode: '', state: '', country: 'India', gstin: '' },
  company: { ...company },
  items: [blankItem()],
  cgstRate: 9,
  sgstRate: 9,
  igstRate: 0,
  paymentTerms: 'Payment due within 15 days of invoice date.',
  paymentOptions: 'Bank Transfer / UPI / Cheque',
  terms: '',
})

/* Company details har invoice pe wahi rehti hain — ek baar bhar do, browser
   me yaad rehti hain. (Server pe company profile aane par wahan se aa jayegi.) */
const COMPANY_KEY = 'first-owner-invoice-company'
const loadCompany = () => {
  try {
    const raw = localStorage.getItem(COMPANY_KEY)
    return raw ? { ...COMPANY_DEFAULT, ...JSON.parse(raw) } : COMPANY_DEFAULT
  } catch { return COMPANY_DEFAULT }
}

/* Agla invoice number — FO/2026-27/001 */
function nextInvoiceNo(rows = []) {
  const now = new Date()
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
  const fy = `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`
  const prefix = `FO/${fy}/`
  const used = rows
    .map((r) => String(r.invoiceNo || ''))
    .filter((n) => n.startsWith(prefix))
    .map((n) => parseInt(n.slice(prefix.length), 10))
    .filter((n) => Number.isFinite(n))
  const next = (used.length ? Math.max(...used) : 0) + 1
  return `${prefix}${String(next).padStart(3, '0')}`
}

const money = (n) =>
  (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* ---------- chhote form building blocks ---------- */
function Field({ label, value, onChange, type = 'text', full, placeholder, rows }) {
  return (
    <label className={`block ${full ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
      <div className="field rounded-xl px-3 py-2.5">
        {rows ? (
          <textarea
            rows={rows}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full resize-none bg-transparent text-[13px] font-semibold outline-none placeholder:text-slate-400"
          />
        ) : (
          <input
            type={type}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            className="w-full bg-transparent text-[13px] font-semibold outline-none placeholder:text-slate-400"
          />
        )}
      </div>
    </label>
  )
}

/* UPI QR — image file ko data-URI banakar company ke saath save karte hain,
   taaki print window bina internet ke bhi QR dikhaye. */
function QrField({ value, onChange, onError }) {
  const pick = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return onError('QR ek image file honi chahiye (PNG / JPG).')
    if (file.size > 400 * 1024) return onError('QR image 400 KB se chhoti rakho.')
    const r = new FileReader()
    r.onload = () => onChange(String(r.result))
    r.onerror = () => onError('Image padhi nahi ja saki.')
    r.readAsDataURL(file)
  }
  return (
    <div className="sm:col-span-2">
      <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
        Payment QR (UPI)
      </span>
      <div className="flex items-center gap-3">
        {value ? (
          <img src={value} alt="Payment QR" className="h-20 w-20 rounded-xl border border-slate-200 bg-white object-contain p-1" />
        ) : (
          <div className="grid h-20 w-20 place-items-center rounded-xl border border-dashed border-slate-300 text-[10px] font-bold text-slate-400">
            No QR
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label className="cursor-pointer rounded-xl bg-brand-500/10 px-3 py-1.5 text-center text-[12px] font-bold text-brand-700 transition hover:bg-brand-500/20">
            {value ? 'Change QR' : 'Upload QR'}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          {value && (
            <button
              onClick={() => onChange('')}
              className="rounded-xl px-3 py-1.5 text-[12px] font-bold text-rose-500 transition hover:bg-rose-500/10"
            >
              Remove
            </button>
          )}
          <span className="text-[11px] font-medium text-slate-400">Sirf QR ka square crop lo — poora poster nahi.</span>
        </div>
      </div>
    </div>
  )
}

function Card({ title, note, children, cols = 2 }) {
  return (
    <section className="glass-strong glass-sheen rounded-3xl p-5">
      <h3 className="text-[14px] font-extrabold text-slate-800">{title}</h3>
      {note && <p className="mt-0.5 text-[12px] font-medium text-slate-500">{note}</p>}
      <div className={`mt-4 grid gap-3.5 ${{ 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' }[cols] ?? 'sm:grid-cols-2'}`}>{children}</div>
    </section>
  )
}

/* ---------- page ---------- */
export default function InvoiceMaster() {
  const { toast, confirm } = useCrmUI()
  const { rows, add, update, remove, loading, error } = useCrmCollection('invoices')
  const [company, setCompany] = useState(loadCompany)
  const [draft, setDraft] = useState(null)   // null = list view
  const [editId, setEditId] = useState(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    try { localStorage.setItem(COMPANY_KEY, JSON.stringify(company)) } catch { /* private mode */ }
  }, [company])

  const totals = useMemo(() => invoiceTotals(draft || {}), [draft])

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    const all = [...(rows || [])].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    if (!q) return all
    return all.filter((r) =>
      `${r.invoiceNo} ${r.client?.name} ${r.invoiceDate}`.toLowerCase().includes(q))
  }, [rows, search])

  const startNew = () => {
    const d = blankInvoice(company)
    d.invoiceNo = nextInvoiceNo(rows)
    setDraft(d)
    setEditId(null)
  }

  const startEdit = (row) => {
    setDraft({ ...blankInvoice(company), ...row, company: { ...company, ...(row.company || {}) } })
    setEditId(row.id)
  }

  const duplicate = (row) => {
    setDraft({ ...blankInvoice(company), ...row, id: undefined, invoiceNo: nextInvoiceNo(rows), invoiceDate: todayISO() })
    setEditId(null)
  }

  const setField = (key) => (v) => setDraft((d) => ({ ...d, [key]: v }))
  const setNested = (group, key) => (v) => setDraft((d) => ({ ...d, [group]: { ...d[group], [key]: v } }))
  const setCompanyField = (key) => (v) => {
    setCompany((c) => ({ ...c, [key]: v }))
    setDraft((d) => (d ? { ...d, company: { ...d.company, [key]: v } } : d))
  }

  const setItem = (i, key) => (v) =>
    setDraft((d) => ({ ...d, items: d.items.map((it, idx) => (idx === i ? { ...it, [key]: v } : it)) }))
  const addItem = () => setDraft((d) => ({ ...d, items: [...d.items, blankItem()] }))
  const removeItem = (i) =>
    setDraft((d) => ({ ...d, items: d.items.length > 1 ? d.items.filter((_, idx) => idx !== i) : d.items }))

  const save = async () => {
    if (!draft.invoiceNo.trim()) return toast('Invoice number daalo.', 'error')
    if (!draft.client.name.trim()) return toast('Client ka naam daalo.', 'error')
    const payload = { ...draft, company, grandTotal: totals.grandTotal }
    try {
      if (editId) await update(editId, payload)
      else await add(payload)
      toast(editId ? 'Invoice update ho gayi ✅' : 'Invoice save ho gayi ✅', 'success')
      setDraft(null)
      setEditId(null)
    } catch (e) { toast(e.message, 'error') }
  }

  const del = async (row) => {
    const ok = await confirm({
      title: 'Invoice delete karein?',
      message: `${row.invoiceNo} — ${row.client?.name || ''}. Ye wapas nahi aayegi.`,
      confirmLabel: 'Delete',
    })
    if (!ok) return
    try {
      await remove(row.id)
      toast('Invoice delete ho gayi', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const print = (inv) => {
    if (!openInvoicePrint({ ...inv, company: { ...company, ...(inv.company || {}) } })) {
      toast('Popup block ho gaya — is site ke liye popups allow karo.', 'error')
    }
  }

  /* ---------- LIST VIEW ---------- */
  if (!draft) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto max-w-[1180px] space-y-5 px-6 pb-8">
        <div className="glass-strong glass-sheen flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow-lg">
              <FileText size={22} />
            </div>
            <div>
              <h2 className="text-[20px] font-black tracking-tight text-slate-800">Invoice Master</h2>
              <p className="mt-0.5 text-[13px] font-medium text-slate-500">
                GST tax invoice banao, save karo aur print / PDF nikalo. Format har invoice pe ek jaisa rehta hai.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="field flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
              <Search size={15} className="text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Invoice no. ya client…"
                autoComplete="off"
                className="w-44 bg-transparent text-[13px] font-semibold outline-none placeholder:text-slate-400"
              />
            </div>
            <button
              onClick={startNew}
              className="flex items-center gap-2 rounded-2xl bg-brand-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-md transition-transform hover:bg-brand-600 active:scale-95"
            >
              <Plus size={16} /> New Invoice
            </button>
          </div>
        </div>

        {loading && (
          <div className="rounded-2xl bg-brand-500/8 px-4 py-3 text-[13px] font-medium text-brand-700">Loading…</div>
        )}
        {error && (
          <div className="rounded-2xl bg-rose-500/8 px-4 py-3 text-[13px] font-medium text-rose-600">{error}</div>
        )}

        <div className="glass-strong glass-sheen overflow-hidden rounded-3xl">
          <div className="scroll-area overflow-x-auto">
            <div style={{ minWidth: 780 }}>
              <div className="grid grid-cols-[1.1fr_1.6fr_0.9fr_0.9fr_1.5fr] items-center gap-3 border-b border-white/50 bg-white/50 px-5 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur">
                <span>Invoice No.</span><span>Client</span><span>Date</span>
                <span className="text-right">Total</span><span className="text-right">Actions</span>
              </div>
              <div className="space-y-1.5 p-2.5">
                <AnimatePresence mode="popLayout">
                  {list.length ? list.map((r) => (
                    <motion.div
                      key={r.id}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="grid grid-cols-[1.1fr_1.6fr_0.9fr_0.9fr_1.5fr] items-center gap-3 rounded-2xl bg-white/40 px-5 py-3 transition hover:bg-white/70"
                    >
                      <span className="text-[12.5px] font-extrabold text-slate-800">{r.invoiceNo}</span>
                      <span className="truncate text-[12.5px] font-semibold text-slate-700">{r.client?.name || '—'}</span>
                      <span className="text-[12.5px] font-semibold text-slate-600">{r.invoiceDate}</span>
                      <span className="tnum text-right text-[12.5px] font-extrabold text-slate-800">
                        ₹{money(r.grandTotal ?? invoiceTotals(r).grandTotal)}
                      </span>
                      <div className="flex items-center justify-end gap-1.5">
                        <ActionBtn icon={Printer} label="Print" tone="brand" onClick={() => print(r)} />
                        <ActionBtn icon={Pencil} label="Edit" onClick={() => startEdit(r)} />
                        <ActionBtn icon={Copy} label="Copy" onClick={() => duplicate(r)} />
                        <ActionBtn icon={Trash2} label="Del" tone="roseSoft" onClick={() => del(r)} />
                      </div>
                    </motion.div>
                  )) : (
                    <div className="flex flex-col items-center gap-2 py-16 text-center">
                      <FileText size={30} className="text-slate-300" />
                      <p className="text-[14px] font-bold text-slate-600">Abhi koi invoice nahi hai.</p>
                      <p className="text-[13px] text-slate-400">“New Invoice” se pehli invoice banao.</p>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    )
  }

  /* ---------- EDITOR ---------- */
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto max-w-[1180px] space-y-5 px-6 pb-8">
      <div className="glass-strong glass-sheen flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setDraft(null); setEditId(null) }}
            className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-500/10 text-slate-600 transition hover:bg-slate-500/20"
            aria-label="Back"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 className="text-[19px] font-black tracking-tight text-slate-800">
              {editId ? 'Edit Invoice' : 'New Invoice'}
            </h2>
            <p className="text-[12.5px] font-medium text-slate-500">{draft.invoiceNo || 'Invoice number daalo'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => print(draft)}
            className="flex items-center gap-2 rounded-2xl bg-slate-800 px-4 py-2.5 text-[13px] font-bold text-white shadow-md transition-transform hover:bg-slate-900 active:scale-95"
          >
            <Printer size={16} /> Preview / Print
          </button>
          <button
            onClick={save}
            className="flex items-center gap-2 rounded-2xl bg-brand-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-md transition-transform hover:bg-brand-600 active:scale-95"
          >
            <Save size={16} /> {editId ? 'Update' : 'Save'}
          </button>
        </div>
      </div>

      {/* Left column me invoice + client, right me apni company — dono taraf
          lagbhag barabar height, isliye koi khaali dabba nahi bachta. */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Card title="Invoice Details">
            <Field label="Invoice No." value={draft.invoiceNo} onChange={setField('invoiceNo')} placeholder="FO/2026-27/001" />
            <Field label="Invoice Date" type="date" value={draft.invoiceDate} onChange={setField('invoiceDate')} />
          </Card>

          <Card title="Bill To">
            <Field label="Client Name" full value={draft.client.name} onChange={setNested('client', 'name')} />
            <Field label="Address Line 1" full value={draft.client.address1} onChange={setNested('client', 'address1')} />
            <Field label="Address Line 2" full value={draft.client.address2} onChange={setNested('client', 'address2')} />
            <Field label="City" value={draft.client.city} onChange={setNested('client', 'city')} />
            <Field label="Pincode" value={draft.client.pincode} onChange={setNested('client', 'pincode')} />
            <Field label="State" value={draft.client.state} onChange={setNested('client', 'state')} />
            <Field label="Country" value={draft.client.country} onChange={setNested('client', 'country')} />
            <Field label="GSTIN" full value={draft.client.gstin} onChange={setNested('client', 'gstin')} />
          </Card>
        </div>

        <Card title="From" note="Ye details save rehti hain — har baar bharni nahi padti.">
          <Field label="Company Name" full value={company.name} onChange={setCompanyField('name')} />
          <Field label="Address Line 1" full value={company.address1} onChange={setCompanyField('address1')} />
          <Field label="Address Line 2" full value={company.address2} onChange={setCompanyField('address2')} />
          <Field label="City" value={company.city} onChange={setCompanyField('city')} />
          <Field label="Pincode" value={company.pincode} onChange={setCompanyField('pincode')} />
          <Field label="State" value={company.state} onChange={setCompanyField('state')} />
          <Field label="Country" value={company.country} onChange={setCompanyField('country')} />
          <Field label="GSTIN" full value={company.gstin} onChange={setCompanyField('gstin')} />
          <Field label="Phone" value={company.phone} onChange={setCompanyField('phone')} />
          <Field label="Email" value={company.email} onChange={setCompanyField('email')} />
          <Field label="Website" full value={company.website} onChange={setCompanyField('website')} />
          <QrField
            value={company.paymentQr}
            onChange={setCompanyField('paymentQr')}
            onError={(m) => toast(m, 'error')}
          />
        </Card>
      </div>

      {/* ---- items ---- */}
      <section className="glass-strong glass-sheen rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-extrabold text-slate-800">Items</h3>
          <button
            onClick={addItem}
            className="flex items-center gap-1.5 rounded-xl bg-brand-500/10 px-3 py-1.5 text-[12px] font-bold text-brand-700 transition hover:bg-brand-500/20"
          >
            <Plus size={14} /> Add Row
          </button>
        </div>

        <div className="mt-4 scroll-area overflow-x-auto">
          <div style={{ minWidth: 660 }}>
            <div className="grid grid-cols-[1fr_90px_130px_130px_44px] gap-3 px-1 pb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
              <span>Description</span><span className="text-center">Qty</span>
              <span className="text-right">Rate (INR)</span><span className="text-right">Amount</span><span />
            </div>
            <div className="space-y-2">
              {draft.items.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_90px_130px_130px_44px] items-center gap-3">
                  <div className="field rounded-xl px-3 py-2.5">
                    <input
                      value={it.description}
                      onChange={(e) => setItem(i, 'description')(e.target.value)}
                      placeholder="Service / product description"
                      autoComplete="off"
                      className="w-full bg-transparent text-[13px] font-semibold outline-none placeholder:text-slate-400"
                    />
                  </div>
                  <div className="field rounded-xl px-3 py-2.5">
                    <input
                      type="number" min="0" value={it.qty}
                      onChange={(e) => setItem(i, 'qty')(e.target.value)}
                      className="w-full bg-transparent text-center text-[13px] font-semibold outline-none"
                    />
                  </div>
                  <div className="field rounded-xl px-3 py-2.5">
                    <input
                      type="number" min="0" step="0.01" value={it.rate}
                      onChange={(e) => setItem(i, 'rate')(e.target.value)}
                      className="w-full bg-transparent text-right text-[13px] font-semibold outline-none"
                    />
                  </div>
                  <span className="tnum text-right text-[13px] font-extrabold text-slate-800">
                    {money((Number(it.qty) || 0) * (Number(it.rate) || 0))}
                  </span>
                  <button
                    onClick={() => removeItem(i)}
                    disabled={draft.items.length === 1}
                    className="grid h-9 w-9 place-items-center rounded-xl text-rose-500 transition hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-30"
                    aria-label="Remove row"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Tax" cols={3} note="Same state pe CGST + SGST, doosre state pe IGST. Jo 0 hai wo invoice pe nahi chhapta.">
          <Field label="CGST %" type="number" value={draft.cgstRate} onChange={setField('cgstRate')} />
          <Field label="SGST %" type="number" value={draft.sgstRate} onChange={setField('sgstRate')} />
          <Field label="IGST %" type="number" value={draft.igstRate} onChange={setField('igstRate')} />
        </Card>

        <section className="glass-strong glass-sheen rounded-3xl p-5">
          <h3 className="text-[14px] font-extrabold text-slate-800">Summary</h3>
          <div className="mt-4 space-y-2 text-[13px]">
            <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span className="tnum font-bold text-slate-800">₹{money(totals.subtotal)}</span></div>
            {Number(draft.cgstRate) > 0 && <div className="flex justify-between"><span className="text-slate-500">CGST ({draft.cgstRate}%)</span><span className="tnum font-bold text-slate-800">₹{money(totals.cgst)}</span></div>}
            {Number(draft.sgstRate) > 0 && <div className="flex justify-between"><span className="text-slate-500">SGST ({draft.sgstRate}%)</span><span className="tnum font-bold text-slate-800">₹{money(totals.sgst)}</span></div>}
            {Number(draft.igstRate) > 0 && <div className="flex justify-between"><span className="text-slate-500">IGST ({draft.igstRate}%)</span><span className="tnum font-bold text-slate-800">₹{money(totals.igst)}</span></div>}
          </div>
          <div className="mt-4 flex items-baseline justify-between rounded-2xl bg-emerald-500/10 px-4 py-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Total (INR)</span>
            <span className="tnum text-[19px] font-black text-slate-900">₹{money(totals.grandTotal)}</span>
          </div>
          <p className="mt-3 text-[12px] font-semibold leading-relaxed text-slate-500">
            {amountInWords(totals.grandTotal)}
          </p>
        </section>
      </div>

      <Card title="Footer & Terms" cols={2}>
        <Field label="Payment Terms" rows={3} value={draft.paymentTerms} onChange={setField('paymentTerms')} />
        <Field label="Payment Options" rows={3} value={draft.paymentOptions} onChange={setField('paymentOptions')} />
        <Field
          label="Terms & Conditions"
          full
          rows={5}
          value={draft.terms}
          onChange={setField('terms')}
          placeholder={'Har line ek point banti hai, invoice pe numbered list me chhapti hai.\nGoods once sold will not be taken back.\nInterest @18% p.a. charged on overdue payments.'}
        />
      </Card>
    </motion.div>
  )
}
