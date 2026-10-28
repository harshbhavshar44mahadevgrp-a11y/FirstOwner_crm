import {
  Users, ClipboardList, CalendarCheck2,
  PlaneTakeoff, Wallet, Trophy, ClipboardCheck, Scissors, BadgeIndianRupee,
} from 'lucide-react'

/* ---- Staff tabs (order matches the screenshot) ---- */
export const STAFF_TABS = [
  { id: 'employees',  label: 'Employee List',      icon: Users },
  { id: 'reporting',  label: 'Daily Reporting',    icon: ClipboardList },
  // Daily Work Update — 12:40 PM aur 6:40 PM ke do slot
  { id: 'daily-update', label: 'Daily Update',     icon: ClipboardCheck },
  { id: 'leaves',     label: 'Leave Applications',  icon: PlaneTakeoff },
  { id: 'advance',    label: 'Advance Salary',     icon: Wallet },
  // Sirf Super Admin — portal ki attendance sudhaarna / jodna / hatana
  { id: 'attendance', label: 'Attendance',          icon: CalendarCheck2 },
  { id: 'salary-cut', label: 'Salary Cut / Deduction', icon: Scissors },
  // Mahine-wise salary — sabki ek hi screen par, month chun kar
  { id: 'payroll',    label: 'Monthly Payroll',     icon: BadgeIndianRupee },
  { id: 'incentive',  label: 'Incentive Report',   icon: Trophy },
]

/* ============================================================
   Employee List  (first five rows match the live CRM screen)
   ============================================================ */
export const employees = []

/* ============================================================
   Daily Reporting
   ============================================================ */
export const dailyReports = []

/* ============================================================
   Attendance
   ============================================================ */
export const attendance = []

/* ============================================================
   Leave Applications
   ============================================================ */
export const leaves = []

/* ============================================================
   Advance Salary
   ============================================================ */
export const advances = []

/* ============================================================
   Incentive Report
   ============================================================ */
export const incentives = [].map((r) => {
  const achievePct = r.target ? Math.round((r.achieved / r.target) * 100) : 0
  const earned = Math.round((r.achieved * r.incentivePct) / 100)
  return { ...r, achievePct, earned }
})
