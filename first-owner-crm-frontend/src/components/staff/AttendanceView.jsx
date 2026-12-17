// ─────────────────────────────────────────────────────────────────────────────
// AttendanceView.jsx — Super Admin ka attendance manager.
//
// Check-In / Check-Out ab alag Attendance Portal se hota hai (login screen par),
// isliye yahan Punch button nahi hain. Ye tab sirf SUDHAARNE ke liye hai:
//   • portal se aayi har entry dikhti hai (wahi `attendance` collection)
//   • galat entry Edit, faltu entry Delete
//   • bhooli hui attendance "Add Entry" se haath se
//
// Sirf super-admin ko dikhta hai — roles.js me admin / employee ki staff tab
// list me 'attendance' nahi hai.
//
// Manual edit se salary cut apne aap NAHI lagta — wo Salary Cut tab se hota hai,
// taaki galti sudhaarte waqt kisi ka paisa na kat jaye.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import {
  CalendarCheck2, UserCheck, UserX, Clock, LogIn, LogOut, CalendarDays, User,
  AlarmClock, Pencil, Trash2, Plus,
} from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn, DayPicker, todayLocal, attendTone } from './ui'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useAuth } from '../../context/Auth'
import { timeLabel, todayISO, isLateCheckIn, shiftOfCard } from '../../lib/employeeRules'

const GRID = 'grid-cols-[1.4fr_0.9fr_0.8fr_0.8fr_0.8fr_0.8fr_1.1fr]'
const GRID_RO = 'grid-cols-[1.4fr_0.9fr_0.8fr_0.8fr_0.8fr_0.8fr]'
const STATUS_OPTIONS = ['Present', 'Half Day', 'Absent', 'Leave']

const EXPORT_COLS = [
  { key: 'emp', label: 'Employee' },
  { key: 'date', label: 'Date' },
  { key: 'inTime', label: 'Check In' },
  { key: 'outTime', label: 'Check Out' },
  { key: 'hours', label: 'Working Hours' },
  { key: 'status', label: 'Status' },
]

const time = (Icon, v) => (
  <span className="flex items-center gap-1.5 text-slate-600">
    <Icon size={12} className="text-slate-400" />
    <span className="tnum text-[12.5px] font-semibold">{v || '—'}</span>
  </span>
)

/* HH:MM in/out se working hours (1 decimal) */
function calcHours(inTime, outTime) {
  if (!inTime || !outTime) return 0
  const [ih, im] = inTime.split(':').map(Number)
  const [oh, om] = outTime.split(':').map(Number)
  const diff = (oh * 60 + om - (ih * 60 + im)) / 60
  return diff > 0 ? Math.round(diff * 10) / 10 : 0
}

export default function AttendanceView() {
  const { toast, setExporter, confirm } = useCrmUI()
  const { rows: allRows, add, update, remove, reload } = useCrmCollection('attendance', [])
  const { rows: staffRows } = useCrmCollection('staff', [])
  const { rows: userRows } = useCrmCollection('users', [])
  const { currentUser, roleId } = useAuth()
  // Employees see their own attendance only (the server sends just their rows); no editing.
  const readOnly = roleId === 'employee'

  const [search, setSearch] = useState('')
  const [month, setMonth] = useState(() => todayISO().slice(0, 7))
  // Day filter — starts on today; "All" shows the whole month.
  const [day, setDay] = useState(todayLocal)
  const pickDay = (d) => { setDay(d); if (d) setMonth(d.slice(0, 7)) }
  // null = band, 'new' = nayi entry, warna jo row edit ho rahi hai
  const [editing, setEditing] = useState(null)

  // Dropdown ke liye sabke naam — staff + login users, duplicate hata kar
  const empNames = useMemo(() => {
    const seen = new Map()
    const push = (n) => {
      const name = String(n || '').trim()
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name)
    }
    staffRows.forEach((r) => push(r?.name))
    userRows.forEach((r) => { if (r?.role !== 'super-admin') push(r?.name || r?.username) })
    return [...seen.values()].sort((a, b) => a.localeCompare(b))
  }, [staffRows, userRows])

  const monthRows = useMemo(
    () => (allRows || []).filter((a) => (!month || String(a.date || '').startsWith(month)) && (!day || String(a.date || '') === day)),
    [allRows, month, day],
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = !q ? monthRows : monthRows.filter((a) => `${a.emp} ${a.date} ${a.status}`.toLowerCase().includes(q))
    return [...list].sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
      || String(a.emp || '').localeCompare(String(b.emp || '')))
  }, [monthRows, search])

  const cards = useMemo(() => {
    const count = (s) => monthRows.filter((a) => a.status === s).length
    return [
      { id: 'records', label: 'Attendance Rows',  value: monthRows.length,   icon: CalendarCheck2, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'present', label: 'Present',          value: count('Present'),  icon: UserCheck,      grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.32)' },
      { id: 'half',    label: 'Half Day (Late)',  value: count('Half Day'), icon: AlarmClock,     grad: 'from-amber-500 to-orange-500',  glow: 'rgba(179,154,99,0.32)' },
      { id: 'absent',  label: 'Absent',           value: count('Absent'),   icon: UserX,          grad: 'from-rose-500 to-pink-500',     glow: 'rgba(244,63,94,0.32)' },
      { id: 'leave',   label: 'On Leave',         value: count('Leave'),    icon: Clock,          grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.32)' },
    ]
  }, [monthRows])

  useEffect(() => {
    setExporter(() => exportCSV(`first-owner-attendance-${month || 'all'}`, rows, EXPORT_COLS))
  }, [rows, month, setExporter])

  const fields = useMemo(() => [
    { key: 'emp', label: 'Employee', type: 'select', options: empNames, icon: User },
    { key: 'date', label: 'Date', type: 'date', icon: CalendarDays },
    { key: 'inTime', label: 'Check In', type: 'time', icon: LogIn },
    { key: 'outTime', label: 'Check Out', type: 'time', icon: LogOut },
    { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
  ], [empNames])

  const initial = useMemo(() => (
    editing && editing !== 'new'
      ? { ...editing }
      : { emp: empNames[0] || '', date: todayISO(), inTime: '10:00', outTime: '19:00', status: 'Present' }
  ), [editing, empNames])

  const save = async (v) => {
    if (!v.emp || !v.date) return toast('Employee and Date are required.', 'error')
    const status = v.status || 'Present'
    const away = status === 'Absent' || status === 'Leave'
    const patch = {
      emp: v.emp,
      date: v.date,
      inTime: away ? '' : (v.inTime || ''),
      outTime: away ? '' : (v.outTime || ''),
      hours: away ? 0 : calcHours(v.inTime, v.outTime),
      status,
      lateIn: !away && !!v.inTime && isLateCheckIn(v.inTime, shiftOfCard(staffRows.find((s) => String(s?.name || '').trim().toLowerCase() === v.emp.trim().toLowerCase())).cutoff),
      editedBy: currentUser?.name || currentUser?.username || 'Super Admin',
      editedAt: new Date().toISOString(),
    }
    // Portal har row par userId rakhta hai — nayi entry me bhi bhar do, taaki
    // payroll / dossier use sahi bande se jod sakein.
    const u = userRows.find((x) => String(x?.name || x?.username || '').trim().toLowerCase() === v.emp.trim().toLowerCase())
    if (u) Object.assign(patch, { userId: String(u.id), assignedToId: String(u.id) })

    try {
      if (editing === 'new') {
        await add({ ...patch, markedAt: new Date().toISOString(), manual: true })
        toast(`Attendance added for ${v.emp} on ${v.date}`, 'success')
      } else {
        await update(editing.id, patch)
        toast(`Attendance updated for ${v.emp} on ${v.date}`, 'success')
      }
      setEditing(null)
      reload?.()
    } catch (e) {
      toast(e.message || 'Could not save attendance.', 'error')
    }
  }

  const del = async (r) => {
    const ok = await confirm({
      title: 'Delete this attendance entry?',
      message: `${r.emp} — ${r.date} (${r.status}). This cannot be undone.`,
      confirmLabel: 'Delete',
    })
    if (!ok) return
    try {
      await remove(r.id)
      toast('Entry deleted', 'success')
    } catch (e) {
      toast(e.message || 'Could not delete entry.', 'error')
    }
  }

  const columns = [
    { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp} sub={r.manual ? 'Manual entry' : 'Employee'} /> },
    { key: 'date', label: 'Date', render: (r) => (
        <span className="flex items-center gap-1.5 text-slate-500"><CalendarDays size={12} className="text-slate-400" /><span className="tnum text-[12px] font-semibold">{r.date}</span></span>
      ) },
    { key: 'inTime', label: 'Check In', render: (r) => (
        <span className="flex items-center gap-1.5">
          {time(LogIn, r.inTime)}
          {r.lateIn && (
            <span className="flex items-center gap-0.5 rounded-full bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-bold text-rose-600" title={r.shiftStart ? `Shift starts ${timeLabel(r.shiftStart)} · late after 10 min` : 'Late check-in'}>
              <AlarmClock size={10} /> LATE
            </span>
          )}
        </span>
      ) },
    { key: 'outTime', label: 'Check Out', render: (r) => time(LogOut, r.outTime) },
    { key: 'hours', label: 'Working Hours', align: 'center', render: (r) => {
        const h = Number(r.hours) || 0
        return (
          <span className={`tnum text-[12.5px] font-bold ${h >= 8 ? 'text-emerald-600' : h > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
            {h > 0 ? `${h.toFixed(1)} h` : '—'}
          </span>
        )
      } },
    { key: 'status', label: 'Status', render: (r) => (
        <span className="flex flex-wrap items-center gap-1"><Pill tone={attendTone(r.status)}>{r.status}</Pill>{r.workMode === 'WFH' && <Pill tone="sky">WFH</Pill>}</span>
      ) },
    ...(readOnly ? [] : [{ key: 'action', label: 'Action', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <ActionBtn icon={Pencil} label="Edit" tone="amber" onClick={() => setEditing(r)} />
          <ActionBtn icon={Trash2} label="Delete" tone="roseSoft" onClick={() => del(r)} />
        </div>
      ) }]),
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />

      <div className="flex flex-wrap items-center gap-2">
        <DayPicker value={day} onChange={pickDay} label="Attendance date" allLabel="Whole month" />
        <label className="glass depth-1 flex w-fit items-center gap-2 rounded-2xl px-4 py-2.5 text-[12px] font-bold text-slate-600">
          <CalendarDays size={15} className="text-[#7b3ff2]" /> Month
          <input
            type="month" value={month}
            onChange={(e) => { setMonth(e.target.value); setDay('') }}
            className="bg-transparent font-extrabold text-slate-800 focus:outline-none"
          />
        </label>
      </div>

      <Toolbar
        title="Attendance"
        search={search}
        setSearch={setSearch}
        placeholder="Search Attendance…"
        note={readOnly
          ? "Your check-ins and check-outs, as recorded by the Attendance Portal / Sales Portal. Ask your admin to correct a wrong entry."
          : "Check-In / Check-Out happens through the Attendance Portal. Here Super Admin can fix, delete or add missed attendance. Manual changes do not apply salary cuts automatically — use the Salary Cut tab."}
      >
        {!readOnly && <button
          type="button"
          onClick={() => setEditing('new')}
          className="flex items-center justify-center gap-2 rounded-2xl bg-amber-500 hover:bg-amber-600 px-5 py-2.5 text-[13px] font-bold text-white shadow-md transition-transform active:scale-95 cursor-pointer"
        >
          <Plus size={16} /> Add Entry
        </button>}
      </Toolbar>

      <StaffTable columns={columns} rows={rows} gridCols={readOnly ? GRID_RO : GRID} minWidth={readOnly ? 760 : 900} emptyText="No attendance this month" />

      <FormModal
        open={!!editing}
        title={editing === 'new' ? 'Add Attendance' : 'Edit Attendance'}
        subtitle="Working Hours are calculated from Check In and Check Out. Choosing Absent / Leave clears the times."
        fields={fields}
        initial={initial}
        saveLabel={editing === 'new' ? 'Add Entry' : 'Save Changes'}
        onSave={save}
        onClose={() => setEditing(null)}
      />
    </motion.div>
  )
}
