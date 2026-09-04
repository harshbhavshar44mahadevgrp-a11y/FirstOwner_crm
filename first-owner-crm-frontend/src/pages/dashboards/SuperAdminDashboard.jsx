import { useState } from 'react'
import ScopeBar from '../../components/ScopeBar'
import KpiCard from '../../components/KpiCard'
import CommandCenter from '../../components/CommandCenter'
import BottomTables from '../../components/BottomTables'
import NetCashModal from '../../components/dashboard/NetCashModal'
import PendingApprovalSummary from '../../components/PendingApprovalSummary'
import CustomerDuesPanel from '../../components/dashboard/CustomerDuesPanel'
import CustomerDuesModal from '../../components/dashboard/CustomerDuesModal'
import UpcomingDues from '../../components/dashboard/UpcomingDues'
import ApprovalMaster from '../../components/ApprovalMaster'
import TeamPerformance from '../../components/dashboard/TeamPerformance'
import TeamAttendance from '../../components/dashboard/TeamAttendance'
import BirthdayPanel from '../../components/dashboard/BirthdayPanel'
import TodayTasksPanel from '../../components/dashboard/TodayTasksPanel'
import DailyEmployeeWorkSummary from '../../components/dashboard/DailyEmployeeWorkSummary'
import { useAuth } from '../../context/Auth'
import { useDashboardData } from '../../lib/useDashboardData'
import { useMyDashboardData } from '../../lib/useMyDashboardData'

/*
 * SUPER ADMIN DASHBOARD — poora company view.
 * Ye wahi purana full dashboard hai (KPI grid, command center, account summary,
 * approvals, service-wise), plus team performance aur attendance snapshot.
 */
export default function SuperAdminDashboard({ audience, setAudience, period, setPeriod, onNavigate }) {
  const { currentUser } = useAuth()
  const [netCashOpen, setNetCashOpen] = useState(false)
  const [duesOpen, setDuesOpen] = useState(false)
  const d = useDashboardData(audience, period, currentUser)
  const t = useMyDashboardData(currentUser)
  const kpis = d.primaryKpis || []

  const getKpiHandler = (id) => {
    if (id === 'netcash') return () => setNetCashOpen(true)
    if (id === 'custpending') return () => setDuesOpen(true)
    if (id === 'leads') return () => onNavigate?.('leads')
    if (id === 'clients') return () => onNavigate?.('customer')
    if (id === 'approval') return () => onNavigate?.('approval')
    if (id === 'balance') return () => onNavigate?.('banking-master')
    if (id === 'business' || id === 'collection' || id === 'expense') return () => onNavigate?.('receive-master')
    if (id === 'employees') return () => onNavigate?.('staff')
    return () => onNavigate?.('reports')
  }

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

      {/* Primary KPI grid */}
      <div className="mx-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {kpis.map((kpi, i) => (
          <KpiCard
            key={kpi.id}
            kpi={kpi}
            index={i}
            spark={d.sparkTrends?.[kpi.id]}
            onClick={getKpiHandler(kpi.id)}
          />
        ))}
      </div>

      <NetCashModal open={netCashOpen} onClose={() => setNetCashOpen(false)} />

      <CustomerDuesModal
        open={duesOpen}
        rows={d.customerDues}
        onClose={() => setDuesOpen(false)}
        onNavigate={onNavigate}
        onSaved={d.reload}
      />

      {/* Kis date ko client payment karega — teen sabse paas wale waade */}
      <UpcomingDues rows={d.upcomingDues} onOpen={() => setDuesOpen(true)} />

      <CommandCenter
        onNavigate={onNavigate}
        audience={audience}
        period={period}
        kpis={d.commandKpis}
        revenue={d.revenueSeries}
        rangeLabel={d.rangeLabel}
      />
      <BottomTables
        onNavigate={onNavigate}
        audience={audience}
        period={period}
        summary={d.accountSummary}
        pending={d.pendingWork}
      />
      {/* Aaj team ko kya kaam diya aur kitna submit hua */}
      <TodayTasksPanel onNavigate={onNavigate} />

      {/* Daily Employee Work Summary — Employee-wise work report for Super Admin */}
      <DailyEmployeeWorkSummary onNavigate={onNavigate} />

      <BirthdayPanel />
      <TeamPerformance team={t.team?.team} totals={t.team?.totals} onNavigate={onNavigate} />
      <TeamAttendance att={t.team?.attendanceToday} onNavigate={onNavigate} />
      <CustomerDuesPanel rows={d.customerDues} onNavigate={onNavigate} onSaved={d.reload} />

      <PendingApprovalSummary rows={d.pendingApprovalRows} onNavigate={onNavigate} />
      <ApprovalMaster onNavigate={onNavigate} rows={d.pendingApprovalRows} />
    </div>
  )
}
