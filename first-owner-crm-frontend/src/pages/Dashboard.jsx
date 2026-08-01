import { useAuth } from '../context/Auth'
import SuperAdminDashboard from './dashboards/SuperAdminDashboard'
import AdminDashboard from './dashboards/AdminDashboard'
import EmployeeDashboard from './dashboards/EmployeeDashboard'

/*
 * Dashboard = role ka router.
 *
 * Pehle sabko ek hi (super-admin wala) dashboard dikhta tha — employee ko bhi
 * company ka net cash, account balance aur poori team ke numbers dikh jaate the.
 * Ab har role apna alag dashboard dekhta hai:
 *
 *   super-admin → poora company view (KPI + account + approvals + team)
 *   admin       → operations view (team performance, attendance, approvals)
 *   employee    → sirf apna kaam (my leads/calls/orders, daily reporting, attendance)
 */
export default function Dashboard(props) {
  const { roleId } = useAuth()

  switch (roleId) {
    case 'super-admin':
      return <SuperAdminDashboard {...props} />
    case 'admin':
      return <AdminDashboard {...props} />
    case 'employee':
    default:
      return <EmployeeDashboard onNavigate={props.onNavigate} />
  }
}
