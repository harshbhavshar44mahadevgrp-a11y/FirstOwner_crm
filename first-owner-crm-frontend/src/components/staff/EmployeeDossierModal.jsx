import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X, User, Mail, Phone, Wallet, Calendar, CheckCircle2, Clock, AlertTriangle,
  ListTodo, ClipboardList, UserCheck, PhoneCall, Building2, TrendingUp, Sparkles, Filter
} from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { formatINR } from '../../lib/format'
import { currentMonth, rowMonth } from '../../lib/payroll'

export default function EmployeeDossierModal({ open, employee, onClose }) {
  const [tab, setTab] = useState('tasks')
  const [dateFilter, setDateFilter] = useState('all') // 'today', 'custom', 'week', 'month', 'all'
  const [customDate, setCustomDate] = useState('')

  // Fetch live collections to build complete dossier
  const { rows: tasks = [] } = useCrmCollection('daily_tasks', [])
  const { rows: updates = [] } = useCrmCollection('daily_updates', [])
  const { rows: attendance = [] } = useCrmCollection('attendance', [])
  const { rows: salaryCuts = [] } = useCrmCollection('salary_cuts', [])
  const { rows: customers = [] } = useCrmCollection('customers', [])

  if (!open || !employee) return null

  // Strict employee matching helper function
  const isMatch = (rec) => {
    if (!rec) return false
    const targetName = String(employee.name || '').trim().toLowerCase()
    const targetUsername = String(employee.username || '').trim().toLowerCase()
    const targetId = String(employee.id || '').trim()

    if (!targetName && !targetUsername && !targetId) return false

    const recId = String(rec.empId || rec.userId || rec.staffId || rec.id || '').trim()
    if (recId && targetId && recId === targetId) return true

    const recEmp = String(
      rec.emp || rec.employee || rec.empName || rec.user || rec.username || rec.assignedTo || rec.leadBy || rec.handler || ''
    ).trim().toLowerCase()

    if (!recEmp) return false

    if (targetUsername && recEmp === targetUsername) return true
    if (targetName && recEmp === targetName) return true

    if (recEmp.length >= 3 && targetName.length >= 3) {
      if (targetName.includes(recEmp) || recEmp.includes(targetName)) return true
    }

    return false
  }

  // Filter collections ONLY for this target employee
  const empTasks = tasks.filter(isMatch)
  const empUpdates = updates.filter(isMatch)
  const empAttendance = attendance.filter(isMatch)
  const empCuts = salaryCuts.filter(isMatch)
  const empCustomers = customers.filter(isMatch)

  // Date filtering logic
  const now = new Date()
  const filterByDate = (dateStr) => {
    if (!dateStr || dateFilter === 'all') return true
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return true

    if (dateFilter === 'today') {
      return d.toDateString() === now.toDateString()
    }
    if (dateFilter === 'custom' && customDate) {
      const recDate = d.toISOString().slice(0, 10)
      return recDate === customDate || dateStr.slice(0, 10) === customDate
    }
    if (dateFilter === 'week') {
      const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      return d >= oneWeekAgo
    }
    if (dateFilter === 'month') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    }
    return true
  }

  const filteredTasks = empTasks.filter((t) => filterByDate(t.date || t.createdAt || t.dueDate))
  const filteredUpdates = empUpdates.filter((u) => filterByDate(u.date || u.createdAt))
  const filteredAttendance = empAttendance.filter((a) => filterByDate(a.date))
  const filteredCuts = empCuts.filter((c) => filterByDate(c.date || c.createdAt))

  // Metrics computation
  const completedTasks = filteredTasks.filter((t) => t.status === 'Completed' || t.status === 'Done').length
  const pendingTasks = filteredTasks.length - completedTasks
  const taskCompletionRate = filteredTasks.length > 0 ? Math.round((completedTasks / filteredTasks.length) * 100) : 100

  const presentDays = filteredAttendance.filter((a) => a.status === 'Present' || a.status === 'Late').length
  const absentDays = filteredAttendance.filter((a) => a.status === 'Absent').length

  // Net payable ISI MAHINE ke cut se banta hai — upar wala date filter sirf
  // list dikhane ke liye hai. Pehle "All" par saare mahino ke cut jud kar net
  // 0 dikha dete the, chahe is mahine ek bhi cut na ho.
  const thisMonth = currentMonth()
  const totalCutAmount = empCuts
    .filter((c) => rowMonth(c) === thisMonth)
    .reduce((s, c) => s + Number(c.amount || 0), 0)
  const baseSalary = Number(employee.salary) || 0
  const netSalary = Math.max(0, baseSalary - totalCutAmount)

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-5xl rounded-3xl bg-white p-6 shadow-2xl border border-slate-200/80 my-8"
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <X size={18} />
          </button>

          {/* Employee Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5">
            <div className="flex items-center gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-2xl font-black text-white shadow-lg shadow-brand-500/20">
                {(employee.name || 'E').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-extrabold text-slate-800">{employee.name}</h2>
                  <span className="rounded-full bg-brand-500/10 px-3 py-0.5 text-[12px] font-bold text-brand-700">
                    {employee.role || 'Employee'}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${employee.status === 'Active' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-rose-500/10 text-rose-700'}`}>
                    {employee.status || 'Active'}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-[12.5px] font-medium text-slate-500">
                  <span className="flex items-center gap-1.5"><Phone size={13} className="text-brand-500" /> {employee.mobile || 'N/A'}</span>
                  <span className="flex items-center gap-1.5"><Mail size={13} className="text-brand-500" /> {employee.email || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Quick Salary Badge */}
            <div className="rounded-2xl bg-slate-50 p-3.5 border border-slate-200/60 flex items-center gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase text-slate-400 block">Base Salary</span>
                <span className="text-[14px] font-extrabold text-slate-800">₹{formatINR(baseSalary)}</span>
              </div>
              {totalCutAmount > 0 && (
                <div className="border-l border-slate-200 pl-3">
                  <span className="text-[11px] font-bold uppercase text-rose-500 block">Salary Cut</span>
                  <span className="text-[14px] font-extrabold text-rose-600">-₹{formatINR(totalCutAmount)}</span>
                </div>
              )}
              <div className="border-l border-slate-200 pl-3">
                <span className="text-[11px] font-bold uppercase text-emerald-600 block">Net Salary</span>
                <span className="text-[15px] font-black text-emerald-600">₹{formatINR(netSalary)}</span>
              </div>
            </div>
          </div>

          {/* Date Filter Toolbar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-3 border border-slate-200/50">
            <div className="flex items-center gap-2">
              <Filter size={15} className="text-brand-600" />
              <span className="text-[13px] font-bold text-slate-700">Filter Activity Period:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => { setDateFilter('today'); setCustomDate('') }}
                className={`rounded-xl px-3.5 py-1.5 text-[12px] font-bold transition-all ${dateFilter === 'today' ? 'bg-brand-600 text-white shadow-md' : 'bg-white text-slate-600 hover:bg-slate-200/60'}`}
              >
                Today
              </button>

              <div className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1 transition-all ${dateFilter === 'custom' ? 'border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20' : 'border-slate-200 bg-white'}`}>
                <Calendar size={13} className={dateFilter === 'custom' ? 'text-brand-600' : 'text-slate-400'} />
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => {
                    setCustomDate(e.target.value)
                    setDateFilter(e.target.value ? 'custom' : 'all')
                  }}
                  className="bg-transparent text-[12px] font-bold text-slate-700 focus:outline-none"
                  title="Select specific date from calendar"
                />
              </div>

              {[
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'all', label: 'All Time' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => { setDateFilter(f.id); setCustomDate('') }}
                  className={`rounded-xl px-3.5 py-1.5 text-[12px] font-bold transition-all ${dateFilter === f.id ? 'bg-brand-600 text-white shadow-md' : 'bg-white text-slate-600 hover:bg-slate-200/60'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Key Performance Indicators (KPIs) */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/50 p-3.5 border border-emerald-200/60">
              <div className="flex items-center justify-between text-emerald-700">
                <span className="text-[11px] font-extrabold uppercase">Tasks Completed</span>
                <CheckCircle2 size={16} />
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-black text-emerald-800">{completedTasks} <span className="text-[13px] font-medium text-emerald-600">/ {filteredTasks.length}</span></span>
                <span className="text-[12px] font-extrabold text-emerald-600">{taskCompletionRate}%</span>
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50/50 p-3.5 border border-blue-200/60">
              <div className="flex items-center justify-between text-blue-700">
                <span className="text-[11px] font-extrabold uppercase">Work Reports</span>
                <ClipboardList size={16} />
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-black text-blue-800">{filteredUpdates.length}</span>
                <span className="text-[11px] font-bold text-blue-600">Submitted</span>
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/50 p-3.5 border border-amber-200/60">
              <div className="flex items-center justify-between text-amber-700">
                <span className="text-[11px] font-extrabold uppercase">Attendance</span>
                <UserCheck size={16} />
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-black text-amber-800">{presentDays}d</span>
                <span className="text-[11px] font-bold text-rose-600">{absentDays} Absent</span>
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-purple-50 to-pink-50/50 p-3.5 border border-purple-200/60">
              <div className="flex items-center justify-between text-purple-700">
                <span className="text-[11px] font-extrabold uppercase">Assigned Clients</span>
                <Building2 size={16} />
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <span className="text-2xl font-black text-purple-800">{empCustomers.length}</span>
                <span className="text-[11px] font-bold text-purple-600">Active</span>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="mt-5 flex items-center gap-2 border-b border-slate-200">
            {[
              { id: 'tasks', label: 'Work Tasks History', icon: ListTodo, count: filteredTasks.length },
              { id: 'updates', label: 'Daily Work Updates', icon: ClipboardList, count: filteredUpdates.length },
              { id: 'attendance', label: 'Attendance & Cut Log', icon: Calendar, count: filteredAttendance.length },
              { id: 'clients', label: 'Assigned Clients & Leads', icon: Building2, count: empCustomers.length },
            ].map((t) => {
              const Icon = t.icon
              const active = tab === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-bold transition-colors ${active ? 'border-brand-600 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                >
                  <Icon size={15} />
                  {t.label}
                  <span className={`rounded-full px-2 py-0.2 text-[11px] font-extrabold ${active ? 'bg-brand-500/10 text-brand-700' : 'bg-slate-100 text-slate-600'}`}>
                    {t.count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Tab Content Areas */}
          <div className="mt-4 max-h-[360px] overflow-y-auto pr-1">
            {/* Tab 1: Work Tasks */}
            {tab === 'tasks' && (
              <div className="space-y-2.5">
                {filteredTasks.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 font-medium text-[13px]">
                    Is period me is employee ke koi tasks nahi mile.
                  </div>
                ) : (
                  filteredTasks.map((t, idx) => (
                    <div key={t.id || idx} className="rounded-2xl border border-slate-200/70 p-3.5 bg-slate-50/50 hover:bg-slate-50 transition-colors flex items-center justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-bold text-slate-800">{t.task || t.title || 'Daily Work Task'}</span>
                          <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${t.status === 'Completed' || t.status === 'Done' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>
                            {t.status || 'Pending'}
                          </span>
                        </div>
                        <p className="text-[12px] font-medium text-slate-500">{t.details || t.description || 'Routine employee task'}</p>
                      </div>
                      <div className="text-right text-[11.5px] font-bold text-slate-400">
                        <span>{t.date || t.dueDate || 'Today'}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 2: Daily Work Updates */}
            {tab === 'updates' && (
              <div className="space-y-2.5">
                {filteredUpdates.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 font-medium text-[13px]">
                    Is period me koi daily work updates submit nahi huye.
                  </div>
                ) : (
                  filteredUpdates.map((u, idx) => (
                    <div key={u.id || idx} className="rounded-2xl border border-slate-200/70 p-4 bg-white shadow-sm space-y-2">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-[13px] text-slate-800">{u.shift || u.type || 'Work Update'}</span>
                          <span className="text-[11.5px] font-medium text-slate-400">{u.date || u.time || 'Today'}</span>
                        </div>
                        <span className="rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                          {u.calls ? `${u.calls} Calls Made` : 'Report Submitted'}
                        </span>
                      </div>
                      <p className="text-[12.5px] font-medium text-slate-600 leading-relaxed">{u.workDone || u.summary || u.notes || 'Work completed for the day'}</p>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 3: Attendance & Cut Log */}
            {tab === 'attendance' && (
              <div className="space-y-2.5">
                {filteredAttendance.length === 0 && filteredCuts.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 font-medium text-[13px]">
                    Attendance & Salary Cut ka record clean hai.
                  </div>
                ) : (
                  <>
                    {filteredCuts.map((c, idx) => (
                      <div key={`cut-${c.id || idx}`} className="rounded-2xl border border-rose-200 p-3.5 bg-rose-50/40 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <AlertTriangle className="text-rose-600" size={18} />
                          <div>
                            <span className="text-[13px] font-bold text-rose-900 block">Salary Deduction: -₹{formatINR(c.amount || 200)}</span>
                            <span className="text-[11.5px] font-medium text-rose-700">{c.reason || employee.cutReason || 'Policy / Leave Deduction'}</span>
                          </div>
                        </div>
                        <span className="text-[11.5px] font-bold text-rose-600">{c.date || 'Active'}</span>
                      </div>
                    ))}

                    {filteredAttendance.map((a, idx) => (
                      <div key={`att-${a.id || idx}`} className="rounded-2xl border border-slate-200/70 p-3 bg-slate-50 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <UserCheck size={16} className="text-slate-500" />
                          <span className="text-[13px] font-bold text-slate-700">{a.date || 'Attendance Record'}</span>
                        </div>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${a.status === 'Present' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-rose-500/10 text-rose-700'}`}>
                          {a.status || 'Present'}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {/* Tab 4: Assigned Clients */}
            {tab === 'clients' && (
              <div className="space-y-2.5">
                {empCustomers.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 font-medium text-[13px]">
                    Is employee ko koi clients / leads assign nahi huye.
                  </div>
                ) : (
                  empCustomers.map((c, idx) => (
                    <div key={c.id || idx} className="rounded-2xl border border-slate-200/70 p-3.5 bg-slate-50/60 flex items-center justify-between">
                      <div>
                        <span className="text-[13px] font-bold text-slate-800 block">{c.name}</span>
                        <span className="text-[11.5px] font-medium text-slate-500">{c.mobile || '—'} • {c.lastService || 'General Client'}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[13px] font-extrabold text-brand-600 block">₹{formatINR(c.business || 0)}</span>
                        <span className="rounded-full bg-slate-200/60 px-2 py-0.5 text-[10.5px] font-bold text-slate-600">{c.status || 'Active'}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
