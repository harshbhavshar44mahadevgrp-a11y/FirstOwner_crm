import { useMemo } from 'react'
import { motion } from 'motion/react'
import { ListChecks, Wallet2, ArrowRight } from 'lucide-react'
import { accountSummary, pendingWork } from '../data/mockData'
import { formatINR } from '../lib/format'
import { scopeAccountSummary, scopePendingWork } from '../lib/scope'

/* Which page each pending-work queue drills into */
const WORK_PAGE = {
  'Follow-up Calls Due': 'bde-desk',
  'Approval Requests': 'approval',
  'Document Verification': 'special-group',
  'Refund Processing': 'reports',
  'Vendor Settlements': 'reports',
}

function Panel({ title, icon: Icon, accent, children }) {
  return (
    <div className="glass-strong glass-sheen overflow-hidden rounded-3xl">
      <div className="flex items-center gap-3 border-b border-white/50 px-5 py-4">
        <div className={`grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br ${accent} text-white shadow-sm`}>
          <Icon size={17} strokeWidth={2.2} />
        </div>
        <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">{title}</h3>
      </div>
      {children}
    </div>
  )
}

function Row({ children, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, delay }}
    >
      {children}
    </motion.div>
  )
}

export default function BottomTables({
  onNavigate, audience = 'All Team', period = 'This Month',
  summary: liveSummary, pending: livePending,
}) {
  // Live rows mile to wahi (already scoped); warna purana fallback
  const summary = useMemo(
    () => liveSummary || scopeAccountSummary(accountSummary, audience, period),
    [liveSummary, audience, period],
  )
  const pending = useMemo(
    () => livePending || scopePendingWork(pendingWork, audience, period),
    [livePending, audience, period],
  )

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.15 }}
      className="mx-6 grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      {/* Account Summary */}
      <Panel title="Account Summary" icon={Wallet2} accent="from-teal-500 to-emerald-500">
        <div className="px-5 py-2">
          <div className="grid grid-cols-[1fr_auto] px-1 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            <span>Metric</span>
            <span>Amount</span>
          </div>
          {summary.map((r, i) => (
            <Row key={r.metric} delay={0.05 * i}>
              <div
                onClick={() => onNavigate?.('receive-master')}
                className={`grid grid-cols-[1fr_auto] items-center rounded-xl px-3 py-2.5 text-[13.5px] cursor-pointer transition-colors hover:bg-white/60 ${
                  r.highlight ? 'my-1 bg-gradient-to-r from-teal-500/10 to-emerald-500/10 font-extrabold' : 'font-semibold'
                }`}
              >
                <span className={r.highlight ? 'text-slate-800' : 'text-slate-600'}>{r.metric}</span>
                <span className={r.highlight ? 'text-emerald-600' : 'text-slate-800'}>
                  ₹{formatINR(r.amount, 2)}
                </span>
              </div>
            </Row>
          ))}
        </div>
      </Panel>

      {/* All Pending Work */}
      <Panel title="All Pending Work" icon={ListChecks} accent="from-violet-500 to-fuchsia-500">
        <div className="px-5 py-2">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-1 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            <span>Pending Work</span>
            <span className="text-right">Count</span>
            <span className="text-right">Amount</span>
            <span className="text-right">Action</span>
          </div>
          <div className="scroll-area max-h-[280px] overflow-y-auto pr-1">
            {pending.map((r, i) => (
              <Row key={r.work} delay={0.04 * i}>
                <div
                  onClick={() => r.count > 0 && onNavigate?.(WORK_PAGE[r.work] || 'reports')}
                  className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 rounded-xl px-3 py-2.5 text-[13px] cursor-pointer transition-colors hover:bg-white/60"
                >
                  <span className="font-semibold text-slate-700">{r.work}</span>
                  <span className="text-right">
                    <span className={`inline-flex min-w-7 justify-center rounded-full px-2 py-0.5 text-[12px] font-bold ${
                      r.count > 0 ? 'bg-violet-500/12 text-violet-700' : 'bg-slate-400/12 text-slate-400'
                    }`}>
                      {r.count}
                    </span>
                  </span>
                  <span className="text-right text-[12.5px] font-bold text-slate-600">
                    {r.amount > 0 ? `₹${formatINR(r.amount)}` : '—'}
                  </span>
                  <span className="text-right">
                    <button
                      disabled={r.count === 0}
                      onClick={(e) => { e.stopPropagation(); r.count > 0 && onNavigate?.(WORK_PAGE[r.work] || 'reports') }}
                      className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-brand-600 to-accent-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition disabled:opacity-30 disabled:shadow-none hover:brightness-110"
                    >
                      Open <ArrowRight size={12} />
                    </button>
                  </span>
                </div>
              </Row>
            ))}
          </div>
        </div>
      </Panel>
    </motion.section>
  )
}
