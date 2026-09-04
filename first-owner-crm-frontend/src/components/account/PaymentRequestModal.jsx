import { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Send, Copy, Download, Landmark, MessageCircle, FileText, ImagePlus } from 'lucide-react'
import PAYMENT_QR from '../../assets/paymentQr.js'
import { openReminderPrint } from '../../lib/paymentReminderTemplate'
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
const BANK_KEY = 'first-owner-payment-bank'
const BLANK_BANK = { holder: '', bankName: '', branch: '', accountNo: '', ifsc: '', upiId: '' }
const loadBank = () => {
  try { return { ...BLANK_BANK, ...JSON.parse(localStorage.getItem(BANK_KEY) || '{}') } }
  catch { return BLANK_BANK }
}
const addDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
const digits = (v) => String(v || '').replace(/\D/g, '')

const niceDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? String(iso)
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/* WhatsApp me *bold* aur khaali line hi formatting hai — usi hisaab se likha. */
const buildMessage = ({ customer, service, total, received, ask, dueDate, bank, note }) => {
  const bankBlock = [
    bank.holder && `Name: ${bank.holder}`,
    bank.bankName && `Bank: ${bank.bankName}${bank.branch ? `, ${bank.branch}` : ''}`,
    bank.accountNo && `A/c No: ${bank.accountNo}`,
    bank.ifsc && `IFSC: ${bank.ifsc}`,
    bank.upiId && `UPI: ${bank.upiId}`,
  ].filter(Boolean)

  return [
    `Namaste ${customer || 'Sir/Madam'} 🙏`,
    '',
    `*First Owner Media* ki taraf se payment reminder${service ? ` — ${service}` : ''}.`,
    '',
    '*Hisaab*',
    `Total deal   : ${money(total)}`,
    `Ab tak mila  : ${money(received)}`,
    `*Baaki dena  : ${money(ask)}*`,
    dueDate ? `Last date    : ${niceDate(dueDate)}` : '',
    bankBlock.length ? ['', '*Payment kahan bhejein*', ...bankBlock].join('\n') : '',
    '',
    'UPI se dena ho to QR bhi bheja hai — scan karke pay kar dijiye.',
    note ? `\n${note}` : '',
    '',
    'Payment ke baad screenshot bhej dijiye — receipt turant bhej denge.',
    'Dhanyavaad,',
    '*First Owner Media*',
  ].filter((l) => l !== '').join('\n')
}

/* Component ke bahar rakha hai — andar banate to har keystroke pe naya
   component banta aur input ka focus ud jaata. */
function BankField({ label, value, onChange, full }) {
  return (
    <label className={full ? 'col-span-2' : ''}>
      <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{label}</span>
      <input
        value={value || ''} onChange={onChange}
        className="w-full rounded-lg bg-white/85 px-2.5 py-2 text-[12.5px] font-semibold text-slate-700 outline-none"
      />
    </label>
  )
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
  const [bank, setBank] = useState(loadBank)      // haath se bhare hue account details
  const [qr, setQr] = useState(PAYMENT_QR)
  const [text, setText] = useState('')
  const [edited, setEdited] = useState(false)

  // Jo bhara hai wo agli baar apne aap aa jaye
  useEffect(() => {
    try { localStorage.setItem(BANK_KEY, JSON.stringify(bank)) } catch { /* private mode */ }
  }, [bank])

  // Saved account chuna to fields usse bhar do (baad me edit kar sakte ho)
  useEffect(() => {
    const b = banks.find((x) => String(x.id) === String(bankId))
    if (!b) return
    setBank({
      holder: b.holder || '', bankName: b.bankName || '', branch: b.branch || '',
      accountNo: b.accountNo || '', ifsc: b.ifsc || '', upiId: b.upiId || '',
    })
  }, [bankId, banks])

  const setBankKey = (k) => (e) => setBank((s) => ({ ...s, [k]: e.target.value }))

  // Apna QR — file ko data-URI bana lete hain, taaki PDF/print me bhi chale
  const pickQr = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const r = new FileReader()
    r.onload = () => setQr(String(r.result))
    r.readAsDataURL(f)
  }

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
  /* Reminder ka apna A4 design (invoice se alag) — due amount bada, kitna
     chuka wo progress bar, hisaab, bank + QR. Company profile Invoice Master
     localStorage me rakhta hai; bank wahi jo upar chuna hai. */
  const makePdf = () => {
    let company = {}
    try { company = JSON.parse(localStorage.getItem('first-owner-invoice-company') || '{}') }
    catch { /* private mode */ }

    const ok = openReminderPrint({
      company: {
        ...company,
        bankName: bank.bankName, branch: bank.branch, upiId: bank.upiId,
        holder: bank.holder || company.name, accountNo: bank.accountNo, ifsc: bank.ifsc,
      },
      client: row.customer,
      regNo: row.regNo,
      service: row.service,
      ref: row.receiptNo ? `Ref: ${row.receiptNo}` : '',
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate,
      total: Number(row.totalAmount) || 0,
      received: Number(row.amount) || 0,
      due: ask,
      note,
      paymentQr: qr,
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

                <div className="rounded-2xl bg-white/60 p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <Landmark size={14} className="text-slate-400" />
                    <p className="mr-auto text-[11px] font-bold uppercase tracking-wide text-slate-400">Account Information</p>
                    {banks.length > 0 && (
                      <select
                        value={bankId} onChange={(e) => setBankId(e.target.value)}
                        className="max-w-[150px] rounded-lg bg-white/80 px-2 py-1 text-[11.5px] font-bold text-slate-600 outline-none"
                      >
                        <option value="">Saved account chuno</option>
                        {banks.map((b) => (
                          <option key={b.id} value={b.id}>{b.bankName} · {b.accountNo}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <BankField label="Account Holder" value={bank.holder} onChange={setBankKey('holder')} full />
                    <BankField label="Bank Name" value={bank.bankName} onChange={setBankKey('bankName')} />
                    <BankField label="Branch" value={bank.branch} onChange={setBankKey('branch')} />
                    <BankField label="Account Number" value={bank.accountNo} onChange={setBankKey('accountNo')} />
                    <BankField label="IFSC Code" value={bank.ifsc} onChange={setBankKey('ifsc')} />
                    <BankField label="UPI ID (optional)" value={bank.upiId} onChange={setBankKey('upiId')} full />
                  </div>
                  <p className="mt-2 text-[11px] font-medium text-slate-400">
                    Ye details yahin yaad rah jaati hain — agli baar apne aap bhar jayengi.
                  </p>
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
                  <img src={qr} alt="Scan & Pay" className="mx-auto h-36 w-36 rounded-xl object-contain" />
                  <p className="mt-1 text-[11.5px] font-bold text-slate-500">
                    Scan &amp; Pay QR {qr !== PAYMENT_QR && '(apna)'}
                  </p>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11.5px] font-bold text-slate-600 shadow-sm transition hover:brightness-105">
                      <ImagePlus size={13} /> Dusra QR daalo
                      <input type="file" accept="image/*" className="hidden" onChange={pickQr} />
                    </label>
                    {qr !== PAYMENT_QR && (
                      <button
                        onClick={() => setQr(PAYMENT_QR)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11.5px] font-bold text-rose-500 shadow-sm transition hover:brightness-105"
                      >
                        <X size={13} /> Hatao
                      </button>
                    )}
                    <a
                      href={qr} download={`payment-qr-${row.customer || 'client'}.png`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[11.5px] font-bold text-slate-600 shadow-sm transition hover:brightness-105"
                    >
                      <Download size={13} /> Download
                    </a>
                  </div>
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
