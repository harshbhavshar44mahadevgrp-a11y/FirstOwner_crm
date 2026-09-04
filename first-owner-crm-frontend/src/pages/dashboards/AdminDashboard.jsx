import { useState } from 'react'
import {
  UserPlus, BookMarked, Users, ShieldCheck, Route, FileBarChart, CalendarCheck, Wallet2,
} from 'lucide-react'
import ScopeBar from '../../components/ScopeBar'
import KpiCard from '../../components/KpiCard'
import CommandCenter from '../../components/CommandCenter'
import BottomTables from '../../components/BottomTables'
import PendingApprovalSummary from '../../components/PendingApprovalSummary'
import CustomerDuesPanel from '../../components/dashboard/CustomerDuesPanel'
import CustomerDuesModal from '../../components/dashboard/CustomerDuesModal'
import UpcomingDues from '../../components/dashboard/UpcomingDues'
import TeamPerformance from '../../components/dashboard/TeamPerformance'
import TeamAttendance from '../../components/dashboard/TeamAttendance'
import QuickActions from '../../components/dashboard/QuickActions'
import BirthdayPanel from '../../components/dashboard/BirthdayPanel'
import TodayTasksPanel from '../../components/dashboard/TodayTasksPanel'
import { useAuth } from '../../context/Auth'
import { useDashboardData } from '../../lib/useDashboardData'
import { useMyDashboardData } from '../../lib/useMyDashboardData'

/*
 * ADMIN DASHBOARD — operations chalane ka view.
 * Super-admin wale owner-level cards (Account Balance, Net Cash) yahan nahi
 * dikhte; uski jagah team performance, attendance aur approval queues aage hain.
 */
const HIDDEN_KPIS = new Set(['balance', 'netcash'])
const HIDDEN_COMMAND = new Set(['c-balance', 'c-netcash'])

const ACTIONS = [
  { id: 'approval', label: 'Approvals',      page: 'approval',       icon: ShieldCheck, primary: true },
  { id: 'leads',    label: 'Lead Master',    page: 'leads',          icon: UserPlus,    grad: 'from-fuchsia-500 to-pink-500' },
  { id: 'staff',    label: 'Staff & Team',   page: 'staff',          icon: Users,       grad: 'from-sky-500 to-blue-500' },
  { id: 'reports',  label: 'Reports',        page: 'reports',        icon: FileBarChart,grad: 'from-violet-500 to-purple-500' },
  { id: 'receive',  label: 'Receive Master', page: 'receive-master', icon: Wallet2,     grad: 'from-emerald-500 to-teal-500' },
  { id: 'attend',   label: 'Attendance',     page: 'staff',          icon: CalendarCheck, grad: 'from-teal-500 to-emerald-500' },
]

export default function AdminDashboard({ audience, setAudience, period, setPeriod, onNavigate }) {
  const [duesOpen, setDuesOpen] = useState(false)
  const { currentUser, canAccess } = useAuth()
  const d = useDashboardData(audience, period, currentUser)
  const t = useMyDashboardData(currentUser)

  const kpis = (d.primaryKpis || []).filter((k) => !HIDDEN_KPIS.has(k.id))
  const commandKpis = (d.commandKpis || []).filter((k) => !HIDDEN_COMMAND.has(k.id))
  const summary = (d.accountSummary || []).filter((r) => !/account balance|total balance/i.test(r.metric))
  const actions = ACTIONS.filter((a) => canAccess(a.page))

  return (
    <div className="space-y-5 pb-10">
      <ScopeBar
        audience={audience}
        setAudience={setAudience}
        period={period}
        setPeriod={setPeriod}
      />

      {d.error && (
        <p className="mx-6 rounded-2xl bg-rose-500/10 px-4 py-3 text-[13px] font-semibold text-rose-600">
          {d.error}
        </p>
      )}

      <div className="mx-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {kpis.map((kpi, i) => (
          <KpiCard key={kpi.id} kpi={kpi} index={i} spark={d.sparkTrends?.[kpi.id]}
            onClick={kpi.id === 'custpending' ? () => setDuesOpen(true) : undefined} />
        ))}
      </div>

      <CommandCenter
        onNavigate={onNavigate}
        audience={audience}
        period={period}
        kpis={commandKpis}
        revenue={d.revenueSeries}
        rangeLabel={d.rangeLabel}
      />

      {/* Aaj team ko kya kaam diya aur kitna submit hua */}
      <TodayTasksPanel onNavigate={onNavigate} />

      <BirthdayPanel />
      <TeamPerformance team={t.team?.team} totals={t.team?.totals} onNavigate={onNavigate} />
      <TeamAttendance att={t.team?.attendanceToday} onNavigate={onNavigate} />

      <QuickActions
        actions={actions}
        onNavigate={onNavigate}
        title="Admin Quick Actions"
        subtitle="Approvals aur team ka roz ka kaam."
      />

      <UpcomingDues rows={d.upcomingDues} onOpen={() => setDuesOpen(true)} />

      <CustomerDuesModal
        open={duesOpen}
        rows={d.customerDues}
        onClose={() => setDuesOpen(false)}
        onNavigate={onNavigate}
        onSaved={d.reload}
      />

      <CustomerDuesPanel rows={d.customerDues} onNavigate={onNavigate} onSaved={d.reload} />

      <PendingApprovalSummary rows={d.pendingApprovalRows} onNavigate={onNavigate} />

      <BottomTables
        onNavigate={onNavigate}
        audience={audience}
        period={period}
        summary={summary}
        pending={d.pendingWork}
      />
    </div>
  )
}
