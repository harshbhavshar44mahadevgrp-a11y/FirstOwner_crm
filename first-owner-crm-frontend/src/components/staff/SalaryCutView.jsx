import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { Scissors, Coins, CalendarDays, User, StickyNote, Trash2, ShieldAlert, CheckCircle2 } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn } from './ui'
import { formatINR } from '../../lib/format'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useAuth } from '../../context/Auth'

const GRID = 'grid-cols-[1.8fr_1fr_1.2fr_1.2fr_2fr_1.2fr_1fr]'

const SEED_CUTS = [
  {
    id: 'cut_riddhi_1',
    emp: 'riddhi',
    amount: 200,
    reason: 'Late arrival / Advance adjustment',
    date: new Date().toISOString().split('T')[0],
    createdAt: new Date().toISOString()
  }
]

export default function SalaryCutView() {
  const { toast, setExporter, confirm } = useCrmUI()
  const { currentUser, roleId, updateUser } = useAuth()
  const isSuperAdmin = roleId === 'super-admin' || roleId === 'admin'

  const { rows: staffRows, update: updateStaff } = useCrmCollection('staff')
  const { rows: userRows } = useCrmCollection('users')
  const { rows: cutsData, add: addCut, remove: removeCut } = useCrmCollection('salary_cuts', SEED_CUTS)

  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)

  // Clean employee names dropdown
  const empList = useMemo(() => {
    const all = [...(staffRows || []), ...(userRows || [])]
      .filter((u) => u.role !== 'super-admin' && u.role !== 'Super Admin' && u.username !== 'Harsh')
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
    { key: 'amount', label: 'Salary Cut / Deduction (₹)', type: 'number', icon: Coins, placeholder: 'e.g. 200' },
    { key: 'date', label: 'Deduction Date', type: 'date', icon: CalendarDays },
    { key: 'reason', label: 'Deduction Reason / Remarks', type: 'textarea', icon: StickyNote, full: true, placeholder: 'e.g. Late arrival / Advance adjustment' },
  ], [empList])

  const formInitial = useMemo(() => ({
    emp: empList[0] || '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    reason: ''
  }), [empList])

  const filteredCuts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return cutsData
    return cutsData.filter((c) => `${c.emp} ${c.reason}`.toLowerCase().includes(q))
  }, [cutsData, search])

  // Stat Cards
  const cards = useMemo(() => {
    const totalCount = cutsData.length
    const totalAmount = cutsData.reduce((s, c) => s + (Number(c.amount) || 0), 0)
    const affectedEmps = new Set(cutsData.map((c) => c.emp)).size

    return [
      { id: 'total',     label: 'Total Salary Cuts',  value: totalCount,   icon: Scissors,    grad: 'from-rose-500 to-pink-500',   glow: 'rgba(244,63,94,0.32)' },
      { id: 'totalAmt',  label: 'Total Amount Cut',   value: totalAmount,  prefix: '₹', icon: Coins, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.32)' },
      { id: 'affected',  label: 'Employees Affected', value: affectedEmps,  icon: User,        grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
    ]
  }, [cutsData])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-salary-cuts', filteredCuts, [
      { key: 'emp', label: 'Employee' },
      { key: 'amount', label: 'Cut Amount (₹)' },
      { key: 'reason', label: 'Reason' },
      { key: 'date', label: 'Date' }
    ]))
  }, [filteredCuts, setExporter])

  const handleApplyCut = async (v) => {
    const empName = v.emp
    const amount = Number(v.amount) || 0
    const reason = v.reason || ''
    const date = v.date || new Date().toISOString().split('T')[0]

    if (!empName) return toast('Kripya employee select karein', 'error')
    if (amount <= 0) return toast('Cut amount 0 se bada hona chahiye', 'error')

    try {
      // 1. Add entry to salary_cuts collection
      await addCut({
        emp: empName,
        amount,
        reason,
        date,
        createdAt: new Date().toISOString()
      })

      // 2. Sync to employee's staff/user records so salary cut reflects everywhere
      const targetUser = (userRows || []).find((u) => u.name?.toLowerCase() === empName.toLowerCase() || u.username?.toLowerCase() === empName.toLowerCase())
      const targetStaff = (staffRows || []).find((s) => s.name?.toLowerCase() === empName.toLowerCase() || s.username?.toLowerCase() === empName.toLowerCase())

      const baseSalary = targetUser?.salary || targetStaff?.salary || 25000
      const newCut = (targetUser?.salaryCut || targetStaff?.salaryCut || 0) + amount
      const newNet = Math.max(0, baseSalary - newCut)

      if (targetUser && updateUser) {
        await updateUser(targetUser.id, {
          salaryCut: newCut,
          netSalary: newNet,
          cutReason: reason
        })
      }

      if (targetStaff) {
        await updateStaff(targetStaff.id, {
          salaryCut: newCut,
          netSalary: newNet,
          cutReason: reason
        })
      }

      setAddOpen(false)
      toast(`₹${formatINR(amount)} salary cut apply ho gaya: ${empName}`, 'success')
    } catch (e) {
      toast(e.message || 'Salary cut apply nahi ho paya', 'error')
    }
  }

  const handleDeleteCut = async (c) => {
    const ok = await confirm({
      title: 'Remove Salary Cut?',
      message: `Kya aap ${c.emp} ka ₹${formatINR(c.amount)} ka salary cut hatana chahte hain?`,
      confirmLabel: 'Remove Cut'
    })
    if (!ok) return

    try {
      await removeCut(c.id)

      // Re-sync reduced cut amount to employee records
      const targetUser = (userRows || []).find((u) => u.name?.toLowerCase() === c.emp?.toLowerCase() || u.username?.toLowerCase() === c.emp?.toLowerCase())
      const targetStaff = (staffRows || []).find((s) => s.name?.toLowerCase() === c.emp?.toLowerCase() || s.username?.toLowerCase() === c.emp?.toLowerCase())

      const baseSalary = targetUser?.salary || targetStaff?.salary || 25000
      const newCut = Math.max(0, (targetUser?.salaryCut || targetStaff?.salaryCut || 0) - (Number(c.amount) || 0))
      const newNet = Math.max(0, baseSalary - newCut)

      if (targetUser && updateUser) {
        await updateUser(targetUser.id, {
          salaryCut: newCut,
          netSalary: newNet,
          cutReason: newCut > 0 ? targetUser.cutReason : ''
        })
      }

      if (targetStaff) {
        await updateStaff(targetStaff.id, {
          salaryCut: newCut,
          netSalary: newNet,
          cutReason: newCut > 0 ? targetStaff.cutReason : ''
        })
      }

      toast(`${c.emp} ka salary cut remove ho gaya`, 'success')
    } catch (e) {
      toast(e.message || 'Delete fail ho gaya', 'error')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
    >
      <StatCards cards={cards} />

      <Toolbar
        search={search}
        setSearch={setSearch}
        searchPlaceholder="Search salary cut by employee or reason..."
        addLabel="Apply Salary Cut"
        onAdd={isSuperAdmin ? () => setAddOpen(true) : null}
      />

      <StaffTable
        title="Salary Cut & Deduction Log"
        count={filteredCuts.length}
        cols={['Employee', 'Base Salary', 'Cut Amount', 'Net Payable', 'Reason / Remarks', 'Date', 'Actions']}
        gridCols={GRID}
      >
        {filteredCuts.map((r) => {
          const matchingEmp = (userRows || []).find((u) => u.name?.toLowerCase() === r.emp?.toLowerCase() || u.username?.toLowerCase() === r.emp?.toLowerCase()) ||
                              (staffRows || []).find((s) => s.name?.toLowerCase() === r.emp?.toLowerCase() || s.username?.toLowerCase() === r.emp?.toLowerCase())

          const baseSal = Number(matchingEmp?.salary || 25000)
          const cutAmt = Number(r.amount || 0)
          const netSal = Math.max(0, baseSal - cutAmt)

          return (
            <div key={r.id} className={`grid ${GRID} items-center gap-3 px-5 py-3.5 text-[13px] hover:bg-slate-50/70 transition-colors`}>
              <div className="flex items-center gap-2.5 font-medium text-slate-800 min-w-0">
                <Avatar name={r.emp} tone="rose" />
                <span className="truncate">{r.emp}</span>
              </div>
              <div className="font-semibold text-slate-700">₹{formatINR(baseSal)}</div>
              <div>
                <span className="inline-flex items-center gap-1 font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100 text-[12px]">
                  -₹{formatINR(cutAmt)}
                </span>
              </div>
              <div className="font-extrabold text-emerald-600">₹{formatINR(netSal)}</div>
              <div className="text-slate-600 text-[12.5px] truncate" title={r.reason || '—'}>
                {r.reason || '—'}
              </div>
              <div className="text-slate-500 font-medium text-[12px]">
                {r.date || '—'}
              </div>
              <div>
                {isSuperAdmin && (
                  <button
                    onClick={() => handleDeleteCut(r)}
                    title="Remove Salary Cut"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 transition-all"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          )
        })}

        {!filteredCuts.length && (
          <div className="p-8 text-center text-slate-400 text-sm font-medium">
            No salary cut records found. Click "+ Apply Salary Cut" to add a new deduction.
          </div>
        )}
      </StaffTable>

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
