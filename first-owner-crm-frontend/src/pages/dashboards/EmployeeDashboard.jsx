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
  UserPlus, PhoneCall, BookMarked, Users, CalendarCheck, FileBarChart, Route, UserRound,
} from 'lucide-react'

/*
 * EMPLOYEE DASHBOARD — sirf apna kaam.
 * Company ka paisa (expense, net cash, account balance, owner capital) yahan
 * kabhi nahi dikhta; sab kuch logged-in employee ke naam par filter hota hai.
 */
const ACTIONS = [
  { id: 'add-lead',   label: '+ Add Lead',      page: 'leads',          icon: UserPlus,      primary: true },
  { id: 'my-leads',   label: 'My Leads',        page: 'leads',          icon: PhoneCall,     grad: 'from-fuchsia-500 to-pink-500' },
  { id: 'customer',   label: 'Customers',       page: 'customer',       icon: Users,         grad: 'from-emerald-500 to-teal-500' },
  { id: 'reporting',  label: 'Daily Reporting', page: 'staff',          icon: FileBarChart,  grad: 'from-violet-500 to-purple-500' },
  { id: 'profile',    label: 'My Profile',      page: 'my-profile',     icon: UserRound,     grad: 'from-slate-500 to-slate-600' },
]

export default function EmployeeDashboard({ onNavigate }) {
  const { currentUser, canAccess, subRole } = useAuth()
  const d = useMyDashboardData(currentUser)
  const e = d.employee

  const actions = ACTIONS.filter((a) => canAccess(a.page))
  // Staff module employee ko allowed nahi hai — un buttons ko profile par bhejo
  const staffPage = canAccess('staff') ? 'staff' : 'my-profile'

  return (
    <div className="space-y-5 pb-10">
      <RoleHeader
        user={currentUser}
        roleId="employee"
        loading={d.loading}
        onReload={d.reload}
        subtitle={`Your data only · ${d.rangeLabel || 'This Month'} · Your leads, calls and attendance.`}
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

      <DailyPerformance perf={e?.performance} onNavigate={onNavigate} page={staffPage} />

      <QuickActions actions={actions} onNavigate={onNavigate} />

      {/* Attendance + target side by side */}
      <div className="mx-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <TargetProgress inc={e?.incentive} />
      </div>

      <div className="mx-6 grid grid-cols-1 gap-4">
        <MyPendingWork rows={e?.myPending} onNavigate={onNavigate} />
      </div>
    </div>
  )
}
