import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { Trophy, Target, TrendingUp, Coins } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import { Toolbar, Avatar, MonthPicker } from './ui'
import { rowMonth, currentMonth } from '../../lib/payroll'
import { incentives as seedIncentives } from '../../data/staff'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { formatINR } from '../../lib/format'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'

const GRID = 'grid-cols-[1.6fr_1.1fr_1.1fr_1.4fr_0.9fr_1.2fr]'

const EXPORT_COLS = [
  { key: 'emp', label: 'Employee' },
  { key: 'role', label: 'Role' },
  { key: 'target', label: 'Target' },
  { key: 'achieved', label: 'Achieved' },
  { key: 'achievePct', label: 'Achievement %' },
  { key: 'incentivePct', label: 'Incentive %' },
  { key: 'earned', label: 'Incentive Earned' },
]

function AchieveBar({ pct }) {
  const capped = Math.min(pct, 100)
  const tone = pct >= 100 ? 'from-emerald-500 to-teal-500' : pct >= 70 ? 'from-brand-500 to-accent-500' : 'from-amber-500 to-orange-500'
  return (
    <div className="w-full">
      <div className="mb-1 flex items-center justify-between">
        <span className={`tnum text-[12px] font-extrabold ${pct >= 100 ? 'text-emerald-600' : 'text-slate-700'}`}>{pct}%</span>
        {pct >= 100 && <span className="text-[9.5px] font-bold uppercase tracking-wide text-emerald-500">Target hit</span>}
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-400/15">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${capped}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className={`h-full rounded-full bg-gradient-to-r ${tone}`}
        />
      </div>
    </div>
  )
}

const columns = [
  { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp} sub={r.role} /> },
  { key: 'target', label: 'Target', align: 'right', render: (r) => (
      <span className="tnum text-[12.5px] font-bold text-slate-600">₹{formatINR(r.target)}</span>
    ) },
  { key: 'achieved', label: 'Achieved', align: 'right', render: (r) => (
      <span className="tnum text-[12.5px] font-extrabold text-slate-800">₹{formatINR(r.achieved)}</span>
    ) },
  { key: 'achievePct', label: 'Achievement', render: (r) => <AchieveBar pct={r.achievePct} /> },
  { key: 'incentivePct', label: 'Incentive %', align: 'center', render: (r) => (
      <span className="tnum text-[12.5px] font-bold text-slate-600">{r.incentivePct.toFixed(2)}</span>
    ) },
  { key: 'earned', label: 'Incentive Earned', align: 'right', render: (r) => (
      <span className="tnum text-[12.5px] font-extrabold text-emerald-600">₹{formatINR(r.earned)}</span>
    ) },
]

export default function IncentiveView() {
  const { toast, setExporter } = useCrmUI()
  const [search, setSearch] = useState('')
  // Server-backed: purana First Owner incentive data yahin dikhta hai (read-only view).
  const { rows: allIncentives } = useCrmCollection('incentives', seedIncentives)
  // Month-wise (picker in the toolbar, starts on the current month).
  const [month, setMonth] = useState(currentMonth)
  const incentives = useMemo(() => allIncentives.filter((r) => rowMonth(r) === month), [allIncentives, month])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return incentives
    return incentives.filter((r) => `${r.emp} ${r.role}`.toLowerCase().includes(q))
  }, [search, incentives])

  const cards = useMemo(() => {
    const target = incentives.reduce((s, r) => s + r.target, 0)
    const achieved = incentives.reduce((s, r) => s + r.achieved, 0)
    const earned = incentives.reduce((s, r) => s + r.earned, 0)
    const hit = incentives.filter((r) => r.achievePct >= 100).length
    return [
      { id: 'target',   label: 'Total Target',    value: target, prefix: '₹',   icon: Target,     grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'achieved', label: 'Total Achieved',  value: achieved, prefix: '₹', icon: TrendingUp, grad: 'from-sky-500 to-blue-500',      glow: 'rgba(141,151,84,0.32)' },
      { id: 'earned',   label: 'Incentive Payout', value: earned, prefix: '₹',  icon: Coins,      grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.32)' },
      { id: 'hit',      label: 'Targets Hit',     value: hit, suffix: `/${incentives.length}`, icon: Trophy, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.32)' },
    ]
  }, [incentives])

  const runExport = () => exportCSV('first-owner-incentive-report', rows, EXPORT_COLS)

  useEffect(() => {
    setExporter(() => runExport())
  }, [rows, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleExport = () => {
    const ok = runExport()
    toast(ok === false ? 'No data to export' : 'Incentive CSV downloaded', ok === false ? 'warn' : 'success')
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <Toolbar
        title="Incentive Report"
        search={search}
        setSearch={setSearch}
        placeholder="Search Incentive Report…"
        addLabel="Export"
        onAdd={handleExport}
        note="Target vs achieved business per executive with computed incentive payout. Achievement bars turn green once the monthly target is crossed."
      >
        <MonthPicker value={month} onChange={setMonth} label="Incentive month" />
      </Toolbar>
      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1080} emptyText="No incentive data found" />
    </motion.div>
  )
}
