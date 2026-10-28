import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, FileText, User, Phone, Hash, MapPin, CalendarDays, IndianRupee, Save } from 'lucide-react'
import { Field, TextInput, SelectInput } from '../sms/fields'
import { formatINR } from '../../lib/format'
// Shared list — First Owner ke asli packages. Yahan apni copy mat banao, warna
// package add karne pe ye dropdown peeche reh jayega.
import { SERVICE_OPTIONS as SERVICES } from '../../data/services'

const PACKAGES = ['Ex. Ahmedabad', 'Ex. Surat', 'Ex. Vadodara', 'Ex. Rajkot', 'Ex. Gandhinagar']

const num = (v) => Number(String(v).replace(/,/g, '')) || 0
const EMPTY = {
  customer: '', mobile: '', regNo: '', service: SERVICES[0], serviceDate: '',
  package: PACKAGES[0], net: '', gstPercent: '5', discount: '0',
}

export default function AddInvoiceModal({ open, onClose, onSave, record = null }) {
  const [form, setForm] = useState(EMPTY)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (open) {
      setForm(record ? {
        customer: record.customer || '', mobile: record.mobile || '', regNo: record.regNo || '',
        service: record.service || SERVICES[0], serviceDate: record.serviceDate || '',
        package: record.package || PACKAGES[0], net: String(record.net ?? ''),
        gstPercent: String(record.gstPercent ?? '5'), discount: String(record.discount ?? '0'),
      } : EMPTY)
      setErr('')
    }
  }, [open, record])

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const net = num(form.net)
  const gstAmount = Math.round((net * num(form.gstPercent)) / 100)
  const finalPayable = Math.max(0, net + gstAmount - num(form.discount))

  const submit = () => {
    if (!form.customer.trim() || net <= 0) { setErr('Customer name and Net Package are required.'); return }
    onSave({
      ...form,
      net,
      gstPercent: num(form.gstPercent),
      discount: num(form.discount),
    })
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
            <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 backdrop-blur"><FileText size={19} /></div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight">{record ? 'Edit Invoice' : 'Add Manual Invoice'}</h3>
                  <p className="text-[12px] font-medium text-white/75">Net Package + GST − Discount = Final Payable</p>
                </div>
              </div>
              <motion.button whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"><X size={18} /></motion.button>
            </div>

            <div className="scroll-area flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid gap-x-4 gap-y-3 md:grid-cols-2">
                <Field label="Customer Name" icon={User}><TextInput value={form.customer} onChange={set('customer')} placeholder="Customer name" /></Field>
                <Field label="Mobile" icon={Phone} accent="text-accent-500"><TextInput value={form.mobile} onChange={set('mobile')} inputMode="numeric" placeholder="Mobile" /></Field>
                <Field label="Registration No" icon={Hash}><TextInput value={form.regNo} onChange={set('regNo')} placeholder="FO-REG-… (optional)" /></Field>
                <Field label="Start Date" icon={CalendarDays} accent="text-accent-500"><TextInput type="date" value={form.serviceDate} onChange={set('serviceDate')} /></Field>
                <Field label="Service / Package Name" icon={MapPin}><SelectInput value={form.service} onChange={set('service')} options={SERVICES} /></Field>
                <Field label="Package (Ex.)"><SelectInput value={form.package} onChange={set('package')} options={PACKAGES} /></Field>
              </div>

              <div className="grid gap-x-4 gap-y-3 md:grid-cols-3">
                <Field label="Net Package" icon={IndianRupee}><TextInput type="number" value={form.net} onChange={set('net')} inputMode="numeric" placeholder="0" /></Field>
                <Field label="GST %"><TextInput type="number" value={form.gstPercent} onChange={set('gstPercent')} inputMode="numeric" /></Field>
                <Field label="Discount"><TextInput type="number" value={form.discount} onChange={set('discount')} inputMode="numeric" /></Field>
              </div>

              {/* Live calc */}
              <div className="grid grid-cols-3 gap-3 rounded-2xl bg-gradient-to-r from-brand-500/8 to-accent-500/8 p-4">
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Net + GST</p>
                  <p className="tnum mt-1 text-[15px] font-extrabold text-slate-700">₹{formatINR(net + gstAmount)}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Discount</p>
                  <p className="tnum mt-1 text-[15px] font-extrabold text-rose-500">− ₹{formatINR(num(form.discount))}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Final Payable</p>
                  <p className="tnum mt-1 text-[16px] font-extrabold text-emerald-600">₹{formatINR(finalPayable)}</p>
                </div>
              </div>

              {err && <motion.p initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                className="rounded-xl bg-rose-500/10 px-3 py-2 text-[12.5px] font-semibold text-rose-600">{err}</motion.p>}
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-white/50 bg-white/40 px-6 py-4">
              <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} onClick={onClose}
                className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors">Cancel</motion.button>
              <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={submit}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
                style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
                <Save size={16} strokeWidth={2.4} /> {record ? 'Save Changes' : 'Create Invoice'}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
