import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Send, Copy, Download, Landmark, MessageCircle, FileText } from 'lucide-react'
import PAYMENT_QR from '../../assets/paymentQr.js'
import { openInvoicePrint } from '../../lib/invoiceMasterTemplate'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { formatINR } from '../../lib/format'
import { useCrmUI } from '../../context/CrmUI'

/*
 * PAYMENT REQUEST — client ko "paisa bhejo" wala message bhejne ka form.
 * Receipt row se client ka naam, deal aur baaki apne aap bhar jaate hain;
 * Full / Half / apni marzi ka amount chuno, date daalo — message khud ban
 * jaata hai (bank details + UPI QR ke saath) aur WhatsApp par chala jaata hai.
 * Bank details Company Bank Accounts (banking) se aati hain, QR wahi hai jo
 * invoice par chhapta hai.
 */
const money = (n) => `₹${formatINR(n)}`
const addDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
const digits = (v) => String(v || '').replace(/\D/g, '')

const buildMessage = ({ customer, service, total, received, ask, dueDate, bank, note }) => {
  const lines = [
    `Namaste ${customer || 'Sir/Madam'},`,
    '',
    `First Owner Media ki taraf se payment reminder${service ? ` — ${service}` : ''}.`,
    `Total deal: ${money(total)}`,
    `Ab tak mila: ${money(received)}`,
    `*Ab dena hai: ${money(ask)}*`,
    dueDate ? `Last date: ${dueDate}` : '',
    '',
  ]
  if (bank?.bankName) {
    lines.push(
      'Bank details:',
      `Bank: ${bank.bankName}${bank.branch ? ` (${bank.branch})` : ''}`,
      bank.holder ? `Name: ${bank.holder}` : '',
      bank.accountNo ? `A/c No: ${bank.accountNo}` : '',
      bank.ifsc ? `IFSC: ${bank.ifsc}` : '',
      '',
    )
  }
  lines.push(
    'UPI ke liye QR neeche bheja hai — scan karke pay kar sakte ho.',
    note ? `\n${note}` : '',
    '',
    'Payment ke baad screenshot bhej dijiye, receipt turant bhej denge.',
    'Dhanyavaad 🙏',
    'First Owner Media',
  )
  return lines.filter((l) => l !== '').join('\n')
}

export default function PaymentRequestModal({ open, row, onClose }) {
  const { toast } = useCrmUI()
  const { rows: banks = [] } = useCrmCollection('banking', [])
  const { rows: customers = [] } = useCrmCollection('customers', [])

  const pending = Number(row?.balance) || 0
  const [ask, setAsk] = useState(pending)
  const [dueDate, setDueDate] = useState(addDays(3))
  const [mobile, setMobile] = useState('')
  const [note, setNote] = useState('')
  const [bankId, setBankId] = useState('')
  const [text, setText] = useState('')
  const [edited, setEdited] = useState(false)

  const bank = useMemo(
    () => banks.find((b) => String(b.id) === String(bankId)) || banks.find((b) => b.primary) || banks[0],
    [banks, bankId],
  )

  // Naya receipt khula — form dobara bhar do
  useEffect(() => {
    if (!open || !row) return
    setAsk(Number(row.balance) || 0)
    setDueDate(row.nextDate || addDays(3))
    setNote('')
    setEdited(false)
    const match = customers.find(
      (c) => String(c.name || c.customer || '').trim().toLowerCase() === String(row.customer || '').trim().toLowerCase(),
    )
    setMobile(digits(match?.mobile || match?.phone || row.mobile || ''))
  }, [open, row]) // eslint-disable-line react-hooks/exhaustive-deps

  // Message apne aap banta rehta hai jab tak user khud usme haath na lagaye
  useEffect(() => {
    if (!open || !row || edited) return
    setText(buildMessage({
      customer: row.customer, service: row.service,
      total: Number(row.totalAmount) || 0, received: Number(row.amount) || 0,
      ask, dueDate, bank, note,
    }))
  }, [open, row, ask, dueDate, bank, note, edited])

  if (!row) return null

  const half = Math.round(pending / 2)
  const send = () => {
    const m = digits(mobile)
    const to = m.length === 10 ? `91${m}` : m
    window.open(`https://wa.me/${to}?text=${encodeURIComponent(text)}`, '_blank')
  }
  /* Reminder ka A4 PDF — wahi layout jo Invoice Master chhapta hai, isliye
     company header, QR aur Payment Options sab pehle se set hain. Company
     profile Invoice Master localStorage me rakhta hai, wahin se uthate hain. */
  const makePdf = () => {
    let company = {}
    try { company = JSON.parse(localStorage.getItem('first-owner-invoice-company') || '{}') }
    catch { /* private mode */ }

    const ok = openInvoicePrint({
      company,
      client: { name: row.customer },
      invoiceNo: `REMINDER / ${row.receiptNo || ''}`,
      invoiceDate: new Date().toISOString().slice(0, 10),
      items: [{
        description: [
          `${row.service || 'Service'} — Payment Reminder`,
          `Total deal: ${money(Number(row.totalAmount) || 0)}`,
          `Ab tak mila: ${money(Number(row.amount) || 0)}`,
          `Baaki: ${money(pending)}`,
        ].join('\n'),
        qty: 1,
        rate: ask,
      }],
      paymentTerms: dueDate ? `Payment last date: ${dueDate}` : 'Payment turant apekshit hai.',
      paymentOptions: [
        bank?.bankName ? `Bank: ${bank.bankName}${bank.branch ? ` (${bank.branch})` : ''}` : '',
        bank?.holder ? `Name: ${bank.holder}` : '',
        bank?.accountNo ? `A/c No: ${bank.accountNo}` : '',
        bank?.ifsc ? `IFSC: ${bank.ifsc}` : '',
        'UPI: neeche QR scan karke pay kar sakte hain',
      ].filter(Boolean).join('\n'),
      terms: note || 'Payment ke baad screenshot bhej dijiye — receipt turant bhej denge.',
    })
    if (!ok) toast('Popup block ho gaya — is site ke liye popup allow karo', 'error')
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast('Message copy ho gaya', 'success') }
    catch { toast('Copy nahi hua, message select karke copy karo', 'warn') }
  }

  const AmtChip = ({ label, value }) => (
    <button
      onClick={() => setAsk(value)}
      className={`rounded-xl px-3 py-1.5 text-[12px] font-bold transition ${
        Number(ask) === value ? 'bg-brand-600 text-white shadow-sm' : 'bg-white/70 text-slate-600 hover:bg-white'
      }`}
    >
      {label}
    </button>
  )

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] grid place-items-center p-4"
        >
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            className="glass-strong depth-2 relative flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
          >
            <div className="flex items-center gap-3 border-b border-white/50 px-5 py-4">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm">
                <MessageCircle size={17} strokeWidth={2.2} />
              </div>
              <div className="mr-auto">
                <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">
                  Payment Request — {row.customer}
                </h3>
                <p className="text-[12px] font-medium text-slate-400">
                  Baaki {money(pending)} · {row.service || 'Service'} · {row.receiptNo}
                </p>
              </div>
              <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-xl bg-white/80 text-slate-500 shadow-sm transition hover:bg-white">
                <X size={16} />
              </button>
            </div>

            <div className="scroll-area grid flex-1 gap-4 overflow-auto p-5 md:grid-cols-[1.15fr_1fr]">
              {/* Left — kitna, kab, kis number par */}
              <div className="space-y-3">
                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">Kitna Payment Lena Hai</p>
                  <div className="mb-2 flex flex-wrap gap-2">
                    <AmtChip label={`Full ${money(pending)}`} value={pending} />
                    <AmtChip label={`Half ${money(half)}`} value={half} />
                  </div>
                  <input
                    type="number"
                    value={ask}
                    onChange={(e) => setAsk(Number(e.target.value) || 0)}
                    className="w-full rounded-xl bg-white/80 px-3.5 py-2.5 text-[14px] font-bold text-slate-800 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">Last Date</p>
                    <input
                      type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)}
                      className="w-full rounded-xl bg-white/80 px-3 py-2.5 text-[13px] font-semibold text-slate-700 outline-none"
                    />
                  </div>
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">WhatsApp Number</p>
                    <input
                      value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="10 digit"
                      className="w-full rounded-xl bg-white/80 px-3 py-2.5 text-[13px] font-semibold text-slate-700 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">Kis Bank Me Manga Rahe Ho</p>
                  <select
                    value={bank?.id || ''} onChange={(e) => setBankId(e.target.value)}
                    className="w-full rounded-xl bg-white/80 px-3 py-2.5 text-[13px] font-semibold text-slate-700 outline-none"
                  >
                    {banks.length === 0 && <option value="">Koi bank account nahi mila</option>}
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>{b.bankName} · {b.accountNo}</option>
                    ))}
                  </select>
                  {bank && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                      <Landmark size={13} /> {bank.holder || 'First Owner Media'} · {bank.accountNo} · {bank.ifsc}
                    </p>
                  )}
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">Apna Note (optional)</p>
                  <input
                    value={note} onChange={(e) => { setNote(e.target.value); setEdited(false) }}
                    placeholder="Jaise: Kal tak kar dijiye, kaam start karna hai"
                    className="w-full rounded-xl bg-white/80 px-3 py-2.5 text-[13px] font-semibold text-slate-700 outline-none"
                  />
                </div>

                <div className="rounded-2xl bg-white/70 p-3 text-center">
                  <img src={PAYMENT_QR} alt="Scan & Pay" className="mx-auto h-36 w-36 rounded-xl object-contain" />
                  <p className="mt-1 text-[11.5px] font-bold text-slate-500">Scan &amp; Pay QR</p>
                  <a
                    href={PAYMENT_QR} download={`payment-qr-${row.customer || 'client'}.png`}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11.5px] font-bold text-slate-600 shadow-sm transition hover:brightness-105"
                  >
                    <Download size={13} /> QR download karke bhejo
                  </a>
                </div>
              </div>

              {/* Right — jo message jayega */}
              <div className="flex min-h-[320px] flex-col">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  Message (apne aap bana hai — badal bhi sakte ho)
                </p>
                <textarea
                  value={text}
                  onChange={(e) => { setText(e.target.value); setEdited(true) }}
                  className="flex-1 resize-none rounded-2xl bg-white/80 p-3.5 text-[13px] font-medium leading-relaxed text-slate-700 outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/50 px-5 py-4">
              <button onClick={makePdf} className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-4 py-2 text-[12.5px] font-bold text-slate-600 shadow-sm transition hover:bg-white">
                <FileText size={14} /> PDF Banao
              </button>
              <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-4 py-2 text-[12.5px] font-bold text-slate-600 shadow-sm transition hover:bg-white">
                <Copy size={14} /> Copy
              </button>
              <button
                onClick={send}
                disabled={digits(mobile).length < 10}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2 text-[12.5px] font-bold text-white shadow-sm transition disabled:opacity-40 hover:brightness-110"
              >
                <Send size={14} /> WhatsApp Bhejo
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
