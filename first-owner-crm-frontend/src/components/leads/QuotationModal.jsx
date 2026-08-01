import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X, FileText, UserRound, Route, Calculator, Package, UserCheck, BadgeCheck,
  StickyNote, Save, IndianRupee, CheckCircle2, XCircle, ListChecks,
} from 'lucide-react'
import { Field, TextInput, TextArea, SelectInput } from '../sms/fields'
import ListEditor from './ListEditor'
import {
  QUOTATION_STATUS, presetFor, computeAmounts, num, buildQuotationFromLead,
} from '../../data/quotation'
import { SERVICES } from '../../data/leads'
import { formatINR } from '../../lib/format'

function Section({ icon: Icon, title, children }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500/12 to-transparent px-3 py-2">
        <span className="h-4 w-1 rounded-full bg-gradient-to-b from-brand-500 to-accent-400" />
        <Icon size={14} className="text-brand-600" strokeWidth={2.3} />
        <h4 className="text-[13px] font-extrabold tracking-tight text-slate-700">{title}</h4>
      </div>
      {children}
    </div>
  )
}

export default function QuotationModal({ open, lead, onClose, onSave }) {
  const [form, setForm] = useState(() => buildQuotationFromLead(lead))

  useEffect(() => {
    if (open) setForm(buildQuotationFromLead(lead))
  }, [open, lead])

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

  const handleSave = () => onSave?.(form)

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-3 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          />

          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95, rotateX: -6 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="glass-strong depth-3 relative z-10 flex max-h-[93vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 backdrop-blur">
                  <FileText size={20} strokeWidth={2.2} />
                </div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight">Add — First Owner Quotation Generation Form</h3>
                  <p className="text-[12px] font-medium text-white/75">First Owner</p>
                </div>
              </div>
              <motion.button
                whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                <X size={18} />
              </motion.button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Quotation Details */}
              <Section icon={FileText} title="Quotation Details">
                <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="Quotation No"><TextInput value={form.quotationNo} disabled /></Field>
                  <Field label="Quotation Date"><TextInput type="date" value={form.quotationDate} onChange={set('quotationDate')} /></Field>
                  <Field label="Valid Until"><TextInput type="date" value={form.validUntil} onChange={set('validUntil')} /></Field>
                </div>
              </Section>

              {/* Customer Details */}
              <Section icon={UserRound} title="Customer Details">
                <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="Customer Name"><TextInput value={form.customerName} onChange={set('customerName')} placeholder="Customer name" /></Field>
                  <Field label="Mobile"><TextInput value={form.mobile} onChange={set('mobile')} inputMode="numeric" placeholder="Mobile number" /></Field>
                  <Field label="Email"><TextInput type="email" value={form.email} onChange={set('email')} placeholder="Optional" /></Field>
                </div>
              </Section>

              {/* Service Details */}
              <Section icon={Route} title="Service Details">
                <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="Service Name"><SelectInput value={form.service} onChange={onServiceChange} options={SERVICES} /></Field>
                  <Field label="Service Date"><TextInput type="date" value={form.startDate} onChange={set('startDate')} /></Field>
                  <Field label="Duration"><TextInput value={form.duration} onChange={set('duration')} placeholder="e.g. 1 Day" /></Field>
                </div>
                <div className="mt-3 grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="No Of Persons"><TextInput type="number" value={form.persons} onChange={onPersonsChange} inputMode="numeric" /></Field>
                  <Field label="Delivery Mode" className="md:col-span-2">
                    <TextArea value={form.deliveryMode} onChange={set('deliveryMode')} rows={1} placeholder="Remote / On-site / Hybrid" />
                  </Field>
                </div>
              </Section>

              {/* Amount Details */}
              <Section icon={Calculator} title="Amount Details">
                <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="Package Amount"><TextInput type="number" value={form.packageAmount} onChange={setMoney('packageAmount')} inputMode="numeric" /></Field>
                  <Field label="Subtotal"><TextInput value={formatINR(subtotal)} disabled /></Field>
                  <Field label="GST %"><TextInput type="number" value={form.gstPercent} onChange={setMoney('gstPercent')} inputMode="numeric" /></Field>
                  <Field label="GST Amount"><TextInput value={formatINR(gstAmount)} disabled /></Field>
                  <Field label="Discount"><TextInput type="number" value={form.discount} onChange={setMoney('discount')} inputMode="numeric" /></Field>
                  <Field label="Final Amount">
                    <TextInput value={formatINR(finalAmount)} disabled right={<IndianRupee size={13} className="text-emerald-500" />} />
                  </Field>
                </div>
                <div className="mt-3 grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="Advance Required"><TextInput type="number" value={form.advance} onChange={set('advance')} inputMode="numeric" /></Field>
                  <div className="flex items-end md:col-span-2">
                    <div className="flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 px-4 py-2.5">
                      <span className="text-[12px] font-bold uppercase tracking-wide text-slate-500">Final Payable</span>
                      <span className="text-[18px] font-extrabold text-emerald-600">₹{formatINR(finalAmount)}</span>
                    </div>
                  </div>
                </div>
              </Section>

              {/* Package Details */}
              <Section icon={Package} title="Package Details">
                <div className="grid gap-4 lg:grid-cols-2">
                  <Field label="Inclusions" icon={CheckCircle2} accent="text-emerald-500">
                    <ListEditor items={form.inclusions} onChange={set('inclusions')} variant="include" placeholder="Add an inclusion…" />
                  </Field>
                  <Field label="Exclusions" icon={XCircle} accent="text-rose-500">
                    <ListEditor items={form.exclusions} onChange={set('exclusions')} variant="exclude" placeholder="Add an exclusion…" />
                  </Field>
                </div>
                <Field label="Terms & Conditions" icon={ListChecks} className="mt-3">
                  <ListEditor items={form.terms} onChange={set('terms')} variant="term" placeholder="Add a term…" />
                </Field>
              </Section>

              {/* Team Details */}
              <Section icon={UserCheck} title="Team Details">
                <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="Prepared By"><TextInput value={form.preparedBy} disabled /></Field>
                </div>
              </Section>

              {/* Status */}
              <Section icon={BadgeCheck} title="Quotation Status">
                <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                  <Field label="Status"><SelectInput value={form.status} onChange={set('status')} options={QUOTATION_STATUS} /></Field>
                </div>
              </Section>

              {/* Notes */}
              <Section icon={StickyNote} title="Notes">
                <Field label="Notes">
                  <TextArea value={form.notes} onChange={set('notes')} rows={2} placeholder="Any internal notes for this quotation…" />
                </Field>
              </Section>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-white/50 bg-white/40 px-6 py-4">
              <motion.button
                whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="rounded-2xl border border-slate-300/70 bg-white/60 px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white transition-colors"
              >
                Cancel
              </motion.button>
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
                onClick={handleSave}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg"
                style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
              >
                <Save size={16} strokeWidth={2.4} /> Save
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
