import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { CalendarCheck2, UserCheck, UserX, Clock, LogIn, LogOut, CalendarDays, User, AlarmClock } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, Pill, attendTone } from './ui'
import { attendance as seedAttendance } from '../../data/staff'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useOwnScope } from '../../lib/useOwnScope'
import { useCrmCollection } from '../../lib/useCrmCollection'
// [NEW] 10:10 AM ke baad attendance → apne aap Half Day. Rule/time yahan hai:
import {
  ATTENDANCE_CUTOFF, applyAttendanceRule, timeLabel, nowHM, todayISO,
} from '../../lib/employeeRules'

const GRID = 'grid-cols-[1.7fr_1fr_0.9fr_0.9fr_0.9fr_1fr]'

const STATUS_OPTIONS = ['Present', 'Absent', 'Half Day', 'Leave']

const ATT_FIELDS = [
  { key: 'emp', label: 'Employee', type: 'select', options: [], icon: User },
  { key: 'date', label: 'Date', type: 'date', icon: CalendarDays },
  { key: 'inTime', label: 'Check In', type: 'time', icon: LogIn },
  { key: 'outTime', label: 'Check Out', type: 'time', icon: LogOut },
  { key: 'hours', label: 'Working Hours', type: 'number' },
  { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
]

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

const columns = [
  { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp} sub="Employee" /> },
  { key: 'date', label: 'Date', render: (r) => (
      <span className="flex items-center gap-1.5 text-slate-500"><CalendarDays size={12} className="text-slate-400" /><span className="tnum text-[12px] font-semibold">{r.date}</span></span>
    ) },
  // [NEW] Late check-in ho to check-in time ke saath laal ghadi ka nishaan
  { key: 'inTime', label: 'Check In', render: (r) => (
      <span className="flex items-center gap-1.5">
        {time(LogIn, r.inTime)}
        {r.lateIn && (
          <span className="flex items-center gap-0.5 rounded-full bg-rose-500/12 px-1.5 py-0.5 text-[10px] font-bold text-rose-600" title={`${timeLabel(ATTENDANCE_CUTOFF)} ke baad — Half Day`}>
            <AlarmClock size={10} /> LATE
          </span>
        )}
      </span>
    ) },
  { key: 'outTime', label: 'Check Out', render: (r) => time(LogOut, r.outTime) },
  { key: 'hours', label: 'Working Hours', align: 'center', render: (r) => (
      <span className={`tnum text-[12.5px] font-bold ${r.hours >= 8 ? 'text-emerald-600' : r.hours > 0 ? 'text-amber-600' : 'text-slate-400'}`}>
        {r.hours > 0 ? `${r.hours.toFixed(1)} h` : '—'}
      </span>
    ) },
  { key: 'status', label: 'Status', render: (r) => <Pill tone={attendTone(r.status)}>{r.status}</Pill> },
]

/* Compute working hours from HH:MM in/out times */
function calcHours(inTime, outTime) {
  if (!inTime || !outTime) return 0
  const [ih, im] = inTime.split(':').map(Number)
  const [oh, om] = outTime.split(':').map(Number)
  const diff = (oh * 60 + om - (ih * 60 + im)) / 60
  return diff > 0 ? Math.round(diff * 10) / 10 : 0
}

export default function AttendanceView() {
  const { toast, setExporter } = useCrmUI()
  const { rows: allRows, add } = useCrmCollection('attendance', seedAttendance)
  // Live staff naam — admin ke dropdown ke liye (seed khaali hai)
  const { rows: staffRows } = useCrmCollection('staff', [])
  const empNames = useMemo(() => staffRows.map((s) => s.name).filter(Boolean), [staffRows])
  // Employee ko sirf apni attendance dikhti hai
  const scope = useOwnScope()
  const data = useMemo(() => scope(allRows), [scope, allRows])
  // Employee apne hi naam par entry bana sakta hai — dropdown lock; admin ko poori list
  //
  // [NEW] Employee ke form me "Check In" field nahi dikhti — us waqt ka time
  // system khud stamp karta hai. Isliye 10:10 ke baad aa kar 9:30 likh kar
  // Half Day se bacha nahi ja sakta. Admin ke form me sab kuch pehle jaisa hai
  // (wo kisi ki bhi attendance manually sudhar sakta hai).
  const formFields = useMemo(() => {
    const list = empNames.length ? empNames : ['Riddhi Sorathiya', 'Sneha Rank', 'Vishwajit Mori', 'Navnit Rathod', 'Darshana Parmar', 'Bhavin padhiyara', 'Kirtan Vekariya']
    return ATT_FIELDS.map((f) => (f.key === 'emp'
      ? { ...f, options: scope.isOwnOnly ? [scope.name || scope.username || 'Employee'] : list }
      : f))
  }, [scope, empNames])

  const formInitial = useMemo(() => {
    const defaultIn = nowHM() || '09:30'
    const defaultOut = '18:30'
    return {
      status: 'Present',
      date: todayISO(),
      inTime: defaultIn,
      outTime: defaultOut,
      hours: calcHours(defaultIn, defaultOut),
      ...(scope.lockedEmp ? { emp: scope.lockedEmp } : {})
    }
  }, [scope])
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return data
    return data.filter((a) => `${a.emp} ${a.date} ${a.status}`.toLowerCase().includes(q))
  }, [data, search])

  const cards = useMemo(() => {
    const present = data.filter((a) => a.status === 'Present').length
    const absent = data.filter((a) => a.status === 'Absent').length
    const onLeave = data.filter((a) => a.status === 'Leave').length
    // [NEW] Late aane ki wajah se jitni Half Day lagi
    const halfDay = data.filter((a) => a.status === 'Half Day').length
    return [
      { id: 'records', label: 'Attendance Rows', value: data.length, icon: CalendarCheck2, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'present', label: 'Present',          value: present,     icon: UserCheck,      grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.32)' },
      { id: 'half',    label: 'Half Day (Late)',  value: halfDay,     icon: AlarmClock,     grad: 'from-amber-500 to-orange-500',  glow: 'rgba(179,154,99,0.32)' },
      { id: 'absent',  label: 'Absent',           value: absent,      icon: UserX,          grad: 'from-rose-500 to-pink-500',     glow: 'rgba(244,63,94,0.32)' },
      { id: 'leave',   label: 'On Leave',         value: onLeave,     icon: Clock,          grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.32)' },
    ]
  }, [data])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-attendance', rows, EXPORT_COLS))
  }, [rows, setExporter])

  const handleAdd = async (v) => {
    // ── [NEW] LATE RULE ────────────────────────────────────────────────────
    // 10:10 AM ke baad check-in → status apne aap "Half Day" (aadhi chhutti).
    // Employee ke case me check-in time system ka abhi ka time hota hai.
    const markedAt = nowHM()
    const ruled = applyAttendanceRule(v, markedAt)
    const hours = Number(ruled.hours) || calcHours(ruled.inTime, ruled.outTime)
    try {
      await add({
        ...ruled,
        hours,
        markedAt: new Date().toISOString(),   // audit: kab mark kiya gaya
      })
      setAddOpen(false)
      toast(
        ruled.autoHalfDay
          ? `${ruled.inTime} — ${timeLabel(ATTENDANCE_CUTOFF)} ke baad, isliye Half Day lagi`
          : 'Attendance mark ho gaya',
        ruled.autoHalfDay ? 'error' : 'success',
      )
    } catch (e) { toast(e.message, 'error') }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <Toolbar
        title="Attendance"
        search={search}
        setSearch={setSearch}
        placeholder="Search Attendance…"
        addLabel="+ Mark Attendance"
        onAdd={() => setAddOpen(true)}
        /* [NEW] note me late rule bata diya — employee ko pehle se pata rahe */
        note={`Daily check-in / check-out log with computed working hours. ⏰ Rule: ${timeLabel(ATTENDANCE_CUTOFF)} ke baad attendance di to us din ki attendance apne aap HALF DAY ho jaati hai. Employee ka check-in time system khud stamp karta hai.`}
      />
      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1100} emptyText="No attendance records found" />

      <FormModal
        open={addOpen}
        title="Mark Attendance"
        subtitle={scope.isOwnOnly
          ? `Check-in time abhi ka (${nowHM()}) lagega — ${timeLabel(ATTENDANCE_CUTOFF)} ke baad Half Day ho jayegi`
          : 'Log a check-in / check-out entry'}
        fields={formFields}
        initial={formInitial}
        saveLabel="Save Attendance"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />
    </motion.div>
  )
}
