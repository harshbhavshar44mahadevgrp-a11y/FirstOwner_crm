import { motion } from 'motion/react'
import { Filter, Calendar, Briefcase, User, CalendarClock, Flag, X } from 'lucide-react'
import Tilt3D from '../Tilt3D'
import { SERVICES, EMPLOYEES, STATUS_OPTIONS } from '../../data/leads'
import Select from '../ui/Select'

function Field({ label, icon: Icon, children }) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
        <Icon size={13} className="text-brand-500" />
        {label}
      </label>
      <div className="field flex items-center rounded-xl px-3 py-2.5">{children}</div>
    </div>
  )
}

const inputCls =
  'w-full bg-transparent text-[13px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none'

export default function LeadFilters({ filters, setFilters, shown, total }) {
  const update = (key, val) => setFilters((f) => ({ ...f, [key]: val }))
  const clear = () =>
    setFilters({ leadDate: '', service: '', employee: '', followUp: '', status: '' })

  return (
    <Tilt3D max={5} lift={10} className="scene rounded-3xl">
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
              <Filter size={16} strokeWidth={2.3} />
            </div>
            <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">
              Lead Filters
            </h3>
          </div>
          <motion.span
            key={shown}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-full bg-gradient-to-r from-brand-500/12 to-accent-500/12 px-3.5 py-1.5 text-[12px] font-bold text-brand-700"
          >
            Showing <span className="tnum">{shown}</span> of <span className="tnum">{total}</span> leads
          </motion.span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Field label="Lead Date" icon={Calendar}>
            <input
              type="date"
              value={filters.leadDate}
              onChange={(e) => update('leadDate', e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="Service / Requirement" icon={Briefcase}>
            <Select
              value={filters.service}
              onChange={(e) => update('service', e.target.value)}
              className={inputCls}
            >
              <option value="">All Services</option>
              {SERVICES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          </Field>

          <Field label="Employee" icon={User}>
            <Select
              value={filters.employee}
              onChange={(e) => update('employee', e.target.value)}
              className={inputCls}
            >
              <option value="">All Employees</option>
              {EMPLOYEES.map((e2) => (
                <option key={e2} value={e2}>{e2}</option>
              ))}
            </Select>
          </Field>

          <Field label="Follow-up Date" icon={CalendarClock}>
            <input
              type="date"
              value={filters.followUp}
              onChange={(e) => update('followUp', e.target.value)}
              className={inputCls}
            />
          </Field>

          <Field label="Status" icon={Flag}>
            <Select
              value={filters.status}
              onChange={(e) => update('status', e.target.value)}
              className={inputCls}
            >
              <option value="">All Status</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>

          <div className="flex items-end">
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={clear}
              className="shine flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-700 to-slate-900 px-3 py-2.5 text-[13px] font-bold text-white shadow-md"
            >
              <X size={15} />
              Clear Filters
            </motion.button>
          </div>
        </div>
      </motion.div>
    </Tilt3D>
  )
}
