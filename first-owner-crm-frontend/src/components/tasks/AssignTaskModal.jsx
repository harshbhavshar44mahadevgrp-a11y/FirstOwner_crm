// ─────────────────────────────────────────────────────────────────────────────
// AssignTaskModal.jsx — "Roz ka kaam assign karo" form  [NEW]
//
// FormModal generic hai par yahan ek cheez extra chahiye thi: EK saath KAI
// logon ko wahi kaam dena. Isliye ye apna modal hai — baaki look FormModal jaisa
// hi (dark glass) rakha gaya hai.
//
// Edit mode me employee lock rehta hai (kisi aur ko transfer karna ho to naya
// kaam assign karo — purane ka submit/review history gadbad na ho).
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Check, Users, CalendarDays, Clock, Flag, Repeat, ListTodo, Search } from 'lucide-react'
import Select from '../ui/Select'
import { TASK_PRIORITIES, TASK_DUE_DEFAULT, todayISO } from '../../lib/dailyTaskRules'

const ROLE_LABEL = { 'super-admin': 'Super Admin', admin: 'Admin', employee: 'Employee' }

const Label = ({ icon: Icon, children }) => (
  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-300">
    {Icon && <Icon size={13} className="text-brand-400" />}
    {children}
  </label>
)

export default function AssignTaskModal({
  open, mode = 'add', initial, users = [], defaultDate, onSave, onClose,
}) {
  const [v, setV] = useState({})
  const [picked, setPicked] = useState([])   // user ids
  const [q, setQ] = useState('')

  useEffect(() => {
    if (!open) return
    setQ('')
    setV({
      title: initial?.title || '',
      details: initial?.details || '',
      date: initial?.date || defaultDate || todayISO(),
      dueTime: initial?.dueTime || TASK_DUE_DEFAULT,
      priority: initial?.priority || 'Medium',
      estHours: initial?.estHours ?? '',
      repeat: initial?.repeat || 'once',
    })
    // Edit me employee fix hai; naye kaam me koi pre-select nahi.
    setPicked(initial?.assignedToId ? [String(initial.assignedToId)] : [])
  }, [open, initial, defaultDate])

  const set = (k) => (e) => {
    const val = e && e.target ? e.target.value : e
    setV((s) => ({ ...s, [k]: val }))
  }

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return users
    return users.filter((u) =>
      `${u.name || ''} ${u.username || ''} ${ROLE_LABEL[u.role] || u.role}`.toLowerCase().includes(needle))
  }, [users, q])

  const isEdit = mode === 'edit'
  const toggle = (id) => {
    if (isEdit) return
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }
  const allPicked = list.length > 0 && list.every((u) => picked.includes(String(u.id)))
  const toggleAll = () => {
    if (isEdit) return
    const ids = list.map((u) => String(u.id))
    setPicked((p) => (allPicked ? p.filter((x) => !ids.includes(x)) : [...new Set([...p, ...ids])]))
  }

  const submit = () => {
    const chosen = users.filter((u) => picked.includes(String(u.id)))
    onSave?.({ ...v, assignees: chosen.length ? chosen : (isEdit && initial ? [{
      id: initial.assignedToId, name: initial.assignedTo, role: initial.assignedToRole,
    }] : []) })
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] grid place-items-center p-4"
        >
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 290, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-brand-500/20 bg-slate-900/80 px-6 py-4 backdrop-blur">
              <div>
                <h3 className="text-[16px] font-extrabold tracking-tight text-slate-100">
                  {isEdit ? 'Kaam Edit Karo' : 'Roz ka Kaam Assign Karo'}
                </h3>
                <p className="mt-0.5 text-[12px] font-medium text-slate-400">
                  {isEdit
                    ? `${initial?.assignedTo || ''} • ${initial?.date || ''}`
                    : 'Ek hi kaam ek saath kai logon ko de sakte ho'}
                </p>
              </div>
              <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 ring-1 ring-slate-700 transition-colors hover:bg-slate-800 hover:text-slate-200">
                <X size={17} />
              </button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 overflow-y-auto bg-slate-900/50 p-6">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {/* Title */}
                <div className="sm:col-span-2">
                  <Label icon={ListTodo}>Kaam kya hai</Label>
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <input
                      value={v.title ?? ''} onChange={set('title')}
                      placeholder="Jaise — 20 naye leads ko call karo"
                      className="w-full bg-transparent text-[13.5px] font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Details */}
                <div className="sm:col-span-2">
                  <Label>Details / instructions</Label>
                  <div className="field rounded-xl px-3 py-2.5">
                    <textarea
                      rows={3} value={v.details ?? ''} onChange={set('details')}
                      placeholder="Point-wise likho — kya karna hai, kaunse client, kya expected output…"
                      className="w-full resize-none bg-transparent text-[13.5px] font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Assignee picker */}
                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <Label icon={Users}>
                      Kisko dena hai {picked.length > 0 && <span className="text-brand-400">({picked.length} chune)</span>}
                    </Label>
                    {!isEdit && list.length > 0 && (
                      <button onClick={toggleAll} className="mb-1.5 text-[11px] font-bold text-brand-400 hover:underline">
                        {allPicked ? 'Sabko hatao' : 'Sabko chuno'}
                      </button>
                    )}
                  </div>

                  {isEdit ? (
                    <div className="field flex items-center gap-2 rounded-xl px-3 py-2.5 opacity-70">
                      <span className="text-[13.5px] font-bold text-slate-100">{initial?.assignedTo}</span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        ({ROLE_LABEL[initial?.assignedToRole] || initial?.assignedToRole || 'Employee'}) — edit me badla nahi ja sakta
                      </span>
                    </div>
                  ) : (
                    <>
                      {users.length > 6 && (
                        <div className="field mb-2 flex items-center gap-2 rounded-xl px-3 py-2">
                          <Search size={14} className="text-slate-500" />
                          <input
                            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Naam se dhoondo…"
                            className="w-full bg-transparent text-[12.5px] font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none"
                          />
                        </div>
                      )}
                      <div className="scroll-area max-h-44 space-y-1.5 overflow-y-auto rounded-2xl bg-slate-950/40 p-2 ring-1 ring-white/5">
                        {list.length === 0 && (
                          <p className="px-2 py-4 text-center text-[12.5px] font-semibold text-slate-500">
                            Koi active employee / admin nahi mila
                          </p>
                        )}
                        {list.map((u) => {
                          const id = String(u.id)
                          const on = picked.includes(id)
                          return (
                            <button
                              key={id} type="button" onClick={() => toggle(id)}
                              className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                                on ? 'bg-brand-500/20 ring-1 ring-brand-500/40' : 'hover:bg-white/5'
                              }`}
                            >
                              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[12px] font-bold text-white ${
                                u.role === 'admin' ? 'bg-gradient-to-br from-indigo-500 to-violet-500' : 'bg-gradient-to-br from-sky-500 to-blue-500'
                              }`}>
                                {String(u.name || '?').charAt(0).toUpperCase()}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-bold text-slate-100">{u.name}</span>
                                <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                                  {ROLE_LABEL[u.role] || u.role}
                                </span>
                              </span>
                              {on && (
                                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-500 text-white">
                                  <Check size={12} strokeWidth={3} />
                                </span>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Date */}
                <div>
                  <Label icon={CalendarDays}>Kis din ka kaam</Label>
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <input type="date" value={v.date ?? ''} onChange={set('date')}
                      className="w-full bg-transparent text-[13.5px] font-semibold text-slate-100 focus:outline-none" />
                  </div>
                </div>

                {/* Due time */}
                <div>
                  <Label icon={Clock}>Kitne baje tak (submit deadline)</Label>
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <input type="time" value={v.dueTime ?? ''} onChange={set('dueTime')}
                      className="w-full bg-transparent text-[13.5px] font-semibold text-slate-100 focus:outline-none" />
                  </div>
                </div>

                {/* Priority */}
                <div>
                  <Label icon={Flag}>Priority</Label>
                  <Select
                    value={v.priority ?? 'Medium'} onChange={set('priority')}
                    options={TASK_PRIORITIES} ariaLabel="Priority" tone="dark"
                    className="field rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-slate-100"
                  />
                </div>

                {/* Estimated hours */}
                <div>
                  <Label icon={Clock}>Andaza — kitne ghante</Label>
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <input type="number" min="0" step="0.5" value={v.estHours ?? ''} onChange={set('estHours')}
                      placeholder="2"
                      className="w-full bg-transparent text-[13.5px] font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none" />
                  </div>
                </div>

                {/* Repeat */}
                <div className="sm:col-span-2">
                  <Label icon={Repeat}>Repeat</Label>
                  <Select
                    value={v.repeat ?? 'once'} onChange={set('repeat')}
                    options={[
                      { value: 'once', label: 'Sirf is din ka kaam' },
                      { value: 'daily', label: 'Roz ka kaam — agle din ek click me dobara ban jayega' },
                    ]}
                    ariaLabel="Repeat" tone="dark"
                    className="field rounded-xl px-3 py-2.5 text-[13.5px] font-semibold text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-brand-500/20 bg-slate-900/80 px-6 py-3.5 backdrop-blur">
              <p className="hidden text-[11.5px] font-medium text-slate-400 sm:block">
                Assign karte hi bell notification chali jayegi.
              </p>
              <div className="flex gap-3">
                <button onClick={onClose} className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-300 transition-colors hover:text-slate-100">
                  Cancel
                </button>
                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }}
                  onClick={submit}
                  className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg"
                  style={{ boxShadow: '0 10px 26px rgba(54,143,139,0.45)' }}
                >
                  <Check size={16} />
                  {isEdit ? 'Save Changes' : `Assign${picked.length > 1 ? ` (${picked.length})` : ''}`}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
