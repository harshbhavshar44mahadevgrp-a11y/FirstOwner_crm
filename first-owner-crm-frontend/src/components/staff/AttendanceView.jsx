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
import { useAuth } from '../../context/Auth'
// [NEW] 10:10 AM ke baad attendance → apne aap Half Day. Rule/time yahan hai:
import {
  ATTENDANCE_CUTOFF, evaluateCheckInRule, timeLabel, nowHM, todayISO,
} from '../../lib/employeeRules'

const GRID = 'grid-cols-[1.4fr_0.9fr_0.8fr_0.8fr_0.8fr_0.8fr]'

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
  const { rows: allRows, add, update, reload } = useCrmCollection('attendance', seedAttendance)
  const { rows: staffRows, update: updateStaff } = useCrmCollection('staff', [])
  const { rows: userRows } = useCrmCollection('users', [])
  const { rows: cutsData, add: addCut } = useCrmCollection('salary_cuts', [])
  const { currentUser, updateUser } = useAuth()

  const empNames = useMemo(() => staffRows.map((s) => s.name).filter(Boolean), [staffRows])
  const scope = useOwnScope()
  const data = useMemo(() => scope(allRows), [scope, allRows])

  const [search, setSearch] = useState('')
  const [checkInOpen, setCheckInOpen] = useState(false)
  const [checkOutOpen, setCheckOutOpen] = useState(false)

  const activeEmpList = useMemo(() => {
    const list = empNames.length ? empNames : ['Riddhi Sorathiya', 'Sneha Rank', 'Vishwajit Mori', 'Navnit Rathod', 'Darshana Parmar', 'Bhavin padhiyara', 'Kirtan Vekariya']
    return scope.isOwnOnly ? [scope.name || scope.username || 'Employee'] : list
  }, [scope, empNames])

  const checkInFields = useMemo(() => [
    { key: 'emp', label: 'Employee', type: 'select', options: activeEmpList, icon: User },
    { key: 'date', label: 'Date', type: 'text', readOnly: true, icon: CalendarDays },
    { key: 'inTimeLabel', label: 'Check In Time (Live Timestamp)', type: 'text', readOnly: true, icon: LogIn },
  ], [activeEmpList])

  const checkOutFields = useMemo(() => [
    { key: 'emp', label: 'Employee', type: 'select', options: activeEmpList, icon: User },
    { key: 'date', label: 'Date', type: 'text', readOnly: true, icon: CalendarDays },
    { key: 'outTimeLabel', label: 'Check Out Time (Live Timestamp)', type: 'text', readOnly: true, icon: LogOut },
  ], [activeEmpList])

  const checkInInitial = useMemo(() => ({
    emp: activeEmpList[0] || '',
    date: todayISO(),
    inTimeLabel: timeLabel(nowHM()),
  }), [activeEmpList, checkInOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  const checkOutInitial = useMemo(() => ({
    emp: activeEmpList[0] || '',
    date: todayISO(),
    outTimeLabel: timeLabel(nowHM()),
  }), [activeEmpList, checkOutOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = !q ? data : data.filter((a) => `${a.emp} ${a.date} ${a.status}`.toLowerCase().includes(q))
    return [...list].sort((a, b) => {
      const dateA = String(a.date || '')
      const dateB = String(b.date || '')
      if (dateA !== dateB) return dateB.localeCompare(dateA)

      const timeA = String(a.markedAt || a.inTime || '')
      const timeB = String(b.markedAt || b.inTime || '')
      return timeB.localeCompare(timeA)
    })
  }, [data, search])

  const cards = useMemo(() => {
    const present = data.filter((a) => a.status === 'Present').length
    const absent = data.filter((a) => a.status === 'Absent').length
    const onLeave = data.filter((a) => a.status === 'Leave').length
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

  // ── CHECK IN HANDLER (ALWAYS CREATES A FRESH ACTIVE ATTENDANCE ROW) ───────
  const handleCheckIn = async (v = {}) => {
    const selectedEmp = (typeof v === 'object' && v && v.emp) ? v.emp : null
    const empName = selectedEmp || currentUser?.name || currentUser?.username || scope.lockedEmp || scope.name || activeEmpList[0] || 'Employee'
    const currentHM = nowHM()
    const today = todayISO()

    // Always close modal immediately so UI never stays stuck
    setCheckInOpen(false)

    const targetUser = (userRows || []).find((u) => {
      const uName = String(u?.name || '').toLowerCase()
      const uUser = String(u?.username || '').toLowerCase()
      const target = String(empName).toLowerCase()
      return uName === target || uUser === target || uName.includes(target) || target.includes(uName)
    })
    const targetStaff = (staffRows || []).find((s) => {
      const sName = String(s?.name || '').toLowerCase()
      const target = String(empName).toLowerCase()
      return sName === target || sName.includes(target) || target.includes(sName)
    })
    const baseSalary = Number(targetUser?.salary ?? targetStaff?.salary) || 0

    const rule = evaluateCheckInRule(currentHM, baseSalary)
    const nowIso = new Date().toISOString()

    const newRecord = {
      emp: empName,
      date: today,
      inTime: currentHM,
      outTime: '',
      hours: 0,
      status: rule.status,
      lateIn: rule.lateIn,
      autoHalfDay: rule.autoHalfDay,
      markedAt: nowIso,
    }

    try {
      // Always create fresh active attendance record for this check-in
      await add(newRecord)
      toast(rule.message, rule.salaryCut > 0 ? 'error' : 'success')
      reload?.()

      // ── SALARY DEDUCTION IF LATE ─────────────────────────────────────────
      if (rule.salaryCut > 0) {
        try {
          const alreadyCut = (cutsData || []).find((c) => {
            const cEmp = String(c.emp || '').toLowerCase()
            const targetEmp = String(empName).toLowerCase()
            const myName = String(currentUser?.name || '').toLowerCase()
            const myUser = String(currentUser?.username || '').toLowerCase()
            return (cEmp === targetEmp || cEmp === myName || cEmp === myUser || cEmp.includes(targetEmp) || targetEmp.includes(cEmp)) && c.date === today && String(c.reason || '').includes('Late Attendance')
          })

          if (!alreadyCut) {
            await addCut({
              emp: empName,
              amount: rule.salaryCut,
              reason: 'For Late Attendance',
              date: today,
              createdAt: nowIso,
            })

            const empExistingCuts = (cutsData || []).filter((c) => {
              const cEmp = String(c.emp || '').toLowerCase()
              const targetEmp = String(empName).toLowerCase()
              return cEmp === targetEmp || cEmp.includes(targetEmp) || targetEmp.includes(cEmp)
            })
            const existingCutsSum = empExistingCuts.reduce((s, c) => s + (Number(c.amount) || 0), 0)
            const totalCut = existingCutsSum + rule.salaryCut
            const newNet = Math.max(0, baseSalary - totalCut)

            if (targetUser && updateUser) {
              await updateUser(targetUser.id, { salaryCut: totalCut, netSalary: newNet, cutReason: 'For Late Attendance' })
            }
            if (targetStaff && updateStaff) {
              await updateStaff(targetStaff.id, { salaryCut: totalCut, netSalary: newNet, cutReason: 'For Late Attendance' })
            }
          }
        } catch (cutErr) {
          console.error('Salary cut auto-add warning:', cutErr)
        }
      }
    } catch (e) {
      toast(e.message || 'Check-In nahi ho paaya.', 'error')
    }
  }

  // ── CHECK OUT HANDLER (UPDATES THE ACTIVE SHIFT RECORD) ───────────────────
  const handleCheckOut = async (v = {}) => {
    const selectedEmp = (typeof v === 'object' && v && v.emp) ? v.emp : null
    const empName = selectedEmp || currentUser?.name || currentUser?.username || scope.lockedEmp || scope.name || activeEmpList[0] || 'Employee'
    const currentHM = nowHM()
    const today = todayISO()

    // Always close modal immediately
    setCheckOutOpen(false)

    try {
      // Find active shift for today (with inTime but no outTime first, or latest today)
      const existing = (allRows || []).find((a) => {
        const rowEmp = String(a.emp || '').toLowerCase()
        const targetEmp = String(empName).toLowerCase()
        const matchEmp = (rowEmp === targetEmp || rowEmp.includes(targetEmp) || targetEmp.includes(rowEmp))
        return matchEmp && a.date === today && a.inTime && !a.outTime
      }) || (allRows || []).find((a) => {
        const rowEmp = String(a.emp || '').toLowerCase()
        const targetEmp = String(empName).toLowerCase()
        const matchEmp = (rowEmp === targetEmp || rowEmp.includes(targetEmp) || targetEmp.includes(rowEmp))
        return matchEmp && a.date === today
      })

      if (!existing || !existing.inTime) {
        return toast(`Aaj (${today}) ki active Check-In entry nahi mili. Pehle Check-In kijiye.`, 'error')
      }

      const hours = calcHours(existing.inTime, currentHM)

      await update(existing.id, {
        outTime: currentHM,
        hours,
        checkOutMarkedAt: new Date().toISOString(),
      })

      toast(`Check-Out successful at ${timeLabel(currentHM)} — Working hours: ${hours} hrs`, 'success')
    } catch (e) {
      toast(e.message || 'Check-Out nahi ho paaya.', 'error')
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Toolbar
          title="Attendance"
          search={search}
          setSearch={setSearch}
          placeholder="Search Attendance…"
          hideAddButton={true}
          note={`⏰ Attendance Rules: 10:10 AM ke baad Check-In karne par ₹200 Salary Cut (Reason: For Late Attendance) automatic deduct hota hai. 10:20 AM ke baad Check-In karne par Half Day mark hoti hai aur ₹200 Salary Cut hota hai.`}
        />
        {/* Employee aur admin ab Face Attendance se hi mark karte hain —
            manual Check In/Out sirf super-admin ke paas. */}
        {currentUser?.role === 'super-admin' && (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCheckInOpen(true)}
            className="flex items-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-[13px] font-bold text-white shadow-md transition-transform active:scale-95 cursor-pointer"
          >
            <LogIn size={16} /> Check In
          </button>
          <button
            type="button"
            onClick={() => setCheckOutOpen(true)}
            className="flex items-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 text-[13px] font-bold text-white shadow-md transition-transform active:scale-95 cursor-pointer"
          >
            <LogOut size={16} /> Check Out
          </button>
        </div>
        )}
      </div>

      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={700} emptyText="No attendance records found" />

      {/* CHECK IN MODAL */}
      <FormModal
        open={checkInOpen}
        title="Mark Check In"
        subtitle={`Check-In time live system stamp (${timeLabel(nowHM())}) se lock rehagi. 10:10 AM ke baad ₹200 Cut, 10:20 AM ke baad Half Day.`}
        fields={checkInFields}
        initial={checkInInitial}
        saveLabel="Confirm Check In"
        onSave={handleCheckIn}
        onClose={() => setCheckInOpen(false)}
      />

      {/* CHECK OUT MODAL */}
      <FormModal
        open={checkOutOpen}
        title="Mark Check Out"
        subtitle={`Check-Out time live system stamp (${timeLabel(nowHM())}) se lock rehagi aur working hours calculate honge.`}
        fields={checkOutFields}
        initial={checkOutInitial}
        saveLabel="Confirm Check Out"
        onSave={handleCheckOut}
        onClose={() => setCheckOutOpen(false)}
      />
    </motion.div>
  )
}
