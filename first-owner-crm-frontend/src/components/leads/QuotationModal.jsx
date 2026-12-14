import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X, FileText, UserRound, Route, Calculator, Package, StickyNote, Save, CheckCircle2, XCircle, ListChecks, Download,
} from 'lucide-react'
import { openQuotationPdf } from '../../lib/quotationPdf'
import { Field, TextInput, TextArea, SelectInput } from '../sms/fields'
import ListEditor from './ListEditor'
import {
  QUOTATION_STATUS, presetFor, computeAmounts, num, buildQuotationFromLead,
} from '../../data/quotation'
import { SERVICES } from '../../data/leads'
import { formatINR } from '../../lib/format'

/*
 * Quotation builder: the form on the left, a live document-style summary on
 * the right (what the client will see: number, dates, bill-to, totals).
 */
const DELIVERY = ['Remote', 'On-site', 'Hybrid']
const STATUS_TONE = {
  Draft: 'bg-slate-100 text-slate-600', Sent: 'bg-sky-100 text-sky-700', Approved: 'bg-emerald-100 text-emerald-700',
  Rejected: 'bg-rose-100 text-rose-700', Expired: 'bg-amber-100 text-amber-700',
}
const prettyDate = (iso) => {
  const d = new Date(`${iso}T00:00`)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function Section({ n, icon: Icon, title, hint, children }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-200/80">
      <header className="mb-4 flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-900 text-[12px] font-bold text-white">{n}</span>
        <div className="min-w-0">
          <h4 className="flex items-center gap-1.5 text-[14px] font-bold tracking-tight text-slate-800">
            <Icon size={15} className="text-slate-400" strokeWidth={2.2} /> {title}
          </h4>
          {hint && <p className="mt-0.5 text-[12px] text-slate-500">{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  )
}

/* Small segmented control (one choice from a short list). */
function Segmented({ value, options, onChange, tone }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value === o
        return (
          <button key={o} type="button" onClick={() => onChange(o)}
            className={`rounded-xl px-3.5 py-2 text-[12.5px] font-semibold transition ${on
              ? (tone?.[o] ? `${tone[o]} ring-1 ring-inset ring-current` : 'bg-slate-900 text-white')
              : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700'}`}>
            {o}
          </button>
        )
      })}
    </div>
  )
}

const Row = ({ label, value, strong, muted }) => (
  <div className={`flex items-baseline justify-between gap-3 ${strong ? 'text-[15px] font-bold text-slate-900' : 'text-[13px]'} ${muted ? 'text-slate-400' : 'text-slate-600'}`}>
    <span>{label}</span><span className="tabular-nums">{value}</span>
  </div>
)

// `quote` = the lead's saved quotation: the form opens on it and Save updates it.
export default function QuotationModal({ open, lead, quote, readOnly = false, onClose, onSave }) {
  const fresh = () => (quote ? { ...buildQuotationFromLead(lead), ...quote } : buildQuotationFromLead(lead))
  const [form, setForm] = useState(fresh)
  const editing = !!quote

  useEffect(() => {
    if (open) setForm(fresh())
  }, [open, lead, quote]) // eslint-disable-line react-hooks/exhaustive-deps

  // Esc closes, like every other dialog.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  const recalcAdvance = (f) => {
    const { advance } = computeAmounts(f)
    return { ...f, advance: String(advance) }
  }
  const setMoney = (key) => (value) => setForm((f) => recalcAdvance({ ...f, [key]: value }))

  const onServiceChange = (service) =>
    setForm((f) => {
      const preset = presetFor(service)
      const persons = Math.max(1, num(f.persons))
      return recalcAdvance({
        ...f,
        service,
        duration: preset.duration,
        packageAmount: String(preset.perPerson * persons),
        inclusions: [...preset.inclusions],
        exclusions: [...preset.exclusions],
        terms: [...preset.terms],
      })
    })

  const onPersonsChange = (value) =>
    setForm((f) => {
      const preset = presetFor(f.service)
      const persons = Math.max(1, num(value))
      return recalcAdvance({ ...f, persons: value, packageAmount: String(preset.perPerson * persons) })
    })

  const { subtotal, gstAmount, finalAmount } = computeAmounts(form)
  const balance = Math.max(0, finalAmount - num(form.advance))
  const canSave = String(form.customerName || '').trim() && finalAmount > 0

  // One save at a time: a slow server must not turn extra clicks into duplicate quotations.
  const [saving, setSaving] = useState(false)
  const handleSave = async () => {
    if (!canSave || saving) return
    setSaving(true)
    try { await onSave?.(form) } finally { setSaving(false) }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-2 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          role="dialog" aria-modal="true" aria-label={editing ? "Edit quotation" : "New quotation"}
        >
          <motion.div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[3px]" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-[28px] bg-[#f6f7f9] shadow-2xl ring-1 ring-black/5"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white">
                  <FileText size={20} strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[18px] font-bold tracking-tight text-slate-900">{readOnly ? `Quotation ${quote?.quotationNo || ''}` : editing ? `Edit quotation ${quote.quotationNo || ''}` : 'New quotation'}</h3>
                  <p className="truncate text-[12.5px] text-slate-500">
                    For {form.customerName || 'client'}{form.mobile ? ` · ${form.mobile}` : ''} · First Owner Media
                  </p>
                </div>
              </div>
              <button onClick={onClose} aria-label="Close"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
                <X size={19} />
              </button>
            </div>

            {/* Body: form + live summary */}
            <div className="no-scrollbar flex-1 overflow-y-auto">
              {/* View-only: a disabled fieldset locks every input, list and button inside */}
              <fieldset disabled={readOnly} className="m-0 min-w-0 border-0 p-0">
              <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="space-y-4">
                  <Section n={1} icon={UserRound} title="Client" hint="Who the quotation is addressed to.">
                    <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                      <Field label="Client name"><TextInput value={form.customerName} onChange={set('customerName')} placeholder="Client / business name" /></Field>
                      <Field label="Mobile"><TextInput value={form.mobile} onChange={set('mobile')} inputMode="numeric" placeholder="10-digit mobile" /></Field>
                      <Field label="Email"><TextInput type="email" value={form.email} onChange={set('email')} placeholder="Optional" /></Field>
                    </div>
                  </Section>

                  <Section n={2} icon={Route} title="Service" hint="Picking a service fills in its price, duration and scope. You can change any of it.">
                    <div className="grid gap-x-4 gap-y-3 md:grid-cols-2">
                      <Field label="Service" className="md:col-span-2"><SelectInput value={form.service} onChange={onServiceChange} options={SERVICES} /></Field>
                      <Field label="Start date"><TextInput type="date" value={form.startDate} onChange={set('startDate')} /></Field>
                      <Field label="Duration"><TextInput value={form.duration} onChange={set('duration')} placeholder="e.g. 2–4 weeks" /></Field>
                      <Field label="Quantity"><TextInput type="number" value={form.persons} onChange={onPersonsChange} inputMode="numeric" /></Field>
                      <Field label="Delivery"><Segmented value={form.deliveryMode} options={DELIVERY} onChange={set('deliveryMode')} /></Field>
                    </div>
                  </Section>

                  <Section n={3} icon={Calculator} title="Pricing" hint="GST and the 30% advance are worked out for you.">
                    <div className="grid gap-x-4 gap-y-3 md:grid-cols-4">
                      <Field label="Package amount (₹)" className="md:col-span-2"><TextInput type="number" value={form.packageAmount} onChange={setMoney('packageAmount')} inputMode="numeric" /></Field>
                      <Field label="GST %"><TextInput type="number" value={form.gstPercent} onChange={setMoney('gstPercent')} inputMode="numeric" /></Field>
                      <Field label="Discount (₹)"><TextInput type="number" value={form.discount} onChange={setMoney('discount')} inputMode="numeric" /></Field>
                      <Field label="Advance required (₹)" className="md:col-span-2"><TextInput type="number" value={form.advance} onChange={set('advance')} inputMode="numeric" /></Field>
                    </div>
                  </Section>

                  <Section n={4} icon={Package} title="Scope" hint="What is and is not part of this quotation.">
                    <div className="grid gap-4 lg:grid-cols-2">
                      <Field label="Included" icon={CheckCircle2} accent="text-emerald-500">
                        <ListEditor items={form.inclusions} onChange={set('inclusions')} variant="include" placeholder="Add an inclusion…" />
                      </Field>
                      <Field label="Not included" icon={XCircle} accent="text-rose-500">
                        <ListEditor items={form.exclusions} onChange={set('exclusions')} variant="exclude" placeholder="Add an exclusion…" />
                      </Field>
                    </div>
                  </Section>

                  <Section n={5} icon={ListChecks} title="Terms & conditions">
                    <ListEditor items={form.terms} onChange={set('terms')} variant="term" placeholder="Add a term…" />
                  </Section>

                  <Section n={6} icon={StickyNote} title="Internal notes" hint="Only your team sees this.">
                    <TextArea value={form.notes} onChange={set('notes')} rows={3} placeholder="Anything the team should know about this quotation…" />
                  </Section>
                </div>

                {/* Live summary */}
                <aside className="lg:sticky lg:top-0 lg:self-start">
                  <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80">
                    <div className="border-b border-dashed border-slate-200 px-5 pb-4 pt-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-slate-400">Quotation</p>
                          {form.quotationNo === 'AUTO'
                            ? <p className="mt-1 text-[13px] text-slate-400">Number given on save</p>
                            : <p className="mt-1 text-[14px] font-semibold tracking-wide text-slate-800">{form.quotationNo}</p>}
                        </div>
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_TONE[form.status] || STATUS_TONE.Draft}`}>{form.status}</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <label className="block">
                          <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Issued</span>
                          <input type="date" value={form.quotationDate} onChange={(e) => set('quotationDate')(e.target.value)}
                            className="mt-0.5 w-full rounded-lg bg-slate-50 px-2 py-1.5 text-[12.5px] font-semibold text-slate-700 outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-slate-400" />
                        </label>
                        <label className="block">
                          <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Valid until</span>
                          <input type="date" value={form.validUntil} onChange={(e) => set('validUntil')(e.target.value)}
                            className="mt-0.5 w-full rounded-lg bg-slate-50 px-2 py-1.5 text-[12.5px] font-semibold text-slate-700 outline-none ring-1 ring-slate-200 focus:ring-2 focus:ring-slate-400" />
                        </label>
                      </div>
                    </div>

                    <div className="space-y-1 border-b border-dashed border-slate-200 px-5 py-4">
                      <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Bill to</p>
                      <p className="text-[14px] font-semibold text-slate-800">{form.customerName || '—'}</p>
                      <p className="text-[12.5px] text-slate-500">{[form.mobile, form.email].filter(Boolean).join(' · ') || 'No contact yet'}</p>
                      <p className="pt-2 text-[12.5px] leading-snug text-slate-600">
                        {form.service}{form.duration ? ` · ${form.duration}` : ''}{form.deliveryMode ? ` · ${form.deliveryMode}` : ''}
                      </p>
                      <p className="text-[12px] text-slate-400">Starts {prettyDate(form.startDate)}</p>
                    </div>

                    <div className="space-y-2 px-5 py-4">
                      <Row label="Subtotal" value={`₹${formatINR(subtotal)}`} />
                      <Row label={`GST (${num(form.gstPercent)}%)`} value={`₹${formatINR(gstAmount)}`} />
                      {num(form.discount) > 0 && <Row label="Discount" value={`− ₹${formatINR(num(form.discount))}`} />}
                      <div className="my-2 border-t border-slate-200" />
                      <Row label="Total" value={`₹${formatINR(finalAmount)}`} strong />
                      <div className="mt-3 rounded-xl bg-slate-50 p-3">
                        <Row label="Advance (to start)" value={`₹${formatINR(num(form.advance))}`} />
                        <Row label="Balance on delivery" value={`₹${formatINR(balance)}`} muted />
                      </div>
                    </div>

                    <div className="border-t border-slate-200 px-5 py-4">
                      <p className="mb-2 text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Status</p>
                      <Segmented value={form.status} options={QUOTATION_STATUS} onChange={set('status')} tone={STATUS_TONE} />
                      <p className="mt-3 text-[12px] text-slate-400">Prepared by <span className="font-semibold text-slate-600">{form.preparedBy || '—'}</span></p>
                    </div>
                  </div>
                </aside>
              </div>
              </fieldset>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-white px-6 py-3.5">
              <p className="text-[12px] text-slate-500">
                {readOnly ? 'View only. Only the super admin can edit quotations.'
                  : !canSave ? 'Add the client name and an amount to save.'
                  : editing ? 'Changes update this quotation; the number stays the same.'
                  : 'Saved to Quotations and linked to this lead. One quotation per lead; edit it later from the lead.'}
              </p>
              <div className="flex items-center gap-2.5">
                {editing && (
                  <button type="button" onClick={() => { if (!openQuotationPdf(form)) window.alert('Allow pop-ups for this site to download the PDF') }}
                    title="Download as PDF (what is on screen now)"
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50">
                    <Download size={15} /> Download PDF
                  </button>
                )}
                <button onClick={onClose}
                  className="rounded-xl px-5 py-2.5 text-[13px] font-semibold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-50">
                  {readOnly ? 'Close' : 'Cancel'}
                </button>
                {!readOnly && <button onClick={handleSave} disabled={!canSave || saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
                  <Save size={15} strokeWidth={2.2} /> {saving ? 'Saving…' : `${editing ? 'Update' : 'Save'} quotation · ₹${formatINR(finalAmount)}`}
                </button>}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
