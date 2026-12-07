import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, UserX, RotateCcw, CalendarDays, Wallet, ListChecks, Phone, Mail } from 'lucide-react'
import { useAuth } from '../context/Auth'
import { useCrmUI } from '../context/CrmUI'
import { useCrmCollection, isEx } from '../lib/useCrmCollection'
import { payrollFor, rowMonth, monthLabel } from '../lib/payroll'
import { formatINR } from '../lib/format'
import Select from '../components/ui/Select'
import { Avatar, Pill, attendTone } from '../components/staff/ui'

/*
 * Ex-Employees — people flagged "Mark as Ex-Employee" in Employee List.
 * They are hidden everywhere else; here we keep their full history:
 * attendance, salary (month by month), leaves, tasks, updates, reports, leads.
 */
const low = (v) => String(v ?? '').trim().toLowerCase()
const rupee = (n) => `₹${formatINR(Number(n) || 0)}`

// Does this row belong to the person? ids first, then exact name/username on the given keys.
const belongs = (p, keys) => (r) => {
  if (['userId', 'empId', 'assignedToId', 'bdeId'].some((k) => r[k] && p.ids.includes(String(r[k])))) return true
  return keys.some((k) => r[k] && p.names.includes(low(r[k])))
}
const PERSON_KEYS = ['emp', 'employee', 'name', 'username']

function Card({ title, icon: Icon, children, right }) {
  return (
    <div className="glass-strong depth-1 rounded-3xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[14.5px] font-extrabold text-slate-800">{Icon && <Icon size={16} className="text-brand-600" />}{title}</h3>
        {right}
      </div>
      {children}
    </div>
  )
}

function Table({ cols, rows, empty = 'Nothing this month' }) {
  if (!rows.length) return <p className="py-3 text-[12.5px] font-medium text-slate-400">{empty}</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12.5px]">
        <thead><tr className="text-[10.5px] uppercase tracking-wide text-slate-400">{cols.map((c) => <th key={c.label} className="px-2 py-1.5 font-bold">{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i} className="border-t border-slate-200/60">
              {cols.map((c) => <td key={c.label} className="px-2 py-2 align-top font-medium text-slate-700">{c.render(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="glass rounded-2xl px-4 py-3">
      <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="tnum mt-0.5 text-[18px] font-extrabold text-slate-800">{value}</p>
    </div>
  )
}

export default function ExEmployees() {
  const { allUsers = [], updateUser, refreshUsers } = useAuth()
  const { toast, confirm } = useCrmUI()
  const staff = useCrmCollection('staff', [], undefined, { includeEx: true })
  const cols = {
    attendance: useCrmCollection('attendance').rows,
    cuts: useCrmCollection('salary_cuts').rows,
    incentives: useCrmCollection('incentives').rows,
    advances: useCrmCollection('staff_advances').rows,
    leaves: useCrmCollection('staff_leaves').rows,
    tasks: useCrmCollection('daily_tasks').rows,
    updates: useCrmCollection('daily_updates').rows,
    reports: useCrmCollection('staff_reports').rows,
    bdeLeads: useCrmCollection('bde_leads').rows,
    leads: useCrmCollection('leads').rows,
  }
  const [openKey, setOpenKey] = useState('')
  const [month, setMonth] = useState('')

  // One entry per person, merged from their login (users) and Employee List (staff) rows.
  const people = useMemo(() => {
    const map = new Map()
    for (const [src, list] of [['user', allUsers], ['staff', staff.rows]]) {
      for (const r of list.filter(isEx)) {
        const key = low(r.name || r.username)
        const p = map.get(key) || { key, ids: [], names: [], userId: '', staffIds: [] }
        p.ids.push(String(r.id))
        ;[r.name, r.username].forEach((n) => n && !p.names.includes(low(n)) && p.names.push(low(n)))
        if (src === 'user') p.userId = r.id; else p.staffIds.push(r.id)
        p.name = p.name || r.name || r.username
        p.username = p.username || r.username || ''
        p.role = (src === 'staff' && r.role) || p.role || r.designation || r.role || 'Employee'
        p.mobile = p.mobile || r.mobile || ''
        p.email = p.email || r.email || ''
        p.photo = p.photo || r.photo || ''
        p.salary = Math.max(Number(p.salary) || 0, Number(r.salary) || 0)
        p.exitedOn = p.exitedOn || r.exitedOn || ''
        p.joinedOn = p.joinedOn || r.joiningDate || r.joinDate || String(r.createdAt || '').slice(0, 10)
        map.set(key, p)
      }
    }
    return [...map.values()].sort((a, b) => String(b.exitedOn).localeCompare(String(a.exitedOn)))
  }, [allUsers, staff.rows])

  const person = people.find((p) => p.key === openKey) || null

  // Everything this person ever did, each list already filtered to them.
  const mine = useMemo(() => {
    if (!person) return null
    const of = (rows, keys) => (rows || []).filter(belongs(person, keys))
    return {
      attendance: of(cols.attendance, PERSON_KEYS),
      cuts: of(cols.cuts, PERSON_KEYS),
      incentives: of(cols.incentives, PERSON_KEYS),
      advances: of(cols.advances, PERSON_KEYS),
      leaves: of(cols.leaves, PERSON_KEYS).map((l) => ({ ...l, month: String(l.from || '').slice(0, 7) })),
      tasks: of(cols.tasks, ['assignedTo']),
      updates: of(cols.updates, PERSON_KEYS),
      reports: of(cols.reports, PERSON_KEYS),
      leads: [
        ...of(cols.bdeLeads, ['bdeName']).map((l) => ({ ...l, client: l.clientName || l.company, date: l.talkedOn || l.createdAt })),
        ...of(cols.leads, ['leadBy', 'assignedTo']).map((l) => ({ ...l, client: l.name, date: l.leadDate || l.createdAt })),
      ],
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, ...Object.values(cols)])

  // Months they have any record in, newest first. Default = their last working month.
  const months = useMemo(() => {
    if (!mine) return []
    const set = new Set(Object.values(mine).flat().map(rowMonth).filter((m) => /^\d{4}-\d{2}$/.test(m)))
    if (person?.exitedOn) set.add(person.exitedOn.slice(0, 7))
    return [...set].sort().reverse()
  }, [mine, person])
  useEffect(() => { setMonth(months[0] || '') }, [openKey, months.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const restore = async (p) => {
    const ok = await confirm({
      title: `Restore ${p.name}?`,
      message: 'They will come back to every employee list and the attendance portal, and can log in again.',
      confirmLabel: 'Restore employee',
    })
    if (!ok) return
    const back = { exEmployee: false, exitedOn: '', status: 'Active' }
    try {
      await Promise.all(p.staffIds.map((id) => staff.update(id, back)))
      if (p.userId) await updateUser(p.userId, back)
      await Promise.all([staff.reload(), refreshUsers()])
      setOpenKey('')
      toast(`${p.name} is a current employee again`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  /* ── list of names ───────────────────────────────────────────────────── */
  if (!person) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
        <Card title={`Ex-Employees (${people.length})`} icon={UserX}>
          <p className="mb-4 text-[12.5px] font-medium text-slate-500">
            People who have left the company. They are hidden from every list, the attendance portal and login. Open a name to see their work and salary month by month.
          </p>
          {staff.loading ? <p className="text-[12.5px] text-slate-400">Loading…</p>
            : !people.length ? <p className="text-[12.5px] font-medium text-slate-400">No ex-employees. Use “Mark as Ex-Employee” in Staff → Employee List.</p>
            : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {people.map((p) => (
                  <button key={p.key} onClick={() => setOpenKey(p.key)}
                    className="glass flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition hover:-translate-y-0.5 hover:shadow-lg">
                    <Avatar name={p.name} sub={p.role} photo={p.photo} />
                    <span className="shrink-0 text-[11px] font-semibold text-slate-400">{p.exitedOn ? `Left ${p.exitedOn}` : ''}</span>
                  </button>
                ))}
              </div>
            )}
        </Card>
      </motion.div>
    )
  }

  /* ── one person's history ────────────────────────────────────────────── */
  const inMonth = (rows) => rows.filter((r) => rowMonth(r) === month)
  const att = inMonth(mine.attendance).sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const cuts = inMonth(mine.cuts)
  const leaves = inMonth(mine.leaves)
  const tasks = inMonth(mine.tasks)
  const updates = inMonth(mine.updates)
  const reports = inMonth(mine.reports)
  const leads = inMonth(mine.leads)
  const pay = payrollFor(month, {
    staffRows: [{ name: person.name, username: person.username, role: 'Employee', salary: person.salary }],
    cuts: mine.cuts, advances: mine.advances, incentives: mine.incentives,
  })[0] || { base: 0, incentive: 0, cut: 0, advance: 0, net: 0 }
  const count = (s) => att.filter((r) => r.status === s).length

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="glass-strong depth-1 flex flex-col gap-4 rounded-3xl p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => setOpenKey('')} className="glass grid h-10 w-10 place-items-center rounded-2xl text-slate-600 hover:text-slate-900" title="Back to Ex-Employees"><ArrowLeft size={18} /></button>
          <div>
            <Avatar name={person.name} sub={`${person.role} · Ex-employee`} photo={person.photo} />
            <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-medium text-slate-500">
              {person.mobile && <span className="flex items-center gap-1"><Phone size={12} />{person.mobile}</span>}
              {person.email && <span className="flex items-center gap-1"><Mail size={12} />{person.email}</span>}
              {person.joinedOn && <span>Joined {person.joinedOn}</span>}
              {person.exitedOn && <span>Left {person.exitedOn}</span>}
              <span>Base salary {person.salary ? rupee(person.salary) : 'not set'}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2"><CalendarDays size={16} className="text-slate-400" />
            <Select value={month} onChange={(e) => setMonth(e.target.value)}
              options={months.length ? months.map((m) => ({ value: m, label: monthLabel(m) })) : [{ value: '', label: 'No records' }]} />
          </div>
          <button onClick={() => restore(person)} className="glass flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-[12.5px] font-bold text-emerald-700 hover:bg-emerald-500/10">
            <RotateCcw size={14} /> Restore
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Net salary" value={rupee(pay.net)} />
        <Stat label="Present" value={count('Present')} />
        <Stat label="Half days" value={count('Half Day')} />
        <Stat label="Leave days" value={leaves.filter((l) => l.status === 'Approved').reduce((s, l) => s + (Number(l.days) || 0), 0)} />
        <Stat label="Tasks" value={tasks.length} />
        <Stat label="Leads" value={leads.length} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title={`Salary · ${monthLabel(month)}`} icon={Wallet}>
          <div className="space-y-1.5 text-[13px] font-semibold text-slate-600">
            <p className="flex justify-between"><span>Base salary</span><span className="tnum">{rupee(pay.base)}</span></p>
            <p className="flex justify-between text-emerald-700"><span>+ Incentive</span><span className="tnum">{rupee(pay.incentive)}</span></p>
            <p className="flex justify-between text-rose-600"><span>− Salary cuts</span><span className="tnum">{rupee(pay.cut)}</span></p>
            <p className="flex justify-between text-amber-600"><span>− Approved advance</span><span className="tnum">{rupee(pay.advance)}</span></p>
            <p className="flex justify-between border-t border-slate-200 pt-1.5 text-[14px] font-extrabold text-slate-800"><span>Net payable</span><span className="tnum">{rupee(pay.net)}</span></p>
          </div>
          <div className="mt-4">
            <Table empty="No salary cuts this month" rows={cuts}
              cols={[{ label: 'Date', render: (r) => r.date }, { label: 'Reason', render: (r) => r.reason }, { label: 'Amount', render: (r) => rupee(r.amount) }]} />
          </div>
        </Card>

        <Card title="Attendance" icon={CalendarDays}>
          <Table rows={att} cols={[
            { label: 'Date', render: (r) => r.date },
            { label: 'In', render: (r) => r.inTime || '—' },
            { label: 'Out', render: (r) => r.outTime || '—' },
            { label: 'Status', render: (r) => <Pill tone={attendTone(r.status)}>{r.status}</Pill> },
          ]} />
          {leaves.length > 0 && (
            <div className="mt-4">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Leaves</p>
              <Table rows={leaves} cols={[
                { label: 'From', render: (r) => r.from }, { label: 'To', render: (r) => r.to || r.from },
                { label: 'Type', render: (r) => r.type }, { label: 'Status', render: (r) => r.status },
              ]} />
            </div>
          )}
        </Card>

        <Card title="Daily tasks" icon={ListChecks}>
          <Table rows={tasks} cols={[
            { label: 'Date', render: (r) => r.date }, { label: 'Task', render: (r) => r.title },
            { label: 'Status', render: (r) => r.status || 'Pending' }, { label: 'Points', render: (r) => Number(r.points) || 0 },
          ]} />
        </Card>

        <Card title="Daily updates" icon={ListChecks}>
          <Table rows={updates} cols={[
            { label: 'Date', render: (r) => r.date }, { label: 'Slot', render: (r) => r.slot },
            { label: 'Work', render: (r) => <span className="line-clamp-3">{r.work}</span> },
          ]} />
        </Card>

        <Card title="Daily reports" icon={ListChecks}>
          <Table rows={reports} cols={[
            { label: 'Date', render: (r) => r.date }, { label: 'Calls', render: (r) => Number(r.calls) || 0 },
            { label: 'Follow-ups', render: (r) => Number(r.followups) || 0 }, { label: 'Interested', render: (r) => Number(r.interested) || 0 },
            { label: 'Orders', render: (r) => Number(r.orders) || 0 },
          ]} />
        </Card>

        <Card title="Leads" icon={Phone}>
          <Table rows={leads} cols={[
            { label: 'Date', render: (r) => String(r.date || '').slice(0, 10) }, { label: 'Client', render: (r) => r.client || '—' },
            { label: 'Status', render: (r) => r.status || r.stage || '—' },
          ]} />
        </Card>
      </div>
    </motion.div>
  )
}
