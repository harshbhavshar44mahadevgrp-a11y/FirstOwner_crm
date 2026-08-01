import { useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Route, Boxes } from 'lucide-react'
import { formatINR } from '../../lib/format'
import { buildCustomerDetail } from '../../lib/customerDetail'
import ReferralCreditSection from './ReferralCreditSection'
import CustomerTimeline from './CustomerTimeline'

/* A single boxed label/value field (matches the live CRM detail layout) */
function Field({ label, value, full, tone }) {
  const toneClass =
    tone === 'green' ? 'text-emerald-600' :
    tone === 'red' ? 'text-rose-500' :
    tone === 'brand' ? 'text-brand-600' : 'text-slate-800'
  return (
    <div className={`rounded-xl border border-slate-200/80 bg-white/70 px-3.5 py-2.5 ${full ? 'sm:col-span-2' : ''}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">{label}</p>
      <p className={`mt-1 break-words text-[13.5px] font-bold ${toneClass}`}>{value ?? '-'}</p>
    </div>
  )
}

function HistoryBlock({ label, icon: Icon, text }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white/70 p-3.5">
      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-brand-600">
        <Icon size={12} /> {label}
      </p>
      <p className="scroll-area max-h-44 overflow-y-auto whitespace-pre-wrap break-words text-[11.5px] font-medium leading-relaxed text-slate-600">
        {text || '-'}
      </p>
    </div>
  )
}

export default function CustomerDetailModal({ customer, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <AnimatePresence>
      {customer && (() => {
        const d = buildCustomerDetail(customer)
        return (
          <motion.div
            className="fixed inset-0 z-[90] grid place-items-center p-3 sm:p-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />

            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 270, damping: 26 }}
              className="glass-strong depth-3 relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
            >
              {/* Title bar */}
              <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-teal-700 to-emerald-700 px-5 py-3 text-white">
                <div>
                  <p className="text-[14px] font-extrabold leading-none">First Owner Customer Details</p>
                  <p className="mt-1 text-[11px] font-medium text-white/70">First Owner</p>
                </div>
                <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg bg-white/15 hover:bg-white/25 transition-colors">
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <div className="scroll-area flex-1 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="ID" value={d.id} />
                  <Field label="Manual ID" value={d.manualId} />
                  <Field label="Customer Name" value={d.name} tone="brand" />
                  <Field label="Mobile" value={<span className="tnum">{d.mobile}</span>} />
                  <Field label="WhatsApp" value={d.whatsapp} />
                  <Field label="Email" value={d.email} />
                  <Field label="City" value={d.city} />
                  <div className="hidden sm:block" />
                  <Field label="Address" value={d.address} full />

                  <Field label="Customer Type" value={d.type} />
                  <Field label="Source" value={d.source} />
                  <Field label="Customer Status" value={d.status} tone="brand" />
                  <Field label="Total Orders" value={d.orders} />
                  <Field label="Total Qty / Team Size" value={d.persons} />
                  <Field label="Total Business" value={`₹${formatINR(d.business)}`} />
                  <Field label="Total Paid" value={`₹${formatINR(d.paid)}`} tone="green" />
                  <Field label="Total Pending" value={`₹${formatINR(d.pending)}`} tone={d.pending > 0 ? 'red' : undefined} />
                  <Field label="Total Refund" value={`₹${formatINR(d.refund)}`} />
                  <Field label="Latest Order Status" value={d.latestOrderStatus} tone="green" />
                  <Field label="Payment History" value={d.paymentHistory} />
                  <Field label="Last Service / Requirement" value={d.lastService} tone="brand" />
                  <Field label="Last Service Date" value={<span className="tnum">{d.lastOrderDate}</span>} />
                  <Field label="Lead Count" value={d.leadCount} />
                  <Field label="Last Follow-up" value={d.lastFollowUp} />
                  <Field label="Assigned To" value={d.assignedTo} tone="brand" />
                </div>

                {/* History blocks */}
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <HistoryBlock label="Order & Service History" icon={Route} text={d.serviceHistory} />
                  <HistoryBlock label="Service Package History" icon={Boxes} text={d.packageHistory} />
                </div>

                {/* Referral program + credit notes */}
                <ReferralCreditSection customer={customer} />

                {/* Customer 360 — poora itihaas date-wise */}
                <CustomerTimeline customer={customer} />
              </div>

              {/* Footer */}
              <div className="flex shrink-0 justify-end border-t border-white/50 bg-white/50 px-5 py-3">
                <motion.button
                  whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                  onClick={onClose}
                  className="glass rounded-2xl px-6 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors"
                >
                  Close
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )
      })()}
    </AnimatePresence>
  )
}
