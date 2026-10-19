import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Sun, Users, CheckCircle2, Clock, Calendar, AlertCircle, FileText,
  ChevronRight, ChevronDown, UserCheck, PhoneCall, Sparkles, Filter, RefreshCw
} from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useAuth } from '../../context/Auth'
import { Pill } from '../staff/ui'

const todayISO = () => new Date().toISOString().slice(0, 10)

const norm = (v) => String(v || '').trim().toLowerCase()

export default function DailyEmployeeWorkSummary({ onNavigate }) {
  const [selectedDate, setSelectedDate] = useState(todayISO())
  const [expandedEmployee, setExpandedEmployee] = useState(null)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')

  const { inMyTeam } = useAuth()

  // Fetch live CRM data
  const { rows: staffList = [] } = useCrmCollection('staff', [])
  const { rows: userList = [] } = useCrmCollection('users', [])
  const { rows: taskList = [] } = useCrmCollection('daily_tasks', [])
  const { rows: updateList = [] } = useCrmCollection('daily_updates', [])
  const { rows: leadList = [] } = useCrmCollection('leads', [])
  const { rows: attendanceList = [] } = useCrmCollection('attendance', [])

  // Consolidate employees (excluding pure Admin / Super-Admin from work logs unless they have tasks)
  const employees = useMemo(() => {
    const map = new Map()

    // 1. From staff collection
    if (Array.isArray(staffList)) {
      staffList.forEach((s) => {
        const name = s.name || s.username
        if (!name) return
        const role = s.role || 'Employee'
        if (norm(role) === 'super-admin' || norm(role) === 'super admin') return
        map.set(norm(name), {
          id: s.id || `staff_${name}`,
          name: name,
          role: role,
          mobile: s.mobile || '—',
          email: s.email || '—',
          salary: s.salary || 0,
        })
      })
    }

    // 2. From users collection
    if (Array.isArray(userList)) {
      userList.forEach((u) => {
        const name = u.name || u.username
        if (!name) return
        const role = u.role || 'employee'
        if (norm(role) === 'super-admin' || norm(role) === 'super admin') return
        const key = norm(name)
        if (!map.has(key)) {
          map.set(key, {
            id: u.id || `user_${name}`,
            name: name,
            role: role,
            mobile: u.mobile || '—',
            email: u.email || '—',
          })
        }
      })
    }

    // CTO / BDM → sirf apni team
    return Array.from(map.values()).filter(inMyTeam)
  }, [staffList, userList, inMyTeam])

  // Filter employees by search & role
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      // Exclude admin if roleFilter is not All or Admin
      if (norm(emp.role) === 'admin' && roleFilter !== 'All' && roleFilter !== 'Admin') {
        return false
      }
      if (roleFilter !== 'All' && norm(emp.role) !== norm(roleFilter)) {
        return false
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const match = `${emp.name} ${emp.role} ${emp.mobile}`.toLowerCase()
        if (!match.includes(q)) return false
      }
      return true
    })
  }, [employees, search, roleFilter])

  // Work Summary per Employee for selectedDate
  const employeeWorkMap = useMemo(() => {
    const out = {}

    filteredEmployees.forEach((emp) => {
      const empNameNorm = norm(emp.name)
      const empIdNorm = norm(emp.id)

      // Tasks for this date
      const empTasks = (taskList || []).filter((t) => {
        const tDate = t.date || t.dueDate || t.createdAt?.slice(0, 10)
        if (tDate !== selectedDate) return false
        const assignedName = norm(t.assignedTo || t.assignedToName || t.employeeName)
        const assignedId = norm(t.assignedToId)
        return assignedName === empNameNorm || assignedId === empIdNorm
      })

      // Daily Updates for this date
      const empUpdates = (updateList || []).filter((u) => {
        const uDate = u.date || u.createdAt?.slice(0, 10)
        if (uDate !== selectedDate) return false
        const uName = norm(u.employeeName || u.name || u.author || u.createdBy)
        return uName === empNameNorm
      })

      // Leads handled/updated on this date
      const empLeads = (leadList || []).filter((l) => {
        const lDate = l.lead_date || l.updatedAt?.slice(0, 10) || l.createdAt?.slice(0, 10)
        if (lDate !== selectedDate) return false
        const ownerName = norm(l.assignedTo || l.leadBy || l.bookedBy || l.salesBy || l.owner)
        return ownerName === empNameNorm
      })

      // Attendance record on this date
      const attRecord = (attendanceList || []).find((a) => {
        const aDate = a.date || a.createdAt?.slice(0, 10)
        if (aDate !== selectedDate) return false
        const aName = norm(a.employeeName || a.name || a.staffName)
        return aName === empNameNorm
      })

      const completedTasks = empTasks.filter((t) => t.status === 'Completed' || t.submitted || t.completedAt)
      const pendingTasks = empTasks.filter((t) => t.status !== 'Completed' && !t.submitted && !t.completedAt)

      out[emp.id] = {
        tasks: empTasks,
        completedTasks,
        pendingTasks,
        updates: empUpdates,
        leads: empLeads,
        attendance: attRecord ? attRecord.status || 'Present' : 'Present',
        inTime: attRecord?.inTime || '09:30 AM',
        hasWork: empTasks.length > 0 || empUpdates.length > 0 || empLeads.length > 0,
      }
    })

    return out
  }, [filteredEmployees, taskList, updateList, leadList, attendanceList, selectedDate])

  const totalEmployeesCount = filteredEmployees.length
  const activeWorkCount = useMemo(() => {
    return Object.values(employeeWorkMap).filter((w) => w.hasWork).length
  }, [employeeWorkMap])

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 }}
      className="glass-strong glass-sheen mx-6 rounded-3xl p-6 shadow-xl"
    >
      {/* Header Banner */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200/60 pb-5 dark:border-slate-800/60">
        <div className="flex items-start gap-3.5">
          <div className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/25">
            <Sun size={24} strokeWidth={2.3} className="animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                Morning Digest · Super Admin Report
              </span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <Sparkles size={12} /> Live Sync
              </span>
            </div>
            <h2 className="mt-1 text-[20px] font-black tracking-tight text-slate-800 dark:text-white">
              Daily Employee Work Summary <span className="text-gradient">Report</span>
            </h2>
            <p className="mt-0.5 text-[13px] font-medium text-slate-500 dark:text-slate-400">
              Har employee ne aaj/kal kya kya kaam kiya — tasks, daily updates, leads handled aur work details.
            </p>
          </div>
        </div>

        {/* Date Filter & Refresh */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="glass flex items-center gap-2 rounded-2xl px-3.5 py-2 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
            <Calendar size={16} className="text-brand-500" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent font-bold outline-none cursor-pointer text-slate-700 dark:text-slate-250"
            />
          </div>

          <button
            onClick={() => setSelectedDate(todayISO())}
            className={`rounded-2xl px-3.5 py-2 text-[12.5px] font-bold transition-all ${
              selectedDate === todayISO()
                ? 'bg-brand-500 text-white shadow-md shadow-brand-500/20'
                : 'glass text-slate-600 dark:text-slate-300 hover:bg-slate-500/10'
            }`}
          >
            Today
          </button>
        </div>
      </div>

      {/* Stats Summary Bar */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass rounded-2xl p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">Total Staff</p>
          <p className="mt-1 text-[20px] font-black text-slate-800 dark:text-white">{totalEmployeesCount} Members</p>
        </div>
        <div className="glass rounded-2xl p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Work Logged</p>
          <p className="mt-1 text-[20px] font-black text-emerald-700 dark:text-emerald-400">{activeWorkCount} Active Today</p>
        </div>
        <div className="glass rounded-2xl p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-accent-600 dark:text-accent-400">Date Selected</p>
          <p className="mt-1 text-[15px] font-extrabold text-slate-800 dark:text-white">{selectedDate}</p>
        </div>
        <div className="glass rounded-2xl p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Status</p>
          <p className="mt-1 text-[15px] font-extrabold text-amber-700 dark:text-amber-400">Verified Employee Wise</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Search employee by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="glass w-full rounded-2xl px-4 py-2.5 pl-9 text-[13px] font-semibold text-slate-800 dark:text-white outline-none focus:border-brand-500/50"
          />
          <Filter size={15} className="absolute left-3 top-3.5 text-slate-400" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Sales Executive', 'Telecaller', 'Developer', 'HR', 'MetaAds', 'BDE'].map((role) => (
            <button
              key={role}
              onClick={() => setRoleFilter(role)}
              className={`rounded-xl px-3 py-1.5 text-[12px] font-bold transition-all ${
                roleFilter === role
                  ? 'bg-brand-500 text-white shadow-sm'
                  : 'glass text-slate-600 dark:text-slate-300 hover:bg-slate-500/10'
              }`}
            >
              {role}
            </button>
          ))}
        </div>
      </div>

      {/* Employee-Wise Work Cards Grid */}
      <div className="mt-6 space-y-4">
        {filteredEmployees.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/30 p-8 text-center border border-dashed border-slate-200 dark:border-slate-700">
            <Users size={32} className="mx-auto text-slate-400 mb-2" />
            <p className="text-[14px] font-bold text-slate-600 dark:text-slate-300">Koi Employee nahi mila.</p>
          </div>
        ) : (
          filteredEmployees.map((emp) => {
            const work = employeeWorkMap[emp.id] || {}
            const isExpanded = expandedEmployee === emp.id
            const taskCount = work.tasks?.length || 0
            const completedCount = work.completedTasks?.length || 0
            const leadCount = work.leads?.length || 0
            const updateCount = work.updates?.length || 0

            return (
              <div
                key={emp.id}
                className="glass overflow-hidden rounded-2xl border border-transparent transition-all hover:border-brand-500/50 shadow-sm"
              >
                {/* Employee Header Row */}
                <div
                  onClick={() => setExpandedEmployee(isExpanded ? null : emp.id)}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between cursor-pointer hover:bg-slate-500/10 transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 text-white font-extrabold text-[15px] shadow-sm animate-pulse-slow">
                      {emp.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-[15px] font-extrabold text-slate-800 dark:text-white">{emp.name}</h4>
                        <Pill tone="brand">{emp.role}</Pill>
                        <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                          {work.attendance || 'Present'}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[12px] font-medium text-slate-600 dark:text-slate-400">
                        📞 {emp.mobile} · ✉️ {emp.email}
                      </p>
                    </div>
                  </div>

                  {/* Summary Badges */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 rounded-xl glass px-3 py-1.5 text-[12px] font-bold text-slate-700 dark:text-slate-200">
                      <CheckCircle2 size={14} className="text-emerald-500" />
                      <span>Tasks: {completedCount}/{taskCount}</span>
                    </div>

                    <div className="flex items-center gap-1.5 rounded-xl glass px-3 py-1.5 text-[12px] font-bold text-slate-700 dark:text-slate-200">
                      <PhoneCall size={14} className="text-accent-500" />
                      <span>Leads: {leadCount}</span>
                    </div>

                    <div className="flex items-center gap-1.5 rounded-xl glass px-3 py-1.5 text-[12px] font-bold text-slate-700 dark:text-slate-200">
                      <FileText size={14} className="text-brand-500" />
                      <span>Reports: {updateCount}</span>
                    </div>

                    <button className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                      {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    </button>
                  </div>
                </div>

                {/* Expanded Detailed Breakdown */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="border-t border-slate-200/40 dark:border-slate-800 bg-white/35 dark:bg-black/15 p-5 space-y-4"
                    >
                      {/* 1. Daily Work Updates Submitted */}
                      <div>
                        <h5 className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                          <FileText size={15} /> Daily Work Report / Updates ({selectedDate}):
                        </h5>
                        {work.updates?.length > 0 ? (
                          <div className="mt-2 space-y-2">
                            {work.updates.map((u, idx) => (
                              <div key={u.id || idx} className="rounded-xl bg-white/60 dark:bg-slate-800/60 p-3 border border-slate-200/30 dark:border-slate-750 text-[13px]">
                                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
                                  <span>Update #{idx + 1}</span>
                                  <span>{u.createdAt?.slice(11, 16) || 'Submitted'}</span>
                                </div>
                                <p className="font-semibold text-slate-800 dark:text-slate-100 whitespace-pre-wrap">
                                  {u.text || u.workSummary || u.notes || u.title || 'Work update submitted.'}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1.5 text-[12.5px] font-semibold text-slate-500 italic">
                            Is date ko koi daily written update submit nahi kiya gaya.
                          </p>
                        )}
                      </div>

                      {/* 2. Tasks Assigned & Done */}
                      <div>
                        <h5 className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                          <CheckCircle2 size={15} /> Tasks Breakdown ({taskCount} Total):
                        </h5>
                        {taskCount > 0 ? (
                          <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                            {work.tasks.map((t) => (
                              <div key={t.id} className="rounded-xl bg-white/60 dark:bg-slate-800/60 p-3 border border-slate-200/30 dark:border-slate-750 flex items-start gap-2.5">
                                <div className={`mt-0.5 h-3 w-3 rounded-full flex-none ${t.status === 'Completed' || t.submitted ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                <div className="flex-1">
                                  <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">{t.title || t.task}</p>
                                  {t.desc && <p className="text-[12px] font-medium text-slate-500 mt-0.5">{t.desc}</p>}
                                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-450">
                                    <span>Due: {t.dueTime || 'EOD'}</span>
                                    <span className={`font-bold ${t.status === 'Completed' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                      {t.status || (t.submitted ? 'Submitted' : 'Pending')}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1.5 text-[12.5px] font-semibold text-slate-500 italic">
                            Is date ke liye koi official task assigned nahi mila.
                          </p>
                        )}
                      </div>

                      {/* 3. Leads Handled / Processed */}
                      <div>
                        <h5 className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-accent-700 dark:text-accent-400">
                          <PhoneCall size={15} /> Leads Processed ({leadCount}):
                        </h5>
                        {leadCount > 0 ? (
                          <div className="mt-2 space-y-1.5">
                            {work.leads.map((l) => (
                              <div key={l.id} className="flex items-center justify-between rounded-xl bg-white/60 dark:bg-slate-800/60 px-3.5 py-2 border border-slate-200/30 dark:border-slate-750 text-[12.5px]">
                                <span className="font-bold text-slate-800 dark:text-slate-200">{l.name || l.customerName} (📱 {l.phone || l.mobile})</span>
                                <span className="rounded-md bg-white/80 dark:bg-slate-700 px-2 py-0.5 font-extrabold text-slate-600 dark:text-slate-350 text-[11px]">{l.status || 'New Lead'}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1.5 text-[12.5px] font-semibold text-slate-500 italic">
                            Is date ko koi lead record action nahi mila.
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })
        )}
      </div>
    </motion.section>
  )
}
