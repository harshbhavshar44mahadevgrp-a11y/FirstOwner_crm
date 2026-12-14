import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { ClipboardList, PhoneCall, Users2, BadgeCheck, CalendarDays, Eye, User } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import DetailModal from './DetailModal'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn, MonthPicker, DayPicker, todayLocal, reportTone } from './ui'
import { rowMonth, currentMonth } from '../../lib/payroll'
import { dailyReports as seedReports } from '../../data/staff'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useSalesLeads } from '../../lib/salesLeads'
import { formatINR } from '../../lib/format'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useOwnScope } from '../../lib/useOwnScope'

const GRID = 'grid-cols-[1.5fr_1fr_0.7fr_0.7fr_0.9fr_0.8fr_1.1fr_0.9fr_0.8fr]'


const ROLE_OPTIONS = ['Telecaller', 'HR', 'Sales Executive', 'MetaAds', 'BDE', 'Developer', 'Admin']

const num = (v) => <span className="tnum text-[12.5px] font-bold text-slate-700">{v}</span>

const todayISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Old CRM ke daily report jaisa poora — calls breakdown ke saath
const REPORT_FIELDS = [
  { key: 'emp', label: 'Employee', type: 'select', options: [], icon: User },
  { key: 'role', label: 'Role', type: 'select', options: ROLE_OPTIONS },
  { key: 'date', label: 'Date', type: 'date', icon: CalendarDays },
  { key: 'calls', label: 'Total Calls', type: 'number' },
  { key: 'newLeadCalls', label: 'New Lead Calls', type: 'number' },
  { key: 'followups', label: 'Follow-up Calls', type: 'number' },
  { key: 'interested', label: 'Interested Calls', type: 'number' },
  { key: 'notInterested', label: 'Not Interested Calls', type: 'number' },
  { key: 'wrong', label: 'Wrong Number Calls', type: 'number' },
  // "Leads Generated" is not typed any more: it is counted from the Sales Portal.
  { key: 'orders', label: 'Orders Closed', type: 'number' },
  { key: 'business', label: 'Business (₹)', type: 'number' },
  { key: 'status', label: 'Status', type: 'select', options: ['Submitted', 'Pending'] },
]

const EXPORT_COLS = [
  { key: 'emp', label: 'Employee' },
  { key: 'role', label: 'Role' },
  { key: 'date', label: 'Date' },
  { key: 'calls', label: 'Calls' },
  { key: 'leads', label: 'Leads' },
  { key: 'followups', label: 'Follow-ups' },
  { key: 'orders', label: 'Orders' },
  { key: 'business', label: 'Business' },
  { key: 'status', label: 'Status' },
]

export default function ReportingView() {
  const { toast, setExporter } = useCrmUI()
  const { rows: allRows, add } = useCrmCollection('staff_reports', seedReports)
  const { rows: staffRows } = useCrmCollection('staff', [])
  const empNames = useMemo(() => staffRows.map((s) => s.name).filter(Boolean), [staffRows])
  // Employee ko sirf apni reporting dikhti hai (purane CRM jaisa)
  const scope = useOwnScope()
  // Month-wise (picker in the toolbar, starts on the current month).
  const [month, setMonth] = useState(currentMonth)
  // Day filter — starts on today; "All" shows the whole month.
  const [day, setDay] = useState(todayLocal)
  const pickDay = (d) => { setDay(d); if (d) setMonth(d.slice(0, 7)) }
  const scoped = useMemo(() => scope(allRows), [scope, allRows])
  // Leads a person added in the Sales Portal on a day (old reports keep their typed number).
  const { rows: salesRows } = useSalesLeads()
  const leadsOn = useMemo(() => {
    const n = new Map()
    for (const l of salesRows) {
      const k = `${String(l.bdeName || '').trim().toLowerCase()}|${l.leadDate}`
      n.set(k, (n.get(k) || 0) + 1)
    }
    return (emp, date) => n.get(`${String(emp || '').trim().toLowerCase()}|${date}`) || 0
  }, [salesRows])
  const data = useMemo(() => scoped
    .filter((r) => rowMonth(r) === month && (!day || String(r.date || '') === day))
    .map((r) => ({ ...r, leads: leadsOn(r.emp, r.date) || Number(r.leads) || 0 })), [scoped, month, day, leadsOn])
  // Employee apne hi naam par entry bana sakta hai — dropdown lock
  const formFields = useMemo(() => REPORT_FIELDS.map((f) => (f.key === 'emp'
    ? { ...f, options: scope.isOwnOnly ? [scope.name] : empNames }
    : f)), [scope, empNames])
  // Date default AAJ — employee bas numbers bhare aur submit kare (report aaj ki
  // banti hai, dashboard usi din update ho jaata hai)
  const formInitial = useMemo(() => ({ status: 'Submitted', date: todayISO(), ...(scope.lockedEmp ? { emp: scope.lockedEmp } : {}) }), [scope])
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [detail, setDetail] = useState(null)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return data
    return data.filter((r) => `${r.emp} ${r.date} ${r.status}`.toLowerCase().includes(q))
  }, [data, search])

  const cards = useMemo(() => {
    const calls = data.reduce((s, r) => s + r.calls, 0)
    const leads = data.reduce((s, r) => s + r.leads, 0)
    const orders = data.reduce((s, r) => s + r.orders, 0)
    return [
      { id: 'reports', label: 'Total Reports', value: data.length, icon: ClipboardList, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'calls',   label: 'Total Calls',   value: calls,       icon: PhoneCall,     grad: 'from-sky-500 to-blue-500',      glow: 'rgba(141,151,84,0.32)' },
      { id: 'leads',   label: 'Leads Generated', value: leads,     icon: Users2,        grad: 'from-fuchsia-500 to-pink-500',  glow: 'rgba(192,121,79,0.32)' },
      { id: 'orders',label: 'Orders Done',  value: orders,   icon: BadgeCheck,    grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.32)' },
    ]
  }, [data])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-daily-reports', rows, EXPORT_COLS))
  }, [rows, setExporter])

  const openView = (r) => setDetail({
    title: 'Daily Report', subtitle: `${r.emp} • ${r.date}`, name: r.emp,
    items: [
      { label: 'Role', value: r.role },
      { label: 'Date', value: r.date },
      { label: 'Calls', value: r.calls },
      { label: 'Leads', value: r.leads },
      { label: 'Follow-ups', value: r.followups },
      { label: 'Orders', value: r.orders },
      { label: 'Business', value: `₹${formatINR(r.business)}` },
      { label: 'Status', value: r.status },
    ],
  })

  const handleAdd = async (v) => {
    try {
      await add({
        ...v,
        date: v.date || todayISO(),
        calls: Number(v.calls) || 0,
        newLeadCalls: Number(v.newLeadCalls) || 0,
        leads: leadsOn(v.emp, v.date || todayISO()),
        followups: Number(v.followups) || 0,
        interested: Number(v.interested) || 0,
        notInterested: Number(v.notInterested) || 0,
        wrong: Number(v.wrong) || 0,
        orders: Number(v.orders) || 0,
        business: Number(v.business) || 0,
        role: v.role || 'Employee',
        status: v.status || 'Submitted',
      })
      setAddOpen(false)
      toast('Daily report added', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const columns = [
    { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp} sub={r.role} /> },
    { key: 'date', label: 'Date', render: (r) => (
        <span className="flex items-center gap-1.5 text-slate-500"><CalendarDays size={12} className="text-slate-400" /><span className="tnum text-[12px] font-semibold">{r.date}</span></span>
      ) },
    { key: 'calls', label: 'Calls', align: 'center', render: (r) => num(r.calls) },
    { key: 'leads', label: 'Leads', align: 'center', render: (r) => (
        <span className="tnum inline-flex min-w-7 justify-center rounded-full bg-brand-500/12 px-2 py-0.5 text-[12px] font-extrabold text-brand-700">{r.leads}</span>
      ) },
    { key: 'followups', label: 'Follow-ups', align: 'center', render: (r) => num(r.followups) },
    { key: 'orders', label: 'Orders', align: 'center', render: (r) => (
        <span className="tnum text-[12.5px] font-extrabold text-emerald-600">{r.orders}</span>
      ) },
    { key: 'business', label: 'Business', align: 'right', render: (r) => (
        <span className="tnum text-[12.5px] font-extrabold text-slate-800">₹{formatINR(r.business)}</span>
      ) },
    { key: 'status', label: 'Status', render: (r) => <Pill tone={reportTone(r.status)}>{r.status}</Pill> },
    { key: 'action', label: 'Action', align: 'right', render: (r) => (
        <div className="flex justify-end"><ActionBtn icon={Eye} label="View" tone="brand" onClick={() => openView(r)} /></div>
      ) },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <Toolbar
        title="Daily Reporting"
        search={search}
        setSearch={setSearch}
        placeholder="Search Daily Reports…"
        addLabel="+ Add Report"
        onAdd={() => setAddOpen(true)}
        note="Daily work reports submitted by each executive — calls, leads, follow-ups, orders and business generated. Pending reports are highlighted for quick follow-up."
      >
        <DayPicker value={day} onChange={pickDay} label="Report date" allLabel="Whole month" />
        <MonthPicker value={month} onChange={(m) => { setMonth(m); setDay('') }} label="Report month" />
      </Toolbar>
      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1080} emptyText="No reports found" onRowClick={(r) => openView(r)} />

      <FormModal
        open={addOpen}
        title="Add Daily Report"
        subtitle="Log today's work summary for an executive"
        fields={formFields}
        initial={formInitial}
        saveLabel="Add Report"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />

      <DetailModal open={!!detail} {...(detail || {})} onClose={() => setDetail(null)} />
    </motion.div>
  )
}
