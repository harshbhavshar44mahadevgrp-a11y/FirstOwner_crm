import { ClipboardList, Users, ClipboardCheck } from 'lucide-react'

/* ---- Daily Work Tasks page ke tabs ----
 * 'mine'  — sabko dikhta hai (employee + admin + super-admin)
 * 'team'  — kaam assign / track — sirf admin + super-admin (roles.js me guard)
 * 'report'— shaam ki submissions ka report — sirf admin + super-admin
 */
export const DAILY_TASK_TABS = [
  { id: 'mine',   label: 'My Tasks',        icon: ClipboardList },
  { id: 'team',   label: 'Assign & Track Tasks', icon: Users },
  { id: 'report', label: 'Submissions Report', icon: ClipboardCheck },
]
