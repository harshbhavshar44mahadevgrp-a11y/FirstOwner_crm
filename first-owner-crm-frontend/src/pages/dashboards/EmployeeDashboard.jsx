import { useAuth } from '../../context/Auth'
import { useMyDashboardData } from '../../lib/useMyDashboardData'
import RoleHeader from '../../components/dashboard/RoleHeader'
import StatCard from '../../components/dashboard/StatCard'
import DailyPerformance from '../../components/dashboard/DailyPerformance'
import QuickActions from '../../components/dashboard/QuickActions'
import TargetProgress from '../../components/dashboard/TargetProgress'
import MyPendingWork from '../../components/dashboard/MyPendingWork'
import TodayTasksPanel from '../../components/dashboard/TodayTasksPanel'
import ShiftPanel from '../../components/sales/ShiftPanel'
import { isSalesRole } from '../../data/roles'
import {
  UserPlus, PhoneCall, BookMarked, Users, CalendarCheck, FileBarChart, Route, UserRound, ListChecks,
} from 'lucide-react'

/*
 * EMPLOYEE DASHBOARD — sirf apna kaam.
 * Company ka paisa (expense, net cash, account balance, owner capital) yahan
 * kabhi nahi dikhta; sab kuch logged-in employee ke naam par filter hota hai.
 */
// `sales`: true = salespeople only, false = everyone else, unset = all.
const ACTIONS = [
  { id: 'portal',     label: 'Open Sales Portal', page: 'bde-desk',     icon: PhoneCall,     primary: true, sales: true },
  { id: 'tasks',      label: 'Daily Work Tasks', page: 'daily-tasks',   icon: ListChecks,    grad: 'from-amber-500 to-orange-500' },
  { id: 'customer',   label: 'Customers',       page: 'customer',       icon: Users,         grad: 'from-emerald-500 to-teal-500' },
  { id: 'my-work',    label: 'My Work',         page: 'staff',          icon: FileBarChart,  grad: 'from-violet-500 to-purple-500', hint: 'Updates, leave, attendance' },
  { id: 'profile',    label: 'My Profile',      page: 'my-profile',     icon: UserRound,     grad: 'from-slate-500 to-slate-600' },
]

export default function EmployeeDashboard({ onNavigate }) {
  const { currentUser, canAccess, subRole } = useAuth()
  const sales = isSalesRole(subRole)
  const d = useMyDashboardData(currentUser, { sales })
  const e = d.employee

  const actions = ACTIONS.filter((a) => canAccess(a.page) && (a.sales === undefined || a.sales === sales))
  // Staff module employee ko allowed nahi hai — un buttons ko profile par bhejo
  const staffPage = canAccess('staff') ? 'staff' : 'my-profile'

  return (
    <div className="space-y-5 pb-10">
      <RoleHeader
        user={currentUser}
        roleId="employee"
        loading={d.loading}
        onReload={d.reload}
        subtitle={`Your data only · ${d.rangeLabel || 'This Month'} · ${sales ? 'Your Sales Portal leads, follow-ups and target.' : 'Your tasks, updates and attendance.'}`}
      />

      {d.error && (
        <p className="mx-6 rounded-2xl bg-rose-500/10 px-4 py-3 text-[13px] font-semibold text-rose-600">
          {d.error}
        </p>
      )}

      {/* Start / pause / end the day (sales staff have this inside the Sales Portal) */}
      {!isSalesRole(subRole) && <ShiftPanel onNavigate={onNavigate} />}

      {/* Aaj ka assign kiya hua kaam — sabse upar, taaki miss na ho */}
      <TodayTasksPanel onNavigate={onNavigate} />

      {/* My KPI grid */}
      <div className="mx-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {(e?.kpis || []).map((kpi, i) => <StatCard key={kpi.id} kpi={kpi} index={i} />)}
      </div>

      {e?.performance && <DailyPerformance perf={e.performance} onNavigate={onNavigate} page={staffPage} />}

      <QuickActions actions={actions} onNavigate={onNavigate} />

      {/* Attendance + target side by side */}
      {e?.incentive && (
        <div className="mx-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TargetProgress inc={e.incentive} />
        </div>
      )}

      <div className="mx-6 grid grid-cols-1 gap-4">
        <MyPendingWork rows={e?.myPending} onNavigate={onNavigate} />
      </div>
    </div>
  )
}
