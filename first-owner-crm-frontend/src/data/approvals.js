import { LayoutList, CreditCard, UserCog, Briefcase } from 'lucide-react'

/* ---- Approval tabs ---- */
export const APPROVAL_TABS = [
  { id: 'all',       label: 'Approval Master',   icon: LayoutList },
  { id: 'payment',   label: 'Payment Approval',  icon: CreditCard },
  { id: 'employee',  label: 'Employee Approval', icon: UserCog },
  { id: 'project',   label: 'Project Approval',  icon: Briefcase },
]

/* ---- Approval records ---- */
export const approvals = []
