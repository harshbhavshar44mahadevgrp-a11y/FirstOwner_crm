import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  IndianRupee, PartyPopper, ArrowRight, Search, PlusCircle, Pencil, ChevronDown,
  User, Hash, MapPin, CalendarPlus, CalendarClock, CreditCard, StickyNote,
} from 'lucide-react'
import FormModal from '../ui/FormModal'
import { Avatar } from '../staff/ui'
import { formatINR } from '../../lib/format'
import { apiCreate, apiUpdate } from '../../lib/crmApi'
import { PAY_MODES } from '../../data/accounts'
import { SERVICE_OPTIONS } from '../../data/services'
import { useCrmUI } from '../../context/CrmUI'

/*
 * CUSTOMER BAAKI PAYMENT — dashboard par poori detail + seedha entry.
 * Har client ki ek line: kitna deal, kitna aaya, kitna baaki, agla waada kab.
 * Line par click karo to us client ki saari kist ki history khul jaati hai.
 * Add / Update Receive Master khole bina hi ho jaata hai — likhna seedha
 * `receipts` me hota hai, wahi collection jise Receive Master use karta hai.
 */
const money = (n) => `₹${formatINR(n)}`
const today = () => new Date().toISOString().slice(0, 10)

const FIELDS = [
  { key: 'customer', label: 'Client Name', icon: User },
  { key: 'regNo', label: 'Order / Reg No', icon: Hash, placeholder: 'Optional' },
  { key: 'service', label: 'Service / Package', type: 'select', options: SERVICE_OPTIONS, icon: MapPin },
  { key: 'date', label: 'Payment Date', type: 'date', icon: CalendarPlus },
  { key: 'totalAmount', label: 'Total Deal (₹)', type: 'number', icon: IndianRupee, placeholder: 'Full amount, e.g. 50000' },
  { key: 'amount', label: 'Received So Far (₹)', type: 'number', icon: IndianRupee, placeholder: 'Advance / received' },
  { key: 'balance', label: 'Balance (₹)', type: 'number', icon: IndianRupee, placeholder: 'Calculated automatically' },
  { key: 'nextDate', label: 'Next Payment Date (Promised)', type: 'date', icon: CalendarClock },
  { key: 'mode', label: 'Payment Mode', type: 'select', options: PAY_MODES, icon: CreditCard },
  { key: 'remarks', label: 'Note', type: 'textarea', icon: StickyNote, full: true },
]

export default function CustomerDuesPanel({ rows = [], onNavigate, onSaved, embedded = false }) {
  const { toast } = useCrmUI()
  const [q, setQ] = useState('')
  const [modal, setModal] = useState(null)   // { row?, initial }
  const [openRow, setOpenRow] = useState(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return rows
    return rows.filter((r) => `${r.customer} ${r.regNo} ${r.service}`.toLowerCase().includes(s))
  }, [rows, q])

  const totals = useMemo(() => list.reduce((a, r) => ({
    total: a.total + r.total, received: a.received + r.received, pending: a.pending + r.pending,
  }), { total: 0, received: 0, pending: 0 }), [list])

  const openAdd = () => setModal({ row: null, initial: { date: today(), mode: 'UPI' } })

  const openEdit = (r) => setModal({
    row: r,
    initial: {
      customer: r.customer, regNo: r.regNo, service: r.service,
      date: r.lastDate || today(), totalAmount: r.total, amount: r.received,
      balance: r.pending, nextDate: r.nextDate || '', mode: r.mode || 'UPI',
      remarks: r.remarks || '',
    },
  })

  const save = async (v) => {
    const customer = String(v.customer || '').trim()
    if (!customer) { toast('Client name is required', 'error'); return }

    const amount = Number(v.amount) || 0
    const totalAmount = Number(v.totalAmount) || amount
    const balance = v.balance === '' || v.balance === undefined || v.balance === null
      ? Math.max(0, totalAmount - amount)
      : Number(v.balance) || 0
    const payload = { ...v, customer, amount, totalAmount, balance }

    try {
      if (modal.row?.receiptId) {
        await apiUpdate('receipts', modal.row.receiptId, payload)
        toast(`${customer} updated — balance ${money(balance)}`, 'success')
      } else {
        const d = new Date()
        const ym = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}`
        const receiptNo = `RCP-${ym}-${String(rows.length + 1).padStart(3, '0')}`
        await apiCreate('receipts', { ...payload, receiptNo })
        toast(`${customer} added — received ${money(amount)}, balance ${money(balance)}`, 'success')
      }
      setModal(null)
      onSaved?.()
    } catch (e) { toast(e.message, 'error') }
  }

  const Shell = embedded ? 'div' : motion.section

  return (
    <Shell
      {...(embedded ? {} : {
        initial: { opacity: 0, y: 24 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.55, delay: 0.05 },
      })}
      className={embedded
        ? 'flex min-h-0 flex-col'
        : 'glass-strong glass-sheen depth-2 mx-6 overflow-hidden rounded-3xl'}
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-white/50 px-5 py-4">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-sm">
          <IndianRupee size={17} strokeWidth={2.2} />
        </div>
        <div className="mr-auto">
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Customer Pending Payments</h3>
          <p className="text-[12px] font-medium text-slate-400">
            {rows.length} clients with pending payment · total {money(rows.reduce((s, r) => s + r.pending, 0))}
          </p>
        </div>
        {rows.length > 0 && (
          <label className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-1.5">
            <Search size={14} className="text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Client / Reg No dhundo"
              className="w-40 bg-transparent text-[12.5px] font-semibold text-slate-700 outline-none placeholder:font-medium placeholder:text-slate-400"
            />
          </label>
        )}
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-600 to-accent-500 px-3.5 py-2 text-[12.5px] font-bold text-white shadow-sm transition hover:brightness-110"
        >
          <PlusCircle size={15} /> Add New Client
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="m-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-emerald-300/60 bg-emerald-500/5 px-6 py-8 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
            <PartyPopper size={22} />
          </div>
          <p className="text-[14px] font-bold text-slate-700">No pending client payments</p>
          <p className="max-w-lg text-[12.5px] font-medium text-slate-400">
            Click "Add New Client" above or add an entry in Receive Master — the client will appear here.
          </p>
        </div>
      ) : (
        <div className={`scroll-area overflow-auto px-5 py-3 ${embedded ? 'flex-1' : 'max-h-[420px]'}`}>
          <table className="w-full min-w-[980px] border-separate border-spacing-y-1 text-[13px]">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                <th className="px-3 py-2 text-left">Client</th>
                <th className="px-3 py-2 text-left">Service</th>
                <th className="px-3 py-2 text-right">Total Deal</th>
                <th className="px-3 py-2 text-right">Aaya</th>
                <th className="px-3 py-2 text-right">Balance</th>
                <th className="px-3 py-2 text-center">Kist</th>
                <th className="px-3 py-2 text-center">Aakhri Payment</th>
                <th className="px-3 py-2 text-center">Agla Waada</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r, i) => {
                const key = r.receiptId || r.id || i
                const paidPct = r.total > 0 ? Math.min(100, Math.round((r.received / r.total) * 100)) : 0
                const open = openRow === key
                return [
                  <motion.tr
                    key={key}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, delay: Math.min(0.3, 0.03 * i) }}
                    onClick={() => setOpenRow(open ? null : key)}
                    className="cursor-pointer transition-colors hover:bg-white/60"
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <ChevronDown size={14} className={`shrink-0 text-slate-400 transition-transform ${open ? '' : '-rotate-90'}`} />
                        <Avatar name={r.customer} sub={r.regNo || 'Direct'} />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-600">{r.service || '—'}</td>
                    <td className="px-3 py-2.5 text-right font-bold text-slate-700">{money(r.total)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <span className="block font-bold text-emerald-600">{money(r.received)}</span>
                      <span className="text-[11px] font-semibold text-slate-400">{paidPct}% paid</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-rose-600">{money(r.pending)}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="inline-flex min-w-7 justify-center rounded-full bg-violet-500/12 px-2 py-0.5 text-[12px] font-bold text-violet-700">
                        {r.installments}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="block font-semibold text-slate-600">{r.lastDate || '—'}</span>
                      <span className="text-[11px] font-semibold text-slate-400">{r.mode || '—'}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {r.nextDate
                        ? <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[12px] font-bold text-amber-700">{r.nextDate}</span>
                        : <span className="text-[12px] font-semibold text-slate-300">—</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={(e) => { e.stopPropagation(); openEdit(r) }}
                          title="Update payment"
                          className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-bold text-slate-600 shadow-sm transition hover:bg-white"
                        >
                          <Pencil size={12} /> Update
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onNavigate?.('receive-master') }}
                          title="Open in Receive Master"
                          className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand-600 to-accent-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition hover:brightness-110"
                        >
                          Open <ArrowRight size={12} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>,

                  open && (
                    <tr key={`${key}-h`}>
                      <td colSpan={9} className="px-3 pb-3">
                        <div className="rounded-2xl bg-white/70 px-4 py-3">
                          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                            Payment history: {r.customer}
                          </p>
                          {(r.history || []).map((h, hi) => (
                            <div key={h.id || hi} className="grid grid-cols-[auto_1fr_auto_auto_auto] items-center gap-3 border-t border-slate-200/60 py-1.5 text-[12.5px] first:border-t-0">
                              <span className="font-semibold text-slate-500">{h.date || '—'}</span>
                              <span className="truncate font-medium text-slate-500">
                                {h.receiptNo || 'Receipt'}{h.remarks ? ` · ${h.remarks}` : ''}
                              </span>
                              <span className="font-semibold text-slate-400">{h.mode || '—'}</span>
                              <span className="text-right font-bold text-emerald-600">+{money(h.amount)}</span>
                              <span className="text-right font-bold text-rose-500">balance {money(h.balance)}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ),
                ]
              })}
              <tr className="text-[13px]">
                <td colSpan={2} className="rounded-l-xl bg-rose-500/10 px-3 py-2.5 font-extrabold text-slate-800">Total</td>
                <td className="bg-rose-500/10 px-3 py-2.5 text-right font-extrabold text-slate-800">{money(totals.total)}</td>
                <td className="bg-rose-500/10 px-3 py-2.5 text-right font-extrabold text-emerald-600">{money(totals.received)}</td>
                <td className="bg-rose-500/10 px-3 py-2.5 text-right font-extrabold text-rose-600">{money(totals.pending)}</td>
                <td colSpan={4} className="rounded-r-xl bg-rose-500/10" />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <FormModal
        open={Boolean(modal)}
        title={modal?.row ? `Payment Update — ${modal.row.customer}` : 'New Client Balance'}
        subtitle={modal?.row
          ? 'When a new amount comes in, increase "Received So Far" — the balance updates automatically'
          : 'Just client name, total deal and amount received'}
        fields={FIELDS}
        initial={modal?.initial || {}}
        saveLabel={modal?.row ? 'Update' : 'Add Client'}
        onSave={save}
        onClose={() => setModal(null)}
      />
    </Shell>
  )
}
