import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { Scissors, Coins, CalendarDays, User, StickyNote, Trash2 } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import FormModal from '../ui/FormModal'
import { Toolbar, Avatar, ActionBtn } from './ui'
import { formatINR } from '../../lib/format'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useAuth } from '../../context/Auth'

const GRID = 'grid-cols-[1.6fr_1fr_1fr_1.1fr_1.1fr_1.7fr_1.1fr_0.9fr]'

// Half/full day cut mahine ke 30 din par nikalta hai — jo Meta/HR me aam
// tareeka hai. Salary pata na ho to amount haath se hi bharna padega.
const CUT_TYPES = ['Custom Amount', 'Half Day', 'Full Day (Absent)']
const dayCut = (salary, type) => {
  const perDay = (Number(salary) || 0) / 30
  if (type === 'Half Day') return Math.round(perDay / 2)
  if (type === 'Full Day (Absent)') return Math.round(perDay)
  return 0
}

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
  const { roleId, updateUser, currentUser } = useAuth()
  const isSuperAdmin = roleId === 'super-admin' || roleId === 'admin'

  const { rows: staffRows, update: updateStaff } = useCrmCollection('staff')
  const { rows: userRows } = useCrmCollection('users')
  const { rows: cutsData, add: addCut, remove: removeCut } = useCrmCollection('salary_cuts', SEED_CUTS)

  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)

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
    { key: 'amount', label: 'Salary Cut / Deduction (₹)', type: 'number', icon: Coins, placeholder: 'Half/Full Day chuna ho to khaali chhod do' },
    { key: 'date', label: 'Deduction Date', type: 'date', icon: CalendarDays },
    { key: 'reason', label: 'Deduction Reason / Remarks', type: 'textarea', icon: StickyNote, full: true, placeholder: 'e.g. Late arrival / Advance adjustment' },
  ], [empList])

  const formInitial = useMemo(() => ({
    emp: empList[0] || '',
    cutType: CUT_TYPES[0],
    amount: '',
    date: new Date().toISOString().split('T')[0],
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

    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter((c) => `${c.emp || ''} ${c.reason || ''}`.toLowerCase().includes(q))
  }, [cutsData, search, isSuperAdmin, currentUser])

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

    const totalCount = list.length
    const totalAmount = list.reduce((s, c) => s + (Number(c.amount) || 0), 0)
    const affectedEmps = new Set(list.map((c) => c.emp)).size

    return [
      { id: 'total',     label: 'Total Salary Cuts',  value: totalCount,   icon: Scissors,    grad: 'from-rose-500 to-pink-500',   glow: 'rgba(244,63,94,0.32)' },
      { id: 'totalAmt',  label: 'Total Amount Cut',   value: totalAmount,  prefix: '₹', icon: Coins, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.32)' },
      { id: 'affected',  label: 'Employees Affected', value: affectedEmps,  icon: User,        grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
    ]
  }, [cutsData, isSuperAdmin, currentUser])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-salary-cuts', filteredCuts, [
      { key: 'emp', label: 'Employee' },
      { key: 'cutType', label: 'Cut Type' },
      { key: 'amount', label: 'Cut Amount (₹)' },
      { key: 'reason', label: 'Reason' },
      { key: 'date', label: 'Date' }
    ]))
  }, [filteredCuts, setExporter])

  const handleApplyCut = async (v) => {
    const empName = v.emp
    const cutType = v.cutType || CUT_TYPES[0]
    const reason = v.reason || ''
    const date = v.date || new Date().toISOString().split('T')[0]

    if (!empName) return toast('Kripya employee select karein', 'error')

    const targetUser = (userRows || []).find((u) => u?.name?.toLowerCase() === empName.toLowerCase() || u?.username?.toLowerCase() === empName.toLowerCase())
    const targetStaff = (staffRows || []).find((s) => s?.name?.toLowerCase() === empName.toLowerCase() || s?.username?.toLowerCase() === empName.toLowerCase())
    const baseSalary = Number(targetUser?.salary ?? targetStaff?.salary) || 0

    // Half/Full Day chuna hai to amount salary se khud nikal aata hai; haath se
    // bhara ho to wahi chalta hai.
    const auto = dayCut(baseSalary, cutType)
    const amount = auto || Number(v.amount) || 0

    if (cutType !== CUT_TYPES[0] && !auto && !Number(v.amount)) {
      return toast(`${empName} ki salary set nahi hai — amount khud bharein`, 'error')
    }
    if (amount <= 0) return toast('Cut amount 0 se bada hona chahiye', 'error')

    try {
      await addCut({
        emp: empName,
        amount,
        cutType,
        reason,
        date,
        createdAt: new Date().toISOString()
      })

      const empExistingCuts = (cutsData || []).filter((c) => {
        const cEmp = String(c.emp || '').toLowerCase()
        const targetEmp = String(empName).toLowerCase()
        return cEmp === targetEmp || cEmp.includes(targetEmp) || targetEmp.includes(cEmp)
      })
      const existingCutsSum = empExistingCuts.reduce((s, c) => s + (Number(c.amount) || 0), 0)
      const totalCut = existingCutsSum + amount
      const newNet = Math.max(0, baseSalary - totalCut)

      if (targetUser && updateUser) {
        await updateUser(targetUser.id, {
          salaryCut: totalCut,
          netSalary: newNet,
          cutReason: reason
        })
      }

      if (targetStaff) {
        await updateStaff(targetStaff.id, {
          salaryCut: totalCut,
          netSalary: newNet,
          cutReason: reason
        })
      }

      setAddOpen(false)
      toast(`${cutType === CUT_TYPES[0] ? '' : cutType + ' — '}₹${formatINR(amount)} salary cut apply ho gaya: ${empName}`, 'success')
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

      const targetUser = (userRows || []).find((u) => u?.name?.toLowerCase() === c.emp?.toLowerCase() || u?.username?.toLowerCase() === c.emp?.toLowerCase())
      const targetStaff = (staffRows || []).find((s) => s?.name?.toLowerCase() === c.emp?.toLowerCase() || s?.username?.toLowerCase() === c.emp?.toLowerCase())

      const baseSalary = Number(targetUser?.salary ?? targetStaff?.salary) || 0
      const empRemainingCuts = (cutsData || []).filter((cut) => {
        if (String(cut.id) === String(c.id)) return false
        const cutEmp = String(cut.emp || '').toLowerCase()
        const targetEmp = String(c.emp || '').toLowerCase()
        return cutEmp === targetEmp || cutEmp.includes(targetEmp) || targetEmp.includes(cutEmp)
      })
      const totalRemainingCut = empRemainingCuts.reduce((s, cut) => s + (Number(cut.amount) || 0), 0)
      const newNet = Math.max(0, baseSalary - totalRemainingCut)

      if (targetUser && updateUser) {
        await updateUser(targetUser.id, {
          salaryCut: totalRemainingCut,
          netSalary: newNet,
          cutReason: totalRemainingCut > 0 ? targetUser.cutReason : ''
        })
      }

      if (targetStaff) {
        await updateStaff(targetStaff.id, {
          salaryCut: totalRemainingCut,
          netSalary: newNet,
          cutReason: totalRemainingCut > 0 ? targetStaff.cutReason : ''
        })
      }

      toast(`${c.emp} ka salary cut remove ho gaya`, 'success')
    } catch (e) {
      toast(e.message || 'Delete fail ho gaya', 'error')
    }
  }

  const columns = [
    { key: 'emp', label: 'Employee', render: (r) => <Avatar name={r.emp || 'Employee'} sub="Staff" tone="rose" /> },
    {
      key: 'baseSalary',
      label: 'Base Salary',
      render: (r) => {
        const matching = (userRows || []).find((u) => u?.name?.toLowerCase() === r.emp?.toLowerCase() || u?.username?.toLowerCase() === r.emp?.toLowerCase()) ||
                         (staffRows || []).find((s) => s?.name?.toLowerCase() === r.emp?.toLowerCase() || s?.username?.toLowerCase() === r.emp?.toLowerCase())
        return <span className="tnum text-[12.5px] font-bold text-slate-700">₹{formatINR(Number(matching?.salary) || 0)}</span>
      }
    },
    {
      key: 'cutType',
      label: 'Cut Type',
      render: (r) => {
        const t = r.cutType || 'Custom Amount'
        const tone = t === 'Half Day' ? 'bg-amber-50 text-amber-700 border-amber-100'
          : t.startsWith('Full Day') ? 'bg-rose-50 text-rose-700 border-rose-100'
          : 'bg-slate-50 text-slate-600 border-slate-200'
        return <span className={`rounded-md border px-2 py-0.5 text-[11.5px] font-bold ${tone}`}>{t}</span>
      }
    },
    {
      key: 'amount',
      label: 'Cut Amount',
      render: (r) => (
        <span className="inline-flex items-center gap-1 font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100 text-[12px]">
          -₹{formatINR(r.amount || 0)}
        </span>
      )
    },
    {
      key: 'netSalary',
      label: 'Net Payable',
      render: (r) => {
        const matching = (userRows || []).find((u) => u?.name?.toLowerCase() === r.emp?.toLowerCase() || u?.username?.toLowerCase() === r.emp?.toLowerCase()) ||
                         (staffRows || []).find((s) => s?.name?.toLowerCase() === r.emp?.toLowerCase() || s?.username?.toLowerCase() === r.emp?.toLowerCase())
        const base = Number(matching?.salary) || 0
        const empCuts = (cutsData || []).filter((c) => {
          const emp = String(c.emp || '').trim().toLowerCase()
          const target = String(r.emp || '').trim().toLowerCase()
          return emp === target || emp.includes(target) || target.includes(emp)
        })
        const totalEmpCuts = empCuts.reduce((sum, c) => sum + (Number(c.amount) || 0), 0)
        const net = Math.max(0, base - totalEmpCuts)
        return <span className="tnum text-[12.5px] font-extrabold text-emerald-600">₹{formatINR(net)}</span>
      }
    },
    {
      key: 'reason',
      label: 'Reason / Remarks',
      render: (r) => <span className="truncate text-[12px] font-medium text-slate-600" title={r.reason}>{r.reason || '—'}</span>
    },
    {
      key: 'date',
      label: 'Date',
      render: (r) => <span className="tnum text-[12px] font-semibold text-slate-500">{r.date || '—'}</span>
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (r) =>
        isSuperAdmin ? (
          <div className="flex justify-end">
            <ActionBtn icon={Trash2} label="Delete" tone="rose" onClick={() => handleDeleteCut(r)} />
          </div>
        ) : null
    }
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <Toolbar
        title="Salary Cut / Deduction"
        search={search}
        setSearch={setSearch}
        placeholder="Search Salary Cuts by employee or reason…"
        addLabel="+ Apply Salary Cut"
        onAdd={isSuperAdmin ? () => setAddOpen(true) : null}
        note="Super Admin salary deduction log. Applied cuts automatically update employee net payable salary."
      />
      <StaffTable columns={columns} rows={filteredCuts} gridCols={GRID} minWidth={1150} emptyText="No salary cut records found" />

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
