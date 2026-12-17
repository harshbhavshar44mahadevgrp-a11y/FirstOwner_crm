import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { UserCog, Briefcase } from 'lucide-react'
import { useAuth } from '../context/Auth'
import { STAFF_TABS } from '../data/staff'
import StaffTabs from '../components/staff/StaffTabs'
import EmployeeView from '../components/staff/EmployeeView'
import ReportingView from '../components/staff/ReportingView'
// [NEW] Daily Work Update (12:40 PM / 6:40 PM) — employee submit, admin review
import DailyUpdateView from '../components/staff/DailyUpdateView'
import LeaveView from '../components/staff/LeaveView'
import AdvanceView from '../components/staff/AdvanceView'
import IncentiveView from '../components/staff/IncentiveView'
import SalaryCutView from '../components/staff/SalaryCutView'
import PayrollView from '../components/staff/PayrollView'
import AttendanceView from '../components/staff/AttendanceView'
import { isMetaAdsRole } from '../data/roles'

const VIEWS = {
  employees:  EmployeeView,
  reporting:  ReportingView,
  'daily-update': DailyUpdateView,   // [NEW]
  leaves:     LeaveView,
  advance:    AdvanceView,
  attendance: AttendanceView,       // sirf super-admin (roles.js)
  'salary-cut': SalaryCutView,
  payroll:    PayrollView,
  incentive:  IncentiveView,
}

export default function Staff({ onNavigate }) {
  const { filterTabs, roleId, subRole } = useAuth()
  // Employee ke liye ye team section nahi, uska apna kaam hai
  const mine = roleId === 'employee'
  // MetaAds staff give their daily update inside the Meta Ads Center.
  const metaStaff = mine && isMetaAdsRole(subRole)
  // Employee ko sirf Daily Reporting / Daily Update / Attendance / Leave /
  // Advance dikhte hain — Employee List aur Incentive Report super-admin ke liye.
  const tabs = useMemo(() => filterTabs('staff', STAFF_TABS).filter((t) => !(metaStaff && t.id === 'daily-update')), [filterTabs, metaStaff])
  const [tab, setTab] = useState(() => tabs[0]?.id || 'employees')
  const activeTab = tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id
  const View = VIEWS[activeTab] || EmployeeView

  if (!tabs.length) return null

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 px-6 pb-12"
    >
      {/* Heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex items-center gap-3 pt-1"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          {mine ? <Briefcase size={23} strokeWidth={2.1} /> : <UserCog size={23} strokeWidth={2.1} />}
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            {mine
              ? <>My <span className="text-gradient">Work</span></>
              : <>Staff &amp; <span className="text-gradient">Developers</span></>}
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            {mine
              ? 'Your daily update, reporting, leave, advance and salary cut — only yours'
              : 'Employee, daily update, attendance, leave and salary workflow in one workspace'}
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <StaffTabs active={activeTab} setActive={setTab} tabs={tabs} />

      {/* Active tab view */}
      <AnimatePresence mode="wait">
        <View key={activeTab} onNavigate={onNavigate} />
      </AnimatePresence>
    </motion.div>
  )
}
