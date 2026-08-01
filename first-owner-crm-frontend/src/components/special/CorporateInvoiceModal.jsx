import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Building2, Users, UserSquare2, Layers, Printer, IndianRupee } from 'lucide-react'
import Select from '../ui/Select'
import { Field, TextInput } from '../sms/fields'
import { formatINR } from '../../lib/format'
import { presetFor } from '../../data/quotation'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { openCorporateInvoice } from '../../lib/corporateInvoice'

const num = (v) => Number(String(v).replace(/,/g, '')) || 0

function ModeCard({ active, icon: Icon, title, desc, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 rounded-2xl border-2 p-4 text-left transition-all ${
        active ? 'border-brand-500 bg-brand-500/8 shadow-lg' : 'border-slate-200/70 bg-white/40 hover:border-brand-300'
      }`}
    >
      <div className="flex items-center gap-2">
        <div className={`grid h-9 w-9 place-items-center rounded-xl ${active ? 'bg-gradient-to-br from-brand-500 to-accent-400 text-white' : 'bg-slate-500/10 text-slate-500'}`}>
          <Icon size={17} />
        </div>
        <p className={`text-[13.5px] font-extrabold ${active ? 'text-brand-700' : 'text-slate-600'}`}>{title}</p>
      </div>
      <p className="mt-2 text-[11.5px] font-medium leading-snug text-slate-500">{desc}</p>
    </button>
  )
}

export default function CorporateInvoiceModal({ open, onClose, onDone }) {
  // Server-backed: wahi special forms + submissions jo Special Group section use karta hai
  const { rows: forms } = useCrmCollection('special_groups')
  const { rows: submissions } = useCrmCollection('special_submissions')
  const orgs = useMemo(() => forms.map((f) => ({ org: f.org, service: f.service, formType: f.formType, startDate: f.startDate })), [forms])
  const [orgName, setOrgName] = useState('')
  const [mode, setMode] = useState('individual')
  const [perPerson, setPerPerson] = useState('')
  const [gstPercent, setGstPercent] = useState('5')
  const [discount, setDiscount] = useState('0')

  const selected = orgs.find((o) => o.org === orgName) || null
  const participants = useMemo(
    () => (orgName ? submissions.filter((s) => s.org === orgName) : []),
    [orgName, submissions]
  )

  useEffect(() => {
    if (open) {
      const first = orgs[0]?.org || ''
      setOrgName(first)
      setMode('individual')
      setGstPercent('5')
      setDiscount('0')
    }
  }, [open, orgs])

  useEffect(() => {
    if (selected) setPerPerson(String(presetFor(selected.service).perPerson))
  }, [orgName]) // eslint-disable-line react-hooks/exhaustive-deps

  const pp = num(perPerson)
  const count = participants.length
  const gstEach = Math.round((pp * num(gstPercent)) / 100)
  const perInvoice = Math.max(0, pp + gstEach - num(discount))
  const groupNet = pp * count
  const groupGst = Math.round((groupNet * num(gstPercent)) / 100)
  const groupPayable = Math.max(0, groupNet + groupGst - num(discount))

  const generate = () => {
    if (!selected || count === 0) return
    const ok = openCorporateInvoice({
      org: selected.org,
      service: selected.service,
      serviceDate: selected.startDate,
      participants,
      mode,
      perPerson: pp,
      gstPercent: num(gstPercent),
      discount: num(discount),
    })
    onDone?.(ok, mode, count, selected.org)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[95] grid place-items-center p-3 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 27 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[93vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
          >
            <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-indigo-700 via-brand-600 to-accent-500 px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 backdrop-blur"><Building2 size={19} /></div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight">Corporate / Group Invoice</h3>
                  <p className="text-[12px] font-medium text-white/75">Har employee ka alag ya pure group ka ek invoice</p>
                </div>
              </div>
              <motion.button whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"><X size={18} /></motion.button>
            </div>

            <div className="scroll-area flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {/* Org select */}
              <Field label="Organization / Company" icon={Building2}>
                <Select value={orgName} onChange={(e) => setOrgName(e.target.value)}
                  options={orgs.map((o) => ({ value: o.org, label: `${o.org} · ${o.formType}` }))}
                  ariaLabel="Organization"
                  className="field rounded-2xl px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700" />
              </Field>

              {/* Org info */}
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/40 px-4 py-3 text-[12.5px] font-semibold text-slate-600">
                <span className="flex items-center gap-1.5"><Users size={14} className="text-brand-500" /> {count} participants</span>
                <span className="text-slate-300">·</span>
                <span>{selected?.service || '—'}</span>
                <span className="text-slate-300">·</span>
                <span>Date: {selected?.startDate || '—'}</span>
              </div>

              {/* Mode */}
              <div>
                <p className="mb-2 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">Invoice Mode</p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <ModeCard active={mode === 'individual'} icon={UserSquare2} onClick={() => setMode('individual')}
                    title="Individual" desc={`Har employee ko alag invoice — ${count} invoices banenge (ek-ek per page).`} />
                  <ModeCard active={mode === 'group'} icon={Layers} onClick={() => setMode('group')}
                    title="Group (Combined)" desc="Pure group ka ek hi combined invoice, saath me participant list." />
                </div>
              </div>

              {/* Amounts */}
              <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                <Field label="Per Person (Net)" icon={IndianRupee}><TextInput type="number" value={perPerson} onChange={setPerPerson} inputMode="numeric" /></Field>
                <Field label="GST %"><TextInput type="number" value={gstPercent} onChange={setGstPercent} inputMode="numeric" /></Field>
                <Field label="Discount"><TextInput type="number" value={discount} onChange={setDiscount} inputMode="numeric" /></Field>
              </div>

              {/* Preview */}
              <div className="rounded-2xl bg-gradient-to-r from-brand-500/8 to-accent-500/8 p-4">
                {mode === 'individual' ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[12px] font-bold text-slate-600">{count} separate invoices</p>
                      <p className="text-[11.5px] font-medium text-slate-400">Per employee: Net ₹{formatINR(pp)} + GST ₹{formatINR(gstEach)} − Disc ₹{formatINR(num(discount))}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Each Payable</p>
                      <p className="tnum text-[18px] font-extrabold text-emerald-600">₹{formatINR(perInvoice)}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[12px] font-bold text-slate-600">1 combined group invoice</p>
                      <p className="text-[11.5px] font-medium text-slate-400">Net ₹{formatINR(groupNet)} ({count}×₹{formatINR(pp)}) + GST ₹{formatINR(groupGst)} − Disc ₹{formatINR(num(discount))}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Group Payable</p>
                      <p className="tnum text-[18px] font-extrabold text-emerald-600">₹{formatINR(groupPayable)}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-white/50 bg-white/40 px-6 py-4">
              <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} onClick={onClose}
                className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors">Cancel</motion.button>
              <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={generate}
                disabled={count === 0}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg disabled:opacity-50"
                style={{ boxShadow: '0 10px 26px rgba(44,98,65,0.4)' }}>
                <Printer size={16} strokeWidth={2.4} /> Generate &amp; Print
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
