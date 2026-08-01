import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Wallet as WalletIcon, Plus, CreditCard, Smartphone, X, Check, ArrowDownLeft, ArrowUpRight,
  RotateCcw, ShieldCheck, TrendingUp, Landmark, Sparkles, BadgeIndianRupee,
} from 'lucide-react'
import CountUp from '../CountUp'
import { useCrmUI } from '../../context/CrmUI'
import { compactINR, formatINR } from '../../lib/format'
import { PAYMENT_METHODS, TOPUP_PRESETS } from '../../data/metaAds'

const TXN = {
  topup:  { icon: ArrowDownLeft, tint: 'text-emerald-600 bg-emerald-500/12', sign: '+' },
  spend:  { icon: ArrowUpRight,  tint: 'text-rose-600 bg-rose-500/12',       sign: '' },
  refund: { icon: RotateCcw,     tint: 'text-sky-600 bg-sky-500/12',         sign: '+' },
}

function AddFundsModal({ methods, onAdd, onClose }) {
  const [amount, setAmount] = useState(5000)
  const [methodId, setMethodId] = useState(methods.find((m) => m.primary)?.id || methods[0]?.id)
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 290, damping: 26 }} className="glass-strong depth-3 relative z-10 w-full max-w-md overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/50 bg-white/70 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md"><BadgeIndianRupee size={17} /></div>
            <div>
              <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Add Funds</h3>
              <p className="text-[12px] font-medium text-slate-500">Wallet me paise daalo — ads bina ruke chalte rahenge</p>
            </div>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 hover:bg-slate-500/10 transition-colors"><X size={17} /></button>
        </div>

        <div className="p-6">
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Amount</label>
          <div className="field flex items-center gap-1 rounded-2xl px-4 py-3">
            <span className="text-[22px] font-extrabold text-slate-400">₹</span>
            <input type="number" value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
              className="w-full bg-transparent text-[24px] font-extrabold text-slate-800 focus:outline-none tnum" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {TOPUP_PRESETS.map((p) => (
              <button key={p} onClick={() => setAmount(p)}
                className={`rounded-xl px-3 py-1.5 text-[12.5px] font-bold transition-all ${amount === p ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md' : 'glass text-slate-500 hover:text-slate-700'}`}>
                ₹{compactINR(p)}
              </button>
            ))}
          </div>

          <label className="mb-1.5 mt-5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Pay Using</label>
          <div className="space-y-2">
            {methods.map((m) => {
              const active = methodId === m.id
              return (
                <button key={m.id} onClick={() => setMethodId(m.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all ${active ? 'border-emerald-500 bg-emerald-500/6' : 'border-transparent glass hover:bg-white/60'}`}>
                  <div className={`grid h-9 w-9 place-items-center rounded-xl text-white shadow-sm ${m.type === 'upi' ? 'bg-gradient-to-br from-violet-500 to-purple-500' : 'bg-gradient-to-br from-slate-600 to-slate-800'}`}>
                    {m.type === 'upi' ? <Smartphone size={16} /> : <CreditCard size={16} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-slate-800">{m.brand}</p>
                    <p className="text-[11.5px] font-semibold text-slate-400">{m.type === 'upi' ? m.vpa : `•••• ${m.last4} · exp ${m.exp}`}</p>
                  </div>
                  {active && <Check size={17} className="text-emerald-600" />}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-white/50 bg-white/70 px-6 py-3.5 backdrop-blur">
          <button onClick={onClose} className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors">Cancel</button>
          <motion.button whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }} onClick={() => onAdd(amount, methods.find((m) => m.id === methodId))}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
            <Plus size={16} strokeWidth={2.6} /> Add ₹{formatINR(amount)}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default function Wallet({ account, setAccount, transactions, setTransactions }) {
  const { toast } = useCrmUI()
  const [adding, setAdding] = useState(false)
  const [addMethodOpen, setAddMethodOpen] = useState(false)
  const [methods, setMethods] = useState(PAYMENT_METHODS)
  const balance = account.balance

  const addMethod = (m) => {
    const id = 'pm' + Date.now().toString().slice(-5)
    setMethods((ms) => [{ id, primary: ms.length === 0, ...m }, ...ms])
    setAddMethodOpen(false)
    toast(`${m.brand} add ho gaya 💳`, 'success')
  }

  const addFunds = (amount, method) => {
    if (!amount || amount <= 0) { toast('Valid amount daalo', 'warn'); return }
    setAccount((a) => ({ ...a, balance: a.balance + amount }))
    const label = method?.type === 'upi' ? `Wallet Top-up (${method.brand})` : 'Wallet Top-up'
    const methodStr = method ? (method.type === 'upi' ? method.vpa : `${method.brand} •••• ${method.last4}`) : 'Card'
    setTransactions((t) => [{ id: 't' + Date.now(), type: 'topup', label, method: methodStr, amount, date: 'Just now', status: 'success' }, ...t])
    setAdding(false)
    toast(`₹${formatINR(amount)} add ho gaye ✅ — nayi balance ₹${formatINR(balance + amount)}`, 'success')
  }

  const usedPct = Math.round((account.spentThisMonth / account.spendCap) * 100)

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Balance card */}
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1877F2] via-indigo-600 to-violet-600 p-6 text-white shadow-xl lg:col-span-2"
          style={{ boxShadow: '0 20px 50px rgba(24,119,242,0.35)' }}>
          <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-cyan-300/20 blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.12em] text-white/70"><WalletIcon size={14} /> Wallet Balance</p>
              <p className="mt-2 text-[40px] font-extrabold leading-none tracking-tight"><CountUp value={balance} prefix="₹" /></p>
              <p className="mt-2 text-[12.5px] font-semibold text-white/70">{account.businessName} · {account.adAccountId}</p>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15 backdrop-blur"><Sparkles size={24} /></div>
          </div>
          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            <motion.button whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }} onClick={() => setAdding(true)}
              className="flex items-center gap-2 rounded-2xl bg-white px-5 py-2.5 text-[13.5px] font-extrabold text-[#1877F2] shadow-lg">
              <Plus size={17} strokeWidth={2.8} /> Add Funds
            </motion.button>
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white/80"><ShieldCheck size={14} /> Auto-recharge OFF</div>
          </div>
        </motion.div>

        {/* Summary */}
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08 }}
          className="glass-strong glass-sheen depth-2 flex flex-col justify-center gap-3 rounded-3xl p-5">
          {[
            { label: 'Spent This Month', value: `₹${formatINR(account.spentThisMonth)}`, icon: TrendingUp, grad: 'from-rose-500 to-pink-500' },
            { label: 'Credit Line', value: `₹${formatINR(account.creditLine)}`, icon: Landmark, grad: 'from-sky-500 to-blue-500' },
            { label: 'Monthly Spend Cap', value: `₹${formatINR(account.spendCap)}`, icon: ShieldCheck, grad: 'from-violet-500 to-purple-500' },
          ].map((s) => {
            const Icon = s.icon
            return (
              <div key={s.label} className="flex items-center gap-3">
                <div className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${s.grad} text-white shadow-sm`}><Icon size={15} /></div>
                <div>
                  <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{s.label}</p>
                  <p className="text-[16px] font-extrabold text-slate-800 tnum">{s.value}</p>
                </div>
              </div>
            )
          })}
          <div className="mt-1">
            <div className="h-2 overflow-hidden rounded-full bg-slate-200/70">
              <motion.div initial={{ width: 0 }} animate={{ width: `${usedPct}%` }} transition={{ duration: 1 }} className="h-full rounded-full bg-gradient-to-r from-[#1877F2] to-violet-500" />
            </div>
            <p className="mt-1.5 text-[11px] font-semibold text-slate-400">{usedPct}% of spend cap used</p>
          </div>
        </motion.div>
      </div>

      {/* Payment methods */}
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.12 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold tracking-tight text-slate-800"><CreditCard size={17} className="text-[#1877F2]" /> Payment Methods</h3>
          <button onClick={() => setAddMethodOpen(true)} className="flex items-center gap-1.5 rounded-xl glass px-3 py-1.5 text-[12.5px] font-bold text-slate-600 hover:text-[#1877F2] transition-colors"><Plus size={14} /> Add</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {methods.map((m, i) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 + i * 0.05 }}
              className="glass shine glass-sheen relative overflow-hidden rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <div className={`grid h-10 w-10 place-items-center rounded-xl text-white shadow-sm ${m.type === 'upi' ? 'bg-gradient-to-br from-violet-500 to-purple-500' : 'bg-gradient-to-br from-slate-600 to-slate-800'}`}>
                  {m.type === 'upi' ? <Smartphone size={17} /> : <CreditCard size={17} />}
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-extrabold text-slate-800">{m.brand}</p>
                  <p className="text-[11.5px] font-semibold text-slate-400">{m.type === 'upi' ? m.vpa : `•••• ${m.last4}`}</p>
                </div>
              </div>
              {m.primary && <span className="absolute right-3 top-3 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Primary</span>}
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Transactions */}
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.16 }}
        className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl">
        <div className="flex items-center gap-2 border-b border-white/50 px-5 py-4">
          <RotateCcw size={17} className="text-[#1877F2]" />
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Transaction History</h3>
        </div>
        <div className="divide-y divide-white/50">
          <AnimatePresence initial={false}>
            {transactions.map((t, i) => {
              const meta = TXN[t.type] || TXN.spend
              const Icon = meta.icon
              return (
                <motion.div key={t.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, delay: Math.min(i * 0.03, 0.3) }} className="row-glow flex items-center gap-3 px-5 py-3.5 hover:bg-white/40 transition-colors">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${meta.tint}`}><Icon size={16} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-slate-800">{t.label}</p>
                    <p className="truncate text-[11.5px] font-semibold text-slate-400">{t.method} · {t.date}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[14px] font-extrabold tnum ${t.amount > 0 ? 'text-emerald-600' : 'text-slate-700'}`}>
                      {t.amount > 0 ? '+' : '−'}₹{formatINR(Math.abs(t.amount))}
                    </p>
                    <p className="text-[11px] font-bold capitalize text-emerald-500">{t.status}</p>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      </motion.div>

      <AnimatePresence>{adding && <AddFundsModal methods={methods} onAdd={addFunds} onClose={() => setAdding(false)} />}</AnimatePresence>
      <AnimatePresence>{addMethodOpen && <AddMethodModal onAdd={addMethod} onClose={() => setAddMethodOpen(false)} />}</AnimatePresence>
    </div>
  )
}

function AddMethodModal({ onAdd, onClose }) {
  const [type, setType] = useState('card')
  const [brand, setBrand] = useState('')
  const [last4, setLast4] = useState('')
  const [exp, setExp] = useState('')
  const [vpa, setVpa] = useState('')

  const submit = () => {
    if (type === 'card') onAdd({ type: 'card', brand: brand.trim() || 'New Card', last4: last4.slice(-4) || '0000', exp: exp || '01/29' })
    else onAdd({ type: 'upi', brand: brand.trim() || 'UPI', vpa: vpa.trim() || 'name@bank' })
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 290, damping: 26 }} className="glass-strong depth-3 relative z-10 w-full max-w-md overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/50 bg-white/70 px-6 py-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-md"><CreditCard size={16} /></div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Add Payment Method</h3>
          </div>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-300/60 hover:bg-slate-500/10 transition-colors"><X size={17} /></button>
        </div>

        <div className="space-y-3.5 p-6">
          <div className="flex gap-2">
            {[{ id: 'card', label: 'Card', icon: CreditCard }, { id: 'upi', label: 'UPI', icon: Smartphone }].map((t) => {
              const Icon = t.icon
              return (
                <button key={t.id} onClick={() => setType(t.id)}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-bold transition-all ${type === t.id ? 'bg-gradient-to-r from-[#1877F2] to-indigo-500 text-white shadow-md' : 'glass text-slate-500'}`}>
                  <Icon size={15} /> {t.label}
                </button>
              )
            })}
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">{type === 'card' ? 'Card / Bank Name' : 'UPI App'}</label>
            <div className="field flex items-center rounded-xl px-3 py-2.5">
              <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={type === 'card' ? 'e.g. HDFC Visa' : 'e.g. Google Pay'}
                className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
            </div>
          </div>

          {type === 'card' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Last 4 digits</label>
                <div className="field flex items-center rounded-xl px-3 py-2.5">
                  <input value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="4821"
                    className="w-full bg-transparent font-mono text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Expiry</label>
                <div className="field flex items-center rounded-xl px-3 py-2.5">
                  <input value={exp} onChange={(e) => setExp(e.target.value)} placeholder="08/28"
                    className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">UPI ID (VPA)</label>
              <div className="field flex items-center rounded-xl px-3 py-2.5">
                <input value={vpa} onChange={(e) => setVpa(e.target.value)} placeholder="firstowner@okhdfcbank"
                  className="w-full bg-transparent font-mono text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-white/50 bg-white/70 px-6 py-3.5 backdrop-blur">
          <button onClick={onClose} className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors">Cancel</button>
          <motion.button whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }} onClick={submit}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#1877F2] to-indigo-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg">
            <Check size={16} /> Add Method
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  )
}
