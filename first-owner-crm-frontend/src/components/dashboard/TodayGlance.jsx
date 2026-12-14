import { useMemo } from 'react'
import { motion } from 'motion/react'
import { Sun } from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useSalesLeads } from '../../lib/salesLeads'
import { formatINR } from '../../lib/format'

/*
 * Today at a glance — the follow-up summary and yesterday's summary that used
 * to arrive in the bell every day. Live numbers, updated in place.
 */
const TZ = 'Asia/Kolkata'
const dayOf = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
const toDay = (v) => {
  const s = String(v ?? '').trim()
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : dayOf(d)
}
const CLOSED = /won|lost|closed|converted|cancel/i

export default function TodayGlance({ onNavigate }) {
  const { rows: leads } = useSalesLeads()
  const { rows: receipts } = useCrmCollection('receipts')

  const g = useMemo(() => {
    const today = dayOf(new Date())
    const kal = dayOf(new Date(Date.now() - 86400000))
    const weekAgo = Date.now() - 7 * 86400000
    let overdue = 0, dueToday = 0, noDate = 0, stale = 0
    for (const l of leads) {
      if (CLOSED.test(`${l.status || ''} ${l.stage || ''}`)) continue
      const f = toDay(l.followUp)
      if (!f) noDate++
      else if (f < today) overdue++
      else if (f === today) dueToday++
      const upd = new Date(l.updatedAt || l.createdAt).getTime()
      if (Number.isFinite(upd) && upd < weekAgo) stale++
    }
    const on = (v) => toDay(v) === kal
    return {
      overdue, dueToday, noDate, stale,
      leadsKal: leads.filter((l) => on(l.leadDate) || on(l.createdAt)).length,
      collKal: receipts.filter((r) => on(r.date) || on(r.createdAt)).reduce((s, r) => s + (Number(r.amount) || 0), 0),
      pending: receipts.filter((r) => String(r.status || '').toLowerCase() === 'pending').length,
    }
  }, [leads, receipts])

  const tiles = [
    { label: 'Follow-ups overdue', value: g.overdue, tone: g.overdue ? 'text-rose-600' : 'text-slate-800', page: 'bde-desk' },
    { label: 'Follow-ups due today', value: g.dueToday, tone: g.dueToday ? 'text-amber-600' : 'text-slate-800', page: 'bde-desk' },
    { label: 'Leads without a date', value: g.noDate, tone: 'text-slate-800', page: 'bde-desk' },
    { label: 'Untouched 7+ days', value: g.stale, tone: g.stale ? 'text-amber-600' : 'text-slate-800', page: 'bde-desk' },
    { label: 'New leads yesterday', value: g.leadsKal, tone: 'text-slate-800', page: 'bde-desk' },
    { label: 'Collection yesterday', value: g.collKal ? `₹${formatINR(g.collKal)}` : '—', tone: 'text-emerald-600', page: 'receive-master' },
    { label: 'Receipts to approve', value: g.pending, tone: g.pending ? 'text-rose-600' : 'text-slate-800', page: 'receive-master' },
  ]

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.05 }}
      className="glass-strong glass-sheen mx-6 overflow-hidden rounded-3xl"
    >
      <div className="flex items-center gap-3 border-b border-white/50 px-5 py-3.5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-sm">
          <Sun size={17} strokeWidth={2.2} />
        </div>
        <div>
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Today at a glance</h3>
          <p className="text-[12px] font-medium text-slate-400">Follow-ups and yesterday's numbers, always up to date</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 px-5 py-4 sm:grid-cols-4 xl:grid-cols-7">
        {tiles.map((t) => (
          <button
            key={t.label}
            onClick={() => onNavigate?.(t.page)}
            className="rounded-2xl bg-white/70 px-4 py-3 text-left shadow-sm transition hover:bg-white"
          >
            <p className={`text-[20px] font-extrabold tracking-tight ${t.tone}`}>{t.value}</p>
            <p className="mt-0.5 text-[11.5px] font-semibold text-slate-500">{t.label}</p>
          </button>
        ))}
      </div>
    </motion.section>
  )
}
