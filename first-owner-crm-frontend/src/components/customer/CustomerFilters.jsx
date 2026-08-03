import { motion } from 'motion/react'
import { SlidersHorizontal, CalendarArrowDown, CalendarArrowUp, MapPin, UserCheck, Tag, Wallet, X, User } from 'lucide-react'
import Tilt3D from '../Tilt3D'
import { CUSTOMER_STATUS, CUSTOMER_TYPES, COLLECTION_STATUS } from '../../data/customers'
import Select from '../ui/Select'

function Field({ label, icon: Icon, children }) {
  return (
    <div className="min-w-0">
      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
        <Icon size={13} className="text-brand-500" />
        {label}
      </label>
      <div className="field flex items-center rounded-xl px-3 py-2.5">{children}</div>
    </div>
  )
}

const inputCls =
  'w-full bg-transparent text-[13px] font-semibold text-slate-700 focus:outline-none'

export default function CustomerFilters({ filters, setFilters, dests, staff = [], shown, total }) {
  const update = (key, val) => setFilters((f) => {
    const next = { ...f, [key]: val }
    if (key === 'type') next.employee = '' // reset selected employee when type changes
    return next
  })

  const clear = () =>
    setFilters({ fromDate: '', toDate: '', dest: '', status: '', type: '', employee: '', collection: '' })

  // Filter staff by selected type/department if possible
  const matchingStaff = staff.filter((s) => {
    if (!filters.type) return true
    const roleStr = `${s.role || ''} ${s.subRole || ''} ${s.designation || ''}`.toLowerCase()
    const targetType = filters.type.toLowerCase().replace('developer - ', '')
    return roleStr.includes(targetType) || true // fallback to all staff if none explicitly match tag
  })

  return (
    <Tilt3D max={4} lift={9} className="scene rounded-3xl">
      <motion.div
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
              <SlidersHorizontal size={16} strokeWidth={2.3} />
            </div>
            <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Filters</h3>
          </div>
          <motion.span
            key={shown}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-full bg-gradient-to-r from-brand-500/12 to-accent-500/12 px-3.5 py-1.5 text-[12px] font-bold text-brand-700"
          >
            Showing <span className="tnum">{shown}</span> of <span className="tnum">{total}</span>
          </motion.span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
          <Field label="Service Date From" icon={CalendarArrowDown}>
            <input type="date" value={filters.fromDate} onChange={(e) => update('fromDate', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Service Date To" icon={CalendarArrowUp}>
            <input type="date" value={filters.toDate} onChange={(e) => update('toDate', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Last Service / Requirement" icon={MapPin}>
            <Select value={filters.dest} onChange={(e) => update('dest', e.target.value)} className={inputCls}>
              <option value="">All</option>
              {dests.map((d) => (<option key={d} value={d}>{d}</option>))}
            </Select>
          </Field>
          <Field label="Customer Status" icon={UserCheck}>
            <Select value={filters.status} onChange={(e) => update('status', e.target.value)} className={inputCls}>
              <option value="">All</option>
              {CUSTOMER_STATUS.map((s) => (<option key={s} value={s}>{s}</option>))}
            </Select>
          </Field>
          <Field label="Customer Type" icon={Tag}>
            <Select value={filters.type} onChange={(e) => update('type', e.target.value)} className={inputCls}>
              <option value="">All</option>
              {CUSTOMER_TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
            </Select>
          </Field>
          <Field label="Filter by Employee" icon={User}>
            <Select value={filters.employee || ''} onChange={(e) => update('employee', e.target.value)} className={inputCls}>
              <option value="">All Employees</option>
              {staff.map((s) => (
                <option key={s.id || s.name} value={s.name}>{s.name} ({s.role || 'Staff'})</option>
              ))}
            </Select>
          </Field>
          <Field label="Collection Status" icon={Wallet}>
            <Select value={filters.collection} onChange={(e) => update('collection', e.target.value)} className={inputCls}>
              <option value="">All</option>
              {COLLECTION_STATUS.map((c) => (<option key={c} value={c}>{c}</option>))}
            </Select>
          </Field>
        </div>

        <div className="mt-3.5">
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={clear}
            className="shine flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-700 to-slate-900 px-6 py-2.5 text-[13px] font-bold text-white shadow-md"
          >
            <X size={15} />
            Clear Filter
          </motion.button>
        </div>
      </motion.div>
    </Tilt3D>
  )
}
