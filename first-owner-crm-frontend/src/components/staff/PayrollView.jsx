import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { Users, Wallet, Scissors, BadgeIndianRupee, CalendarRange, Trophy } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import { Toolbar, Avatar } from './ui'
import { formatINR } from '../../lib/format'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useRequests } from '../../context/Requests'
import { useAuth } from '../../context/Auth'
import {
  payrollFor, payrollTotals, yearsPresent, currentMonth, monthLabel,
  makeMonth, MONTH_NAMES,
} from '../../lib/payroll'

/*
 * Monthly Payroll — ek mahina chuno, sabki us mahine ki salary saamne.
 *
 *     net = base + incentive − salary cut − approved advance
 *
 * Har line ROWS ki DATE se banti hai, employee ki row me likhe kisi running
 * total se nahi. Isliye:
 *   • is mahine ki entry turant isi mahine me dikhti hai,
 *   • mahina khatam hone par agla mahina apne aap saaf — poori salary,
 *   • aur koi bhi purana mahina jab chaaho wapas khol kar dekha ja sakta hai
 *     (purana data kahin jaata nahi, bas mahine ke hisaab se chhanta hai).
 */
const GRID = 'grid-cols-[1.8fr_1fr_1fr_1fr_1fr_1.1fr]'

const EXPORT_COLS = [
  { key: 'month', label: 'Month' },
  { key: 'name', label: 'Employee' },
  { key: 'role', label: 'Role' },
  { key: 'base', label: 'Base Salary' },
  { key: 'incentive', label: 'Incentive' },
  { key: 'advance', label: 'Advance (Approved)' },
  { key: 'cut', label: 'Salary Cut' },
  { key: 'net', label: 'Net Payable' },
]

const Money = ({ v, tone = 'text-slate-700', dash = true }) => (
  <span className={`tnum text-[12.5px] font-bold ${v ? tone : 'text-slate-400'}`}>
    {v || !dash ? `₹${formatINR(v)}` : '—'}
  </span>
)

export default function PayrollView() {
  const { setExporter } = useCrmUI()
  const { roleId } = useAuth()
  // Tab list me bhi payroll sirf super-admin ko dikhta hai; ye doosra taala
  // hai, taaki URL/state se seedha khulne par bhi kuch na dikhe.
  const isSuperAdmin = roleId === 'super-admin'
  const { rows: staffRows } = useCrmCollection('staff')
  const { rows: userRows } = useCrmCollection('users')
  const { rows: cuts } = useCrmCollection('salary_cuts')
  const { rows: incentives } = useCrmCollection('incentives')
  const { advances } = useRequests()

  // Year aur month alag-alag chunte hain — purane mahine ki salary nikalne ke
  // liye dono dropdown se.
  const [year, setYear] = useState(() => currentMonth().slice(0, 4))
  const [monthNo, setMonthNo] = useState(() => Number(currentMonth().slice(5, 7)))
  const [search, setSearch] = useState('')

  const month = makeMonth(year, monthNo)

  // Jin saalo ka koi data hai + aaj ka saal (chahe khaali ho — nayi entry
  // yahin aayegi, isliye dropdown me hamesha rehta hai).
  const years = useMemo(
    () => yearsPresent(cuts, advances, incentives),
    [cuts, advances, incentives],
  )

  const lines = useMemo(
    () => payrollFor(month, { staffRows, userRows, cuts, advances, incentives }),
    [month, staffRows, userRows, cuts, advances, incentives],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return lines
    return lines.filter((l) => `${l.name} ${l.role}`.toLowerCase().includes(q))
  }, [lines, search])

  const cards = useMemo(() => {
    const t = payrollTotals(rows)
    return [
      { id: 'people', label: 'Employees',     value: t.people,                 icon: Users,            grad: 'from-indigo-500 to-violet-500', glow: 'rgba(99,102,241,0.32)' },
      { id: 'gross',  label: 'Gross Payroll', value: t.base + t.incentive, prefix: '₹', icon: Wallet,  grad: 'from-sky-500 to-cyan-500',      glow: 'rgba(14,165,233,0.32)' },
      { id: 'ded',    label: 'Cut + Advance', value: t.cut + t.advance,    prefix: '₹', icon: Scissors, grad: 'from-rose-500 to-pink-500',    glow: 'rgba(244,63,94,0.32)' },
      { id: 'net',    label: 'Net Payable',   value: t.net,                prefix: '₹', icon: BadgeIndianRupee, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.32)' },
    ]
  }, [rows])

  useEffect(() => {
    setExporter(() => exportCSV(`first-owner-payroll-${month}`, rows, EXPORT_COLS))
  }, [rows, month, setExporter])

  const columns = [
    { key: 'name', label: 'Employee', render: (r) => <Avatar name={r.name} sub={r.role} /> },
    { key: 'base', label: 'Base Salary', align: 'right', render: (r) => <Money v={r.base} /> },
    { key: 'incentive', label: 'Incentive', align: 'right', render: (r) => <Money v={r.incentive} tone="text-emerald-600" /> },
    { key: 'advance', label: 'Advance', align: 'right', render: (r) => <Money v={r.advance} tone="text-amber-600" /> },
    { key: 'cut', label: 'Salary Cut', align: 'right', render: (r) => <Money v={r.cut} tone="text-rose-600" /> },
    {
      key: 'net', label: 'Net Payable', align: 'right',
      render: (r) => (
        <span className={`tnum text-[13px] font-extrabold ${r.base ? 'text-emerald-600' : 'text-slate-400'}`}>
          {r.base ? `₹${formatINR(r.net)}` : 'salary set nahi'}
        </span>
      ),
    },
  ]

  if (!isSuperAdmin) {
    return (
      <div className="glass depth-1 rounded-3xl px-6 py-14 text-center text-[13px] font-semibold text-slate-400">
        Monthly Payroll sirf Super Admin dekh sakte hain
      </div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <Toolbar
        title={`Monthly Payroll — ${monthLabel(month)}`}
        search={search}
        setSearch={setSearch}
        placeholder="Search employee…"
        note="Sabki mahine-wise salary. Net = base + incentive − salary cut − approved advance, sirf isi mahine ki entries se. Mahina khatam hote hi agla mahina saaf shuru hota hai aur purane mahine jab chaahe wapas dekhe ja sakte hain."
      >
        <div className="glass flex items-center gap-2 rounded-2xl px-4 py-2.5">
          <CalendarRange size={16} className="shrink-0 text-slate-400" />
          <select
            value={monthNo}
            onChange={(e) => setMonthNo(Number(e.target.value))}
            aria-label="Payroll month"
            className="bg-transparent text-[13.5px] font-bold text-slate-700 focus:outline-none"
          >
            {MONTH_NAMES.map((name, i) => (
              <option key={name} value={i + 1}>{name}</option>
            ))}
          </select>
          <span className="text-slate-300">|</span>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            aria-label="Payroll year"
            className="tnum bg-transparent text-[13.5px] font-bold text-slate-700 focus:outline-none"
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </Toolbar>

      <StaffTable
        columns={columns}
        rows={rows}
        gridCols={GRID}
        minWidth={1050}
        emptyText={`${monthLabel(month)} me koi employee / salary entry nahi`}
      />

      {rows.some((r) => !r.base) && (
        <p className="flex items-center gap-1.5 px-1 text-[12px] font-semibold text-amber-600">
          <Trophy size={13} className="shrink-0" />
          Kuch employees ki base salary set nahi hai — Employee List me salary bharne par unka net apne aap aa jayega.
        </p>
      )}
    </motion.div>
  )
}
