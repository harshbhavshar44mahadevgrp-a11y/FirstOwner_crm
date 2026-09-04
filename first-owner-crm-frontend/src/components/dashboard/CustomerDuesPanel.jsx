import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { IndianRupee, PartyPopper, ArrowRight, Search } from 'lucide-react'
import { formatINR } from '../../lib/format'

/*
 * CUSTOMER BAAKI PAYMENT — dashboard par poori detail.
 * KPI sirf total baaki batata tha; yahan har client ki line hai: kitna deal,
 * kitna aaya, kitna baaki, kitni kist me aaya aur aakhri payment kab hui.
 * Rows Receive Master se aate hain (useDashboardData ka customerDues).
 */
const money = (n) => `₹${formatINR(n)}`

export default function CustomerDuesPanel({ rows = [], onNavigate }) {
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return rows
    return rows.filter((r) =>
      `${r.customer} ${r.regNo} ${r.service}`.toLowerCase().includes(s))
  }, [rows, q])

  const totals = useMemo(() => list.reduce((a, r) => ({
    total: a.total + r.total, received: a.received + r.received, pending: a.pending + r.pending,
  }), { total: 0, received: 0, pending: 0 }), [list])

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.05 }}
      className="glass-strong glass-sheen depth-2 mx-6 overflow-hidden rounded-3xl"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-white/50 px-5 py-4">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-sm">
          <IndianRupee size={17} strokeWidth={2.2} />
        </div>
        <div className="mr-auto">
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Customer Baaki Payment</h3>
          <p className="text-[12px] font-medium text-slate-400">
            {rows.length} client ka payment baaki · kul {money(rows.reduce((s, r) => s + r.pending, 0))}
          </p>
        </div>
        {rows.length > 0 && (
          <label className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-1.5">
            <Search size={14} className="text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Client / Reg No dhundo"
              className="w-44 bg-transparent text-[12.5px] font-semibold text-slate-700 outline-none placeholder:font-medium placeholder:text-slate-400"
            />
          </label>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="m-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-emerald-300/60 bg-emerald-500/5 px-6 py-8 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md">
            <PartyPopper size={22} />
          </div>
          <p className="text-[14px] font-bold text-slate-700">Kisi client ka payment baaki nahi</p>
          <p className="max-w-lg text-[12.5px] font-medium text-slate-400">
            Receive Master me balance wali entry aate hi client yahan dikhega.
          </p>
        </div>
      ) : (
        <div className="scroll-area max-h-[420px] overflow-auto px-5 py-3">
          <table className="w-full min-w-[860px] border-separate border-spacing-y-1 text-[13px]">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                <th className="px-3 py-2 text-left">Client</th>
                <th className="px-3 py-2 text-left">Service</th>
                <th className="px-3 py-2 text-right">Total Deal</th>
                <th className="px-3 py-2 text-right">Aaya</th>
                <th className="px-3 py-2 text-right">Baaki</th>
                <th className="px-3 py-2 text-center">Kist</th>
                <th className="px-3 py-2 text-center">Aakhri Payment</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r, i) => {
                const paidPct = r.total > 0 ? Math.min(100, Math.round((r.received / r.total) * 100)) : 0
                return (
                  <motion.tr
                    key={r.id || i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, delay: Math.min(0.3, 0.03 * i) }}
                    className="rounded-xl transition-colors hover:bg-white/60"
                  >
                    <td className="px-3 py-2.5">
                      <span className="block font-bold text-slate-800">{r.customer}</span>
                      <span className="text-[11.5px] font-semibold text-slate-400">{r.regNo || 'Direct'}</span>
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
                    <td className="px-3 py-2.5 text-right">
                      <button
                        onClick={() => onNavigate?.('receive-master')}
                        className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand-600 to-accent-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition hover:brightness-110"
                      >
                        Open <ArrowRight size={12} />
                      </button>
                    </td>
                  </motion.tr>
                )
              })}
              <tr className="text-[13px]">
                <td colSpan={2} className="rounded-l-xl bg-rose-500/10 px-3 py-2.5 font-extrabold text-slate-800">Total</td>
                <td className="bg-rose-500/10 px-3 py-2.5 text-right font-extrabold text-slate-800">{money(totals.total)}</td>
                <td className="bg-rose-500/10 px-3 py-2.5 text-right font-extrabold text-emerald-600">{money(totals.received)}</td>
                <td className="bg-rose-500/10 px-3 py-2.5 text-right font-extrabold text-rose-600">{money(totals.pending)}</td>
                <td colSpan={3} className="rounded-r-xl bg-rose-500/10" />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </motion.section>
  )
}
