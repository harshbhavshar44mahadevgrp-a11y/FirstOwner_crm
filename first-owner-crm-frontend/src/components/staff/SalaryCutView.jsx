import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Scissors, Coins, CalendarDays, User, StickyNote, Trash2, ChevronDown, CalendarRange } from 'lucide-react'
import StatCards from './StatCards'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, ActionBtn } from './ui'
import { formatINR } from '../../lib/format'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useAuth } from '../../context/Auth'
import { samePerson, rowMonth, currentMonth, monthLabel } from '../../lib/payroll'

// Half/full day cut mahine ke 30 din par nikalta hai — jo Meta/HR me aam
// tareeka hai. Salary pata na ho to amount haath se hi bharna padega.
const CUT_TYPES = ['Custom Amount', 'Half Day', 'Full Day (Absent)']
// From -> To ke beech kitne din (dono shaamil). Kai din ki chhutti ho to bhi
// ek hi entry banti hai — amount = per-day cut x din.
const dayCount = (from, to) => {
  if (!to || to === from) return 1
  const a = new Date(`${from}T00:00:00`)
  const b = new Date(`${to}T00:00:00`)
  if (isNaN(a) || isNaN(b) || b < a) return 1
  return Math.round((b - a) / 86400000) + 1
}

const dayCut = (salary, type) => {
  const perDay = (Number(salary) || 0) / 30
  if (type === 'Half Day') return Math.round(perDay / 2)
  if (type === 'Full Day (Absent)') return Math.round(perDay)
  return 0
}

/*
 * Kisi ek bande ke, EK MAHINE ke cut ka total.
 *
 * Pehle yahan us bande ke SAARE mahino ke cut jod diye jaate the aur net
 * salary usi se banti thi — isliye do-teen mahine baad net 0 pe atak jaata
 * tha aur naya mahina shuru hone par bhi wahi 0 dikhta rehta tha. Cut us hi
 * mahine ka lagna chahiye jis mahine ki entry hai.
 *
 * Naam ka milaan bhi EXACT hai (case chhod kar) — pehle substring se milta
 * tha, jisse "Ravi" ka cut "Ravi Patel" ki salary me kat jaata tha.
 */
const monthCutTotal = (cuts, empName, month, skipId) =>
  (cuts || [])
    .filter((c) =>
      String(c.id) !== String(skipId) &&
      samePerson(c, { name: empName }) &&
      rowMonth(c) === month)
    .reduce((s, c) => s + (Number(c.amount) || 0), 0)

export default function SalaryCutView() {
  const { toast, setExporter, confirm } = useCrmUI()
  const { roleId, updateUser, currentUser } = useAuth()
  const isSuperAdmin = roleId === 'super-admin' || roleId === 'admin'

  const { rows: staffRows, update: updateStaff } = useCrmCollection('staff')
  const { rows: userRows } = useCrmCollection('users')
  const { rows: cutsData, add: addCut, remove: removeCut } = useCrmCollection('salary_cuts')

  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [expanded, setExpanded] = useState(null)
  const thisMonth = currentMonth()
  // Screen ek hi mahine ka hisaab dikhata hai — naya mahina = saaf slate.
  // Purana mahina dekhna ho to upar month picker se.
  const [month, setMonth] = useState(thisMonth)

  // Clean employee names dropdown
  const empList = useMemo(() => {
    const all = [...(staffRows || []), ...(userRows || [])]
      .filter((u) => u && u.role !== 'super-admin' && u.role !== 'Super Admin' && u.username !== 'Harsh')
    const unique = []
    const seen = new Set()
    all.forEach((e) => {
      const name = e.name || e.username
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase())
        unique.push(name)
      }
    })
    return unique
  }, [staffRows, userRows])

  const formFields = useMemo(() => [
    { key: 'emp', label: 'Select Employee', type: 'select', options: empList, icon: User },
    { key: 'cutType', label: 'Cut Type', type: 'select', options: CUT_TYPES, icon: Scissors },
    { key: 'amount', label: 'Salary Cut / Deduction (₹)', type: 'number', icon: Coins, placeholder: 'Leave blank if Half/Full Day is selected' },
    { key: 'date', label: 'From Date', type: 'date', icon: CalendarDays },
    { key: 'toDate', label: 'To Date (leave blank = 1 day)', type: 'date', icon: CalendarRange },
    { key: 'reason', label: 'Deduction Reason / Remarks', type: 'textarea', icon: StickyNote, full: true, placeholder: 'e.g. Late arrival / Advance adjustment' },
  ], [empList])

  const formInitial = useMemo(() => ({
    emp: empList[0] || '',
    cutType: CUT_TYPES[0],
    amount: '',
    date: new Date().toISOString().split('T')[0],
    toDate: '',
    reason: ''
  }), [empList])

  const filteredCuts = useMemo(() => {
    let list = Array.isArray(cutsData) ? cutsData : []
    
    // Non-admins (employees) should only see their own salary cuts
    if (!isSuperAdmin && currentUser) {
      const myName = String(currentUser.name || '').trim().toLowerCase()
      const myUser = String(currentUser.username || '').trim().toLowerCase()
      list = list.filter((c) => {
        const emp = String(c.emp || '').trim().toLowerCase()
        return emp === myName || emp === myUser
      })
    }

    list = list.filter((c) => rowMonth(c) === month)
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter((c) => `${c.emp || ''} ${c.reason || ''}`.toLowerCase().includes(q))
  }, [cutsData, search, isSuperAdmin, currentUser, month])

  // Stat Cards
  const cards = useMemo(() => {
    let list = Array.isArray(cutsData) ? cutsData : []
    
    if (!isSuperAdmin && currentUser) {
      const myName = String(currentUser.name || '').trim().toLowerCase()
      const myUser = String(currentUser.username || '').trim().toLowerCase()
      list = list.filter((c) => {
        const emp = String(c.emp || '').trim().toLowerCase()
        return emp === myName || emp === myUser
      })
    }
    list = list.filter((c) => rowMonth(c) === month)

    const totalAmount = list.reduce((s, c) => s + (Number(c.amount) || 0), 0)
    const affectedEmps = new Set(list.map((c) => c.emp)).size
    const leaveDays = list.filter((c) => c.cutType && c.cutType !== CUT_TYPES[0])
      .reduce((s, c) => s + (c.cutType === 'Half Day' ? 0.5 : 1) * (Number(c.days) || 1), 0)

    return [
      { id: 'monthAmt',  label: `${monthLabel(month)} Cut`, value: totalAmount, prefix: '₹', icon: CalendarDays, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.32)' },
      { id: 'cuts',      label: 'Cut Entries',        value: list.length,  icon: Coins,    grad: 'from-rose-500 to-pink-500',     glow: 'rgba(244,63,94,0.32)' },
      { id: 'leaveDays', label: 'Leave Days Cut',     value: leaveDays,    decimals: leaveDays % 1 ? 1 : 0, icon: Scissors, grad: 'from-sky-500 to-cyan-500', glow: 'rgba(14,165,233,0.32)' },
      { id: 'affected',  label: 'Employees Affected', value: affectedEmps, icon: User,     grad: 'from-indigo-500 to-violet-500', glow: 'rgba(99,102,241,0.32)' },
    ]
  }, [cutsData, isSuperAdmin, currentUser, month])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-salary-cuts', filteredCuts, [
      { key: 'emp', label: 'Employee' },
      { key: 'cutType', label: 'Cut Type' },
      { key: 'amount', label: 'Cut Amount (₹)' },
      { key: 'reason', label: 'Reason' },
      { key: 'date', label: 'From Date' },
      { key: 'toDate', label: 'To Date' },
      { key: 'days', label: 'Days' }
    ]))
  }, [filteredCuts, setExporter])

  const handleApplyCut = async (v) => {
    const empName = v.emp
    const cutType = v.cutType || CUT_TYPES[0]
    const reason = v.reason || ''
    const date = v.date || new Date().toISOString().split('T')[0]

    if (!empName) return toast('Please select an employee', 'error')

    const targetUser = (userRows || []).find((u) => u?.name?.toLowerCase() === empName.toLowerCase() || u?.username?.toLowerCase() === empName.toLowerCase())
    const targetStaff = (staffRows || []).find((s) => s?.name?.toLowerCase() === empName.toLowerCase() || s?.username?.toLowerCase() === empName.toLowerCase())
    const baseSalary = salaryOf(empName)

    // Half/Full Day chuna hai to amount salary se khud nikal aata hai; haath se
    // bhara ho to wahi chalta hai.
    const toDate = v.toDate && v.toDate !== date ? v.toDate : ''
    const days = dayCount(date, toDate)
    const perDay = dayCut(baseSalary, cutType)
    const amount = perDay ? perDay * days : Number(v.amount) || 0

    if (cutType !== CUT_TYPES[0] && !perDay && !Number(v.amount)) {
      return toast(`${empName} has no salary set — enter the amount manually`, 'error')
    }
    if (amount <= 0) return toast('Cut amount must be greater than 0', 'error')

    try {
      await addCut({
        emp: empName,
        amount,
        cutType,
        reason,
        date,
        toDate,
        days,
        createdAt: new Date().toISOString()
      })

      // Employee row par jo salaryCut/netSalary dikhta hai wo ISI MAHINE ka
      // hisaab hai. Agar koi purane mahine ki entry peeche se bhar raha hai to
      // aaj ka payable chhedna galat hoga — us mahine ka record Monthly Payroll
      // me apne aap sahi dikhta hai.
      const cutMonth = rowMonth({ date })
      const totalCut = monthCutTotal(cutsData, empName, cutMonth) + amount
      const newNet = Math.max(0, baseSalary - totalCut)
      const isThisMonth = cutMonth === currentMonth()

      if (targetUser && updateUser && isThisMonth) {
        await updateUser(targetUser.id, {
          salaryCut: totalCut,
          netSalary: newNet,
          cutMonth,
          cutReason: reason
        })
      }

      if (targetStaff && isThisMonth) {
        await updateStaff(targetStaff.id, {
          salaryCut: totalCut,
          netSalary: newNet,
          cutMonth,
          cutReason: reason
        })
      }

      setAddOpen(false)
      toast(`${empName}: ${days > 1 ? `${days}-day ` : ''}${cutType === CUT_TYPES[0] ? '' : cutType + ' '}cut of ₹${formatINR(amount)} applied`, 'success')
    } catch (e) {
      toast(e.message || 'Could not apply salary cut', 'error')
    }
  }

  const handleDeleteCut = async (c) => {
    const ok = await confirm({
      title: 'Remove Salary Cut?',
      message: `Remove ${c.emp}'s salary cut of ₹${formatINR(c.amount)}?`,
      confirmLabel: 'Remove Cut'
    })
    if (!ok) return

    try {
      await removeCut(c.id)

      const targetUser = (userRows || []).find((u) => u?.name?.toLowerCase() === c.emp?.toLowerCase() || u?.username?.toLowerCase() === c.emp?.toLowerCase())
      const targetStaff = (staffRows || []).find((s) => s?.name?.toLowerCase() === c.emp?.toLowerCase() || s?.username?.toLowerCase() === c.emp?.toLowerCase())

      const baseSalary = salaryOf(c.emp)
      // Sirf usi mahine ka hisaab dobara banta hai jis mahine ka cut hataya —
      // baaki mahine jaise the waise rehte hain.
      const cutMonth = rowMonth(c)
      const totalRemainingCut = monthCutTotal(cutsData, c.emp, cutMonth, c.id)
      const newNet = Math.max(0, baseSalary - totalRemainingCut)
      const isThisMonth = cutMonth === currentMonth()

      if (targetUser && updateUser && isThisMonth) {
        await updateUser(targetUser.id, {
          salaryCut: totalRemainingCut,
          netSalary: newNet,
          cutReason: totalRemainingCut > 0 ? targetUser.cutReason : ''
        })
      }

      if (targetStaff && isThisMonth) {
        await updateStaff(targetStaff.id, {
          salaryCut: totalRemainingCut,
          netSalary: newNet,
          cutMonth,
          cutReason: totalRemainingCut > 0 ? targetStaff.cutReason : ''
        })
      }

      toast(`${c.emp}'s salary cut removed`, 'success')
    } catch (e) {
      toast(e.message || 'Delete failed', 'error')
    }
  }

  // Base salary users ya staff — dono me se jahan mile. Pehle sirf users row
  // mil jaati thi aur uska salary khaali hota tha, isliye Base/Net '—' dikhta tha.
  const salaryOf = (emp) => {
    const e = String(emp || '').trim().toLowerCase()
    const match = (r) => String(r?.name || '').trim().toLowerCase() === e ||
                         String(r?.username || '').trim().toLowerCase() === e
    const sal = (r) => Number(r?.salary) || 0
    return Math.max(
      ...(userRows || []).filter(match).map(sal),
      ...(staffRows || []).filter(match).map(sal),
      0
    )
  }

  // Ek employee = ek row. Uski saari dates andar khulti hain.
  const groups = useMemo(() => {
    const map = new Map()
    for (const c of filteredCuts) {
      // "rajveer", "Rajveer ", "RAJVEER" — sab ek hi bando
      const name = String(c.emp || '—').trim()
      const key = name.toLowerCase()
      if (!map.has(key)) map.set(key, { emp: name, rows: [], total: 0 })
      const g = map.get(key)
      g.rows.push(c)
      g.total += Number(c.amount) || 0
    }
    const list = [...map.values()]
    for (const g of list) g.rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    return list.sort((a, b) => b.total - a.total)
  }, [filteredCuts])

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <label className="glass depth-1 flex w-fit items-center gap-2 rounded-2xl px-4 py-2.5 text-[12px] font-bold text-slate-600">
        <CalendarDays size={15} className="text-[#2D6795]" /> Month
        <input
          type="month" value={month} max={thisMonth}
          onChange={(e) => { setMonth(e.target.value || thisMonth); setExpanded(null) }}
          className="bg-transparent font-extrabold text-slate-800 focus:outline-none"
        />
      </label>
      <Toolbar
        title="Salary Cut / Deduction"
        search={search}
        setSearch={setSearch}
        placeholder="Search Salary Cuts by employee or reason…"
        addLabel="+ Apply Salary Cut"
        onAdd={isSuperAdmin ? () => setAddOpen(true) : null}
        note="Super Admin salary deduction log. Applied cuts automatically update employee net payable salary."
      />
      {groups.length === 0 ? (
        <div className="glass depth-1 rounded-3xl px-6 py-14 text-center text-[13px] font-semibold text-slate-400">
          No salary cuts in {monthLabel(month)}
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((g, i) => {
            const base = salaryOf(g.emp)
            const net = Math.max(0, base - g.total)
            const open = expanded === g.emp
            return (
              <motion.div
                key={g.emp}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: Math.min(i * 0.04, 0.2) }}
                className="glass glass-sheen depth-1 overflow-hidden rounded-3xl"
              >
                <button
                  onClick={() => setExpanded(open ? null : g.emp)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/50 sm:gap-5 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <Avatar name={g.emp} sub={`${g.rows.length} cut${g.rows.length === 1 ? '' : 's'}`} tone="rose" />
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Base</p>
                    <p className="tnum text-[13px] font-bold text-slate-700">{base ? `₹${formatINR(base)}` : '—'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">{monthLabel(month)} Cut</p>
                    <p className="tnum text-[13.5px] font-extrabold text-rose-600">-₹{formatINR(g.total)}</p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-slate-400">Net Payable</p>
                    <p className="tnum text-[13.5px] font-extrabold text-emerald-600">{base ? `₹${formatINR(net)}` : '—'}</p>
                  </div>
                  <ChevronDown size={17} className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden border-t border-slate-200/70 bg-white/40"
                    >
                      <div className="divide-y divide-slate-200/60">
                        {g.rows.map((r) => {
                          const t = r.cutType || 'Custom Amount'
                          const tone = t === 'Half Day' ? 'bg-amber-50 text-amber-700 border-amber-100'
                            : t.startsWith('Full Day') ? 'bg-rose-50 text-rose-700 border-rose-100'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                          return (
                            <div key={r.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                              <span className="tnum w-[92px] shrink-0 text-[12px] font-bold text-slate-500 sm:w-[178px]">
                                {r.date || '—'}{r.toDate ? ` → ${r.toDate}` : ''}
                              </span>
                              {Number(r.days) > 1 && (
                                <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-600">{r.days} days</span>
                              )}
                              <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold ${tone}`}>{t}</span>
                              <span className="tnum shrink-0 rounded-md border border-rose-100 bg-rose-50 px-2 py-0.5 text-[11.5px] font-bold text-rose-600">
                                -₹{formatINR(r.amount || 0)}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-slate-500" title={r.reason}>
                                {r.reason || '—'}
                              </span>
                              {isSuperAdmin && (
                                <ActionBtn icon={Trash2} label="Delete" tone="rose" onClick={() => handleDeleteCut(r)} />
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>
      )}

      {addOpen && (
        <FormModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          title="Apply Employee Salary Cut"
          subtitle="Super Admin deduction control"
          fields={formFields}
          initial={formInitial}
          onSave={handleApplyCut}
          saveLabel="Apply Cut"
        />
      )}
    </motion.div>
  )
}
