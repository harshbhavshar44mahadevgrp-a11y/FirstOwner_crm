// ─────────────────────────────────────────────────────────────────────────────
// DailyTasks.jsx — DAILY WORK TASKS  [NEW]
//
// Sidebar → "Daily Work Tasks".
//
//   SUPER-ADMIN / ADMIN  → teen tab: apna kaam, team ko kaam assign & track,
//                          aur shaam ki submissions ka report.
//   EMPLOYEE             → sirf "Mera Kaam" — jo kaam mila hai wo roz yahan
//                          dikhta hai, shaam ko wahi se submit hota hai.
//
// Tab permissions src/data/roles.js (SUB_TABS) me hain.
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ListTodo } from 'lucide-react'
import { useAuth } from '../context/Auth'
import { DAILY_TASK_TABS } from '../data/dailyTasks'
import StaffTabs from '../components/staff/StaffTabs'
import MyTasksView from '../components/tasks/MyTasksView'
import TeamTasksView from '../components/tasks/TeamTasksView'
import TaskReportView from '../components/tasks/TaskReportView'

const VIEWS = {
  mine:   MyTasksView,
  team:   TeamTasksView,
  report: TaskReportView,
}

export default function DailyTasks() {
  const { filterTabs } = useAuth()
  const tabs = useMemo(() => filterTabs('daily-tasks', DAILY_TASK_TABS), [filterTabs])
  const [tab, setTab] = useState(() => tabs[0]?.id || 'mine')
  const activeTab = tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id
  const View = VIEWS[activeTab] || MyTasksView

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
          <ListTodo size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Daily <span className="text-gradient">Work Tasks</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            Assign daily work — the team sees it, submits it by evening, and the details come straight to you
          </p>
        </div>
      </motion.div>

      {/* Tabs — employee ko sirf "Mera Kaam" dikhta hai to tab bar chhupa do */}
      {tabs.length > 1 && <StaffTabs active={activeTab} setActive={setTab} tabs={tabs} />}

      <AnimatePresence mode="wait">
        <View key={activeTab} />
      </AnimatePresence>
    </motion.div>
  )
}
