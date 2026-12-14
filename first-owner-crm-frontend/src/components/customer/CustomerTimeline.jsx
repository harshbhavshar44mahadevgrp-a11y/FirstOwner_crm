import { useMemo } from 'react'
import {
  UserPlus, HandCoins, Star, TicketPercent, Route, History,
} from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useSalesLeads } from '../../lib/salesLeads'
import { formatINR } from '../../lib/format'

/*
 * CustomerTimeline — customer ka poora itihaas ek jagah, date-wise.
 * Leads, receipts, credit notes, feedback — sab collections se
 * customer (mobile/naam) ke events jodkar ek chronological timeline banata hai.
 */

const norm = (s) => String(s || '').trim().toLowerCase()
const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10)

const TYPE_META = {
  lead:     { icon: UserPlus,      tint: 'bg-sky-500/12 text-sky-600',       ring: 'bg-sky-400' },
  receipt:  { icon: HandCoins,     tint: 'bg-emerald-500/12 text-emerald-600', ring: 'bg-emerald-400' },
  credit:   { icon: TicketPercent, tint: 'bg-fuchsia-500/12 text-fuchsia-600', ring: 'bg-fuchsia-400' },
  feedback: { icon: Star,          tint: 'bg-amber-500/12 text-amber-600',   ring: 'bg-amber-400' },
}

const fmtDate = (v) => {
  if (!v) return ''
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function CustomerTimeline({ customer }) {
  const { rows: leads } = useSalesLeads()
  const { rows: receipts } = useCrmCollection('receipts')
  const { rows: creditNotes } = useCrmCollection('credit_notes')
  const { rows: feedback } = useCrmCollection('feedback')

  const events = useMemo(() => {
    const mob = last10(customer?.mobile)
    const name = norm(customer?.name)
    const mine = (r) => (mob && last10(r.mobile) === mob) || (name && norm(r.customer || r.name) === name)

    const ev = []
    leads.filter(mine).forEach((l) => ev.push({
      type: 'lead', date: l.leadDate || l.createdAt,
      title: `Lead aayi${l.source ? ` (${l.source})` : ''}`,
      sub: [l.service, l.status].filter(Boolean).join(' · '),
    }))
    receipts.filter(mine).forEach((r) => ev.push({
      type: 'receipt', date: r.date || r.createdAt,
      title: `Payment mila${r.amount ? ` ₹${formatINR(r.amount)}` : ''}`,
      sub: [r.service, r.mode].filter(Boolean).join(' · '),
    }))
    creditNotes.filter(mine).forEach((c) => ev.push({
      type: 'credit', date: c.createdAt,
      title: `Credit note ₹${formatINR(c.amount)}`,
      sub: [c.status, c.expiresAt ? `valid till ${c.expiresAt}` : ''].filter(Boolean).join(' · '),
    }))
    feedback.filter(mine).forEach((f) => ev.push({
      type: 'feedback', date: f.createdAt,
      title: `${f.rating}★ feedback diya`,
      sub: [f.service, f.comment].filter(Boolean).join(' · ').slice(0, 70),
    }))

    return ev
      .filter((e) => e.date)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [customer, leads, receipts, creditNotes, feedback])

  return (
    <div className="mt-3 rounded-xl border border-slate-200/80 bg-white/70 p-4">
      <p className="mb-3 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-brand-600">
        <History size={12} /> Customer Timeline ({events.length})
      </p>
      {events.length === 0 ? (
        <p className="py-2 text-[12px] font-medium text-slate-400">
          No activity yet. Leads and payments will appear here by date.
        </p>
      ) : (
        <div className="scroll-area max-h-64 space-y-0 overflow-y-auto pr-1">
          {events.map((e, i) => {
            const m = TYPE_META[e.type] || TYPE_META.lead
            const Icon = m.icon
            const isLast = i === events.length - 1
            return (
              <div key={i} className="relative flex gap-3 pb-3">
                {/* connector line */}
                {!isLast && <span className="absolute left-[15px] top-8 h-full w-px bg-slate-200" />}
                <div className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full ${m.tint}`}>
                  <Icon size={14} />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[12.5px] font-bold text-slate-800">{e.title}</p>
                    <span className="shrink-0 text-[10.5px] font-semibold text-slate-400">{fmtDate(e.date)}</span>
                  </div>
                  {e.sub && <p className="truncate text-[11px] font-medium text-slate-500">{e.sub}</p>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
