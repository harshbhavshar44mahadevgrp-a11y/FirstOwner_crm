import { useState, useMemo, useEffect } from 'react'
import { motion } from 'motion/react'
import { Users, UserCheck, Wallet, Percent, Eye, Pencil, IdCard, KeyRound, ArrowLeftRight, UserMinus, UserX, User, Phone, Mail, StickyNote, Filter, Scissors, Clock } from 'lucide-react'
import StatCards from './StatCards'
import StaffTable from './StaffTable'
import DetailModal from './DetailModal'
import EmployeeDossierModal from './EmployeeDossierModal'
import TransferLeadsModal from './TransferLeadsModal'
import FollowUpAlert from './FollowUpAlert'
import FormModal from '../ui/FormModal'
import Select from '../ui/Select'
import { Toolbar, Avatar, Pill, ActionMenu, MonthPicker, activeTone } from './ui'
import { employees as seedEmployees } from '../../data/staff'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useFollowUpPending } from '../../lib/useFollowUpPending'
import { takeOnce, FOLLOWUP_ALERT } from '../../lib/oncePerLogin'
import { useAuth } from '../../context/Auth'
import { formatINR } from '../../lib/format'
import { WORK_MODES, shiftOfCard, timeLabel } from '../../lib/employeeRules'
import { samePerson, rowMonth, currentMonth, monthLabel } from '../../lib/payroll'
import { exportCSV } from '../../lib/exportCSV'
import { useCrmUI } from '../../context/CrmUI'

const GRID = 'grid-cols-[1.5fr_1fr_1fr_1.8fr_1fr_0.75fr_1fr_0.65fr]'

const SUB_ROLE_OPTIONS = ['Telecaller', 'HR', 'Sales Executive', 'MetaAds', 'BDE', 'Developer']
const STATUS_OPTIONS = ['Active', 'Inactive']

/* Working-hours dropdown: AM / PM labels, every 15 min from 6:00 AM to
 * 11:45 PM. The saved value stays "HH:MM" (24 h) — that's what the server reads. */
const TIME_OPTIONS = (blankLabel) => [
  { value: '', label: blankLabel },
  ...Array.from({ length: (24 - 6) * 4 }, (_, i) => {
    const n = 6 * 60 + i * 15
    const value = `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
    return { value, label: timeLabel(value) }
  }),
]

const getEmpFields = (values = {}, canSetHours = false) => {
  const mainRole = values.mainRole || (values.role === 'Admin' ? 'Admin' : 'Employee')
  return [
    { key: 'name', label: 'Full Name', icon: User },
    { key: 'mainRole', label: 'Role', type: 'select', options: ['Employee', 'Admin'] },
    ...(mainRole === 'Employee' ? [
      { key: 'subRole', label: 'Department / Sub-Role', type: 'select', options: SUB_ROLE_OPTIONS },
      { key: 'workMode', label: 'Work mode (Office days use the kiosk; WFH / Hybrid may start the day from the CRM)', type: 'select', options: WORK_MODES },
    ] : [
      // CTO = tech team ka head, BDM = sales team ka head
      { key: 'adminType', label: 'Admin Type', type: 'select', options: ['CTO', 'BDM'] }
    ]),
    { key: 'mobile', label: 'Mobile', type: 'tel', icon: Phone },
    { key: 'email', label: 'Email', type: 'email', icon: Mail, full: true },
    { key: 'salary', label: 'Base Salary (₹)', type: 'number', icon: Wallet },
    // Working hours — super admin only. Late after start + 10 min; leaving
    // before the end time is an early check-out. Blank = 10:00 – 18:00.
    ...(canSetHours ? [
      { key: 'shiftStart', label: 'Working hours — start (late after +10 min)', type: 'select', options: TIME_OPTIONS('Not set (10:00 AM)'), icon: Clock },
      { key: 'shiftEnd', label: 'Working hours — end', type: 'select', options: TIME_OPTIONS('Not set (6:00 PM)'), icon: Clock },
    ] : []),
    { key: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
    { key: 'username', label: 'Login Username (lower-case, no spaces)', icon: IdCard },
    { key: 'password', label: 'Login Password (at least 8 characters)', type: 'password', icon: KeyRound },
  ]
}

const EXPORT_COLS = [
  { key: 'name', label: 'Name' },
  { key: 'role', label: 'Role' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'email', label: 'Email' },
  { key: 'salary', label: 'Salary' },
  { key: 'status', label: 'Status' },
  { key: 'branch', label: 'Branch' },
]

export default function EmployeeView({ onNavigate }) {
  const { toast, confirm, setExporter } = useCrmUI()
  const { currentUser, users, updateUser, deleteUser, addUser, inMyTeam, roleId } = useAuth()
  // Server-backed: staff records shared across every CRM user.
  const { rows: data, loading: dataLoading, error: dataError, add, update, remove, reload } =
    useCrmCollection('staff', seedEmployees)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  // Salary & Cut column is month-wise: only the chosen month's cuts count, so a
  // new month starts again from the full base salary. Defaults to this month.
  const thisMonth = currentMonth()
  const [month, setMonth] = useState(thisMonth)
  const { rows: cutRows } = useCrmCollection('salary_cuts')
  const cutOf = (r) => {
    const list = (cutRows || []).filter((c) => rowMonth(c) === month && samePerson(c, r))
    return { cut: list.reduce((s, c) => s + (Number(c.amount) || 0), 0), reason: [...new Set(list.map((c) => c.reason).filter(Boolean))].join(', ') }
  }
  const [addOpen, setAddOpen] = useState(false)
  const [editRow, setEditRow] = useState(null)
  const [transferRow, setTransferRow] = useState(null)
  const [detail, setDetail] = useState(null)
  const [dossierEmp, setDossierEmp] = useState(null)

  // Auto-map Admin & Employee accounts into Staff & Developers list (Excluding Super Admin)
  const effectiveData = useMemo(() => {
    const rawList = Array.isArray(data) ? [...data] : []
    // Remove Super Admin rows from staff list
    const list = rawList.filter(
      (s) => s.role !== 'Super Admin' && s.role !== 'super-admin' && s.username !== 'Harsh'
    )
    // Filter users to exclude Super Admin accounts
    const allowedUsers = (users || []).filter(
      (u) => u.role !== 'super-admin' && u.role !== 'Super Admin' && u.username !== 'Harsh'
    )

    // Merge matching properties from users into staff list so edits persist 100%
    list.forEach((s, idx) => {
      const matchUser = allowedUsers.find(
        (u) => (u.id && String(u.id) === String(s.id)) ||
               (u.username && s.username && String(u.username).toLowerCase() === String(s.username).toLowerCase()) ||
               (s.name && u.name && String(s.name).toLowerCase() === String(u.name).toLowerCase())
      )
      if (matchUser) {
        const sal = matchUser.salary !== undefined && matchUser.salary !== null && matchUser.salary !== ''
          ? Number(matchUser.salary)
          : Number(s.salary) || 0
        const cut = matchUser.salaryCut !== undefined && matchUser.salaryCut !== null && matchUser.salaryCut !== ''
          ? Number(matchUser.salaryCut)
          : Number(s.salaryCut ?? 0)
        const net = Math.max(0, sal - cut)
        const reason = matchUser.cutReason !== undefined && matchUser.cutReason !== ''
          ? matchUser.cutReason
          : (s.cutReason || '')

        list[idx] = {
          ...s,
          name: matchUser.name || s.name,
          mobile: matchUser.mobile || s.mobile,
          email: matchUser.email || s.email,
          role: s.role || matchUser.designation || matchUser.role,
          salary: sal,
          salaryCut: cut,
          netSalary: net,
          cutReason: reason,
        }
      }
    })

    allowedUsers.forEach((u) => {
      const exists = list.some(
        (s) => (s.id && String(s.id) === String(u.id)) ||
               (s.username && u.username && String(s.username).toLowerCase() === String(u.username).toLowerCase()) ||
               (s.name && u.name && String(s.name).toLowerCase() === String(u.name).toLowerCase()) ||
               (s.email && u.email && String(s.email).toLowerCase() === String(u.email).toLowerCase())
      )
      if (!exists) {
        list.push({
          id: u.id || `staff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: u.name,
          username: u.username,
          role: u.designation || (u.role === 'admin' ? 'Admin' : 'Employee'),
          mobile: u.mobile || '—',
          email: u.email || '—',
          salary: Number(u.salary) || 0,
          salaryCut: Number(u.salaryCut || 0),
          netSalary: Number(u.netSalary) || 0,
          cutReason: u.cutReason || '',
          targetMult: Number(u.targetMult || 1.5),
          incentivePct: Number(u.incentivePct || 5),
          status: u.status || 'Active',
          approval: 'Approved',
          createdAt: u.createdAt || new Date().toISOString()
        })
      }
    })
    return list
  }, [data, users])

  // Har employee ka baaki follow-up kaam — ek login me sirf EK BAAR alert dikhta
  // hai (flag sessionStorage me hai, isliye page/tab badalne par dobara nahi aata)
  const pending = useFollowUpPending(effectiveData)
  const [alertOpen, setAlertOpen] = useState(false)
  useEffect(() => {
    if (pending.loading || !effectiveData.length) return
    if (pending.totals.dueNow > 0 && takeOnce(FOLLOWUP_ALERT, currentUser?.id)) setAlertOpen(true)
  }, [pending.loading, pending.totals.dueNow, effectiveData.length, currentUser?.id])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    const rFilter = roleFilter.trim().toLowerCase()
    return effectiveData.filter((e) => {
      if (!inMyTeam(e)) return false
      if (q && !(`${e.name} ${e.role} ${e.subRole} ${e.mobile} ${e.email}`.toLowerCase().includes(q))) {
        return false
      }
      if (rFilter) {
        const mainRole = (e.role || '').toLowerCase()
        const subRole = (e.subRole || e.designation || '').toLowerCase()

        if (rFilter === 'admin') {
          return mainRole === 'admin' || subRole === 'admin'
        }

        // Admins only belong to Admin role and should not appear under Sales Executive / Telecaller / HR / etc.
        if (mainRole === 'admin') {
          return false
        }

        return subRole.includes(rFilter) || mainRole.includes(rFilter)
      }
      return true
    })
  }, [effectiveData, search, roleFilter, inMyTeam])

  const cards = useMemo(() => {
    // Team heads (CTO / BDM) see their team's numbers, not the whole company's.
    const pool = effectiveData.filter((e) => inMyTeam(e))
    const active = pool.filter((e) => e.status === 'Active').length
    const totalSalary = pool.reduce((s, e) => s + (Number(e.salary) || 0), 0)
    const totalCut = pool.reduce((s, e) => s + cutOf(e).cut, 0)
    return [
      { id: 'total',  label: 'Total Employees', value: pool.length, icon: Users,     grad: 'from-sky-500 to-blue-500',      glow: 'rgba(141,151,84,0.32)' },
      { id: 'active', label: 'Active',          value: active,               icon: UserCheck, grad: 'from-emerald-500 to-teal-500',  glow: 'rgba(53,148,99,0.32)' },
      { id: 'salary', label: 'Total Salary',    value: totalSalary, prefix: '₹', icon: Wallet, grad: 'from-indigo-500 to-violet-500', glow: 'rgba(61,128,85,0.32)' },
      { id: 'cut',    label: `Cuts · ${monthLabel(month)}`, value: totalCut, prefix: '₹', icon: Scissors, grad: 'from-rose-500 to-pink-500', glow: 'rgba(244,63,94,0.32)' },
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveData, cutRows, month, inMyTeam])

  useEffect(() => {
    setExporter(() => exportCSV('first-owner-employees', rows, EXPORT_COLS))
  }, [rows, setExporter])

  const detailItems = (r) => {
    const base = Number(r.salary || 0)
    const { cut, reason } = cutOf(r)
    const net = Math.max(0, base - cut)
    return [
      { label: 'Role', value: r.role },
      { label: 'Mobile', value: r.mobile || '—' },
      { label: 'Email', value: r.email || '—', full: true },
      { label: 'Base Salary', value: `₹${formatINR(base)}` },
      ...(cut > 0 ? [
        { label: `Salary Cut · ${monthLabel(month)}`, value: `-₹${formatINR(cut)}` },
        { label: 'Net Payable Salary', value: `₹${formatINR(net)}` },
        ...(reason ? [{ label: 'Deduction Reason', value: reason }] : []),
      ] : []),
      { label: 'Working Hours', value: (() => { const s = shiftOfCard(r); return `${timeLabel(s.start)} – ${timeLabel(s.end)} · late after ${timeLabel(s.cutoff)}${s.custom ? '' : ' (default)'}` })() },
      { label: 'Status', value: r.status },
      { label: 'Approval', value: r.approval },
      ...(r.branch ? [{ label: 'Branch', value: r.branch }] : []),
    ]
  }

  const openView = (r) => setDossierEmp(r)
  const openProfile = (r) => setDetail({ title: 'Employee Profile', subtitle: 'Full profile card', name: r.name, items: detailItems(r) })

  const handleAdd = async (v) => {
    try {
      const salary = Number(v.salary) || 0
      const salaryCut = Number(v.salaryCut) || 0
      const netSalary = Math.max(0, salary - salaryCut)
      const finalRole = v.mainRole === 'Admin' ? 'Admin' : (v.subRole || 'Employee')
      const username = (v.username || v.name || '').trim().toLowerCase().replace(/\s+/g, '')
      const password = v.password || Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 54]).join('')
      if (!v.name?.trim()) return toast('Enter the employee name', 'error')
      if (!username) return toast('Enter a login username', 'error')
      if (password.length < 8) return toast('Login password must be at least 8 characters', 'error')
      // Same checks the server makes on the employee card, BEFORE any login is
      // created — a refused card used to leave a half-made login behind.
      if (!!v.shiftStart !== !!v.shiftEnd) return toast('Pick both a start and an end time, or leave both as Not set', 'error')
      if (v.shiftStart && v.shiftEnd <= v.shiftStart) return toast('The end time must be after the start time', 'error')
      if ((users || []).some((u) => String(u.username || '').toLowerCase() === username)) return toast(`The username "${username}" is already taken`, 'error')
      // Plain password kabhi staff row me nahi jaata — sirf auth API ko.
      const { password: _pw, ...staffValues } = v
      const payload = {
        approval: 'Approved',
        ...staffValues,
        username,
        role: finalRole,
        salary,
        salaryCut,
        netSalary,
        cutReason: v.cutReason || '',
        targetMult: Number(v.targetMult) || 1.5,
        incentivePct: Number(v.incentivePct) || 5,
        status: v.status || 'Active',
      }
      // The LOGIN is created first: if the server refuses it (short password,
      // username taken) nothing is created and the error is shown here.
      const created = await addUser({
        name: v.name,
        username,
        password,
        role: v.mainRole === 'Admin' ? 'admin' : 'employee',
        mobile: v.mobile || '',
        email: v.email || '',
        status: v.status || 'Active',
        salary,
      })
      // If the employee card is refused, remove the login just created so the
      // username is free again and no half-made profile is left.
      try {
        await add({ ...payload, id: created?.id || undefined })
      } catch (e) {
        if (created?.id) await deleteUser(created.id).catch(() => {})
        throw e
      }

      setAddOpen(false)
      // Shown once, in a dialog that stays until closed (the password is never shown again).
      await confirm({
        title: `${v.name} added`,
        message: `Login username: ${username}   ·   Password: ${password}   —   Tell them to log in with exactly this username (lower-case, no spaces). Passwords are case-sensitive.`,
        confirmLabel: 'Done', cancelLabel: 'Close', tone: 'emerald',
      })
    } catch (e) { toast(e.message, 'error') }
  }

  const handleEdit = async (v) => {
    try {
      const salary = Number(v.salary) || 0
      const salaryCut = Number(v.salaryCut) || 0
      const netSalary = Math.max(0, salary - salaryCut)
      const finalRole = v.mainRole === 'Admin' ? 'Admin' : (v.subRole || 'Employee')

      // Plain password kabhi staff row me nahi jaata — sirf auth API ko.
      const { password: newPassword, ...staffValues } = v
      const updatedFields = {
        ...staffValues,
        role: finalRole,
        salary,
        salaryCut,
        netSalary,
        cutReason: v.cutReason || '',
        targetMult: Number(v.targetMult ?? editRow.targetMult) || 0,
        incentivePct: Number(v.incentivePct) || 0,
      }
      
      const existingStaffRow = (data || []).find(
        (s) => (s.id && String(s.id) === String(editRow.id)) ||
               (s.username && editRow.username && String(s.username).toLowerCase() === String(editRow.username).toLowerCase()) ||
               (s.name && editRow.name && String(s.name).toLowerCase() === String(editRow.name).toLowerCase())
      )
      if (existingStaffRow) {
        await update(existingStaffRow.id, updatedFields)
      } else {
        await add({ id: editRow.id, ...updatedFields })
      }

      const matchingUser = (users || []).find(
        (u) => String(u.id) === String(editRow.id) ||
               (u.username && editRow.username && String(u.username).toLowerCase() === String(editRow.username).toLowerCase()) ||
               (u.name && editRow.name && String(u.name).toLowerCase() === String(editRow.name).toLowerCase())
      )
      if (!matchingUser && newPassword) {
        // Card exists but no login (e.g. an earlier refused password): create it now.
        if (newPassword.length < 8) return toast('Login password must be at least 8 characters', 'error')
        const uname = String(v.username || editRow.username || v.name || '').trim().toLowerCase().replace(/s+/g, '')
        await addUser({ name: v.name || editRow.name, username: uname, password: newPassword, role: v.mainRole === 'Admin' ? 'admin' : 'employee', mobile: v.mobile || '', email: v.email || '', status: v.status || 'Active', salary })
        if (existingStaffRow && uname !== existingStaffRow.username) await update(existingStaffRow.id, { username: uname })
        setEditRow(null)
        return await confirm({ title: `Login created for ${v.name || editRow.name}`, message: `Login username: ${uname}   ·   Password: ${newPassword}`, confirmLabel: 'Done', cancelLabel: 'Close', tone: 'emerald' })
      }
      if (matchingUser && newPassword && newPassword.length < 8) return toast('Login password must be at least 8 characters', 'error')
      if (matchingUser && updateUser) {
        await updateUser(matchingUser.id, {
          name: v.name || matchingUser.name,
          username: v.username || matchingUser.username,
          ...(newPassword ? { password: newPassword } : {}),
          email: v.email || matchingUser.email,
          mobile: v.mobile || matchingUser.mobile,
          status: v.status || matchingUser.status,
          designation: finalRole,
          // Employee ↔ Admin on the card changes the login's role too.
          ...(v.mainRole === 'Admin' && matchingUser.role === 'employee' ? { role: 'admin' } : {}),
          ...(v.mainRole === 'Employee' && matchingUser.role === 'admin' ? { role: 'employee' } : {}),
          salary,
        })
      }

      setEditRow(null)
      toast('Employee salary & details updated ✅', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  // Asli server leads (wahi jo follow-up alert use karta hai) — pehle yahan demo
  // data tha, isliye transfer ka count hamesha galat aata tha
  const { allLeads: leadRows, updateLead } = pending
  const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()
  const leadsOf = (name) => leadRows.filter((l) => sameName(l.assignedTo || l.leadBy, name))
  const leadsFor = (name) => leadsOf(name).length

  const handleTransferLeads = async (target) => {
    const source = transferRow
    const list = leadsOf(source.name)
    setTransferRow(null)
    if (!list.length) {
      toast(`${source.name} has no leads to transfer`, 'info')
      return
    }
    try {
      // Sales Portal leads belong to a login (bdeId), so the new owner's user id moves too.
      const owner = (users || []).find((u) => sameName(u.name, target.name) || (target.username && sameName(u.username, target.username)))
      if (!owner) return toast(`${target.name} has no CRM login, so leads cannot be moved to them`, 'error')
      await Promise.all(list.map((l) => updateLead(l.id, {
        bdeId: String(owner.id),
        bdeName: owner.name,
        assignedTo: owner.name,
        assignedAt: new Date().toISOString(),
        handledBy: currentUser?.name || 'CRM',
      })))
      toast(`${list.length} lead${list.length === 1 ? '' : 's'} transferred: ${source.name} → ${target.name}`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  // Left the company: hide from every list (and the attendance kiosk), block
  // login, but keep all their records. They show up on the Ex-Employees page.
  const handleMarkEx = async (r) => {
    const low = (v) => String(v || '').trim().toLowerCase()
    const same = (x) => String(x.id) === String(r.id) ||
      (x.username && r.username && low(x.username) === low(r.username)) ||
      (x.name && r.name && low(x.name) === low(r.name))
    const user = (users || []).find(same)
    if (user && currentUser && String(user.id) === String(currentUser.id)) return toast('You cannot mark yourself as an ex-employee', 'error')
    const ok = await confirm({
      title: `Mark ${r.name} as ex-employee?`,
      message: 'They will disappear from all employee lists and the attendance portal, and can no longer log in. Their attendance, salary and work history stay on the Ex-Employees page.',
      confirmLabel: 'Mark as Ex-Employee',
    })
    if (!ok) return
    const exit = { exEmployee: true, exitedOn: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), status: 'Inactive' }
    try {
      await Promise.all(data.filter(same).map((s) => update(s.id, exit)))
      if (user) await updateUser(user.id, exit)
      await reload()
      toast(`${r.name} moved to Ex-Employees`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const handleRemove = async (r) => {
    const ok = await confirm({
      title: `Remove ${r.name}?`,
      message: 'This employee record will be removed from the CRM. Transfer their leads first.',
      confirmLabel: 'Remove Employee',
    })
    if (ok) {
      try {
        const existsInStaff = data.some((s) => String(s.id) === String(r.id))
        if (existsInStaff) {
          await remove(r.id)
        }

        const matchingUser = (users || []).find(
          (u) => String(u.id) === String(r.id) ||
                 (u.username && r.username && String(u.username).toLowerCase() === String(r.username).toLowerCase()) ||
                 (u.name && r.name && String(u.name).toLowerCase() === String(r.name).toLowerCase())
        )
        if (matchingUser && deleteUser) {
          await deleteUser(matchingUser.id)
        }

        toast(`${r.name} removed ✅`, 'success')
      } catch (e) { toast(e.message, 'error') }
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (r) => (
        <button
          onClick={() => setDossierEmp(r)}
          className="cursor-pointer text-left hover:opacity-80 transition-opacity"
          title="Click to view complete performance report"
        >
          <Avatar name={r.name} />
        </button>
      ),
    },
    { key: 'role', label: 'Role', render: (r) => <span className="text-[12.5px] font-semibold text-slate-600">{r.role}</span> },
    { key: 'mobile', label: 'Mobile', render: (r) => <span className="tnum text-[12.5px] font-semibold text-slate-700">{r.mobile || '—'}</span> },
    { key: 'email', label: 'Email', render: (r) => <span className="truncate text-[12px] font-medium text-slate-600" title={r.email}>{r.email || '—'}</span> },
    {
      key: 'salary',
      label: 'Salary & Cut',
      align: 'right',
      render: (r) => {
        const base = Number(r.salary || 0)
        const { cut } = cutOf(r)
        const net = Math.max(0, base - cut)
        return (
          <div className="text-right">
            <span className="tnum text-[12.5px] font-extrabold text-slate-800 block">₹{formatINR(base)}</span>
            {cut > 0 ? (
              <div className="flex flex-col items-end gap-0.5 mt-0.5">
                <span className="tnum text-[10.5px] font-extrabold text-rose-600 bg-rose-500/10 px-1.5 py-0.5 rounded">
                  Cut: -₹{formatINR(cut)}
                </span>
                <span className="tnum text-[11.5px] font-black text-emerald-600">
                  Net: ₹{formatINR(net)}
                </span>
              </div>
            ) : null}
          </div>
        )
      }
    },
    { key: 'status', label: 'Status', render: (r) => <Pill tone={activeTone(r.status)}>{r.status}</Pill> },
    { key: 'approval', label: 'Approval Action', render: (r) => <Pill tone="emerald">{r.approval}</Pill> },
    {
      key: 'action', label: 'Action', align: 'right',
      render: (r) => (
        <div className="flex justify-end">
          <ActionMenu title={`${r.name} — actions`} items={[
            { icon: Eye, label: 'View', tone: 'brand', onClick: () => openView(r) },
            { icon: Pencil, label: 'Edit', onClick: () => setEditRow(r) },
            { icon: IdCard, label: 'Profile', tone: 'sky', onClick: () => openProfile(r) },
            { icon: ArrowLeftRight, label: 'Transfer Leads', tone: 'brand', onClick: () => setTransferRow(r) },
            { icon: UserX, label: 'Mark as Ex-Employee', onClick: () => handleMarkEx(r) },
            { icon: UserMinus, label: 'Remove Employee', danger: true, onClick: () => handleRemove(r) },
          ]} />
        </div>
      ),
    },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="space-y-5">
      <StatCards cards={cards} />
      <Toolbar
        title="Employee List"
        search={search}
        setSearch={setSearch}
        placeholder="Search Employee List…"
        addLabel="+ Add Employee"
        onAdd={() => setAddOpen(true)}
        note="Employee Master is now auto-mapped with approved CRM login users. If an employee login exists but master row was missing, CRM creates/syncs it automatically without deleting old records."
      >
        <MonthPicker value={month} onChange={setMonth} label="Salary month" />
        <div className="glass flex items-center gap-2 rounded-2xl px-3 py-2.5">
          <Filter size={16} className="text-brand-500 shrink-0" />
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-52 bg-transparent text-[13px] font-bold text-slate-700 focus:outline-none"
          >
            <option value="">All Roles / Departments</option>
            <option value="Telecaller">Telecaller</option>
            <option value="HR">HR</option>
            <option value="Sales Executive">Sales Executive</option>
            <option value="MetaAds">MetaAds</option>
            <option value="BDE">BDE</option>
            <option value="Developer">Developer</option>
            <option value="Admin">Admin</option>
          </Select>
        </div>
      </Toolbar>
      {dataLoading && (
        <div className="rounded-2xl bg-brand-500/8 px-4 py-3 text-[13px] font-medium text-brand-700">
          Loading staff from server…
        </div>
      )}
      {dataError && (
        <div className="rounded-2xl bg-rose-500/8 px-4 py-3 text-[13px] font-medium text-rose-600">{dataError}</div>
      )}
      <StaffTable columns={columns} rows={rows} gridCols={GRID} minWidth={1080} emptyText="No employees found" onRowClick={(r) => setDossierEmp(r)} />

      <FormModal
        open={addOpen}
        title="Add New Employee"
        subtitle="Create a fresh employee record"
        fields={(v) => getEmpFields(v, roleId === 'super-admin')}
        initial={{ mainRole: 'Employee', subRole: 'Sales Executive', status: 'Active', targetMult: 10, incentivePct: 5 }}
        saveLabel="Add Employee"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />

      <FormModal
        open={!!editRow}
        title={`Edit Employee — ${editRow?.name || ''}`}
        subtitle="Update employee details"
        fields={(v) => getEmpFields(v, roleId === 'super-admin')}
        initial={editRow ? { ...editRow, mainRole: editRow.role === 'Admin' ? 'Admin' : 'Employee', subRole: SUB_ROLE_OPTIONS.includes(editRow.role) ? editRow.role : 'Sales Executive' } : {}}
        saveLabel="Save Changes"
        onSave={handleEdit}
        onClose={() => setEditRow(null)}
      />

      <TransferLeadsModal
        open={!!transferRow}
        source={transferRow}
        employees={data}
        leadCount={transferRow ? leadsFor(transferRow.name) : 0}
        onConfirm={handleTransferLeads}
        onClose={() => setTransferRow(null)}
      />

      <DetailModal open={!!detail} {...(detail || {})} onClose={() => setDetail(null)} />

      <EmployeeDossierModal
        open={!!dossierEmp}
        employee={dossierEmp}
        onClose={() => setDossierEmp(null)}
      />

      <FollowUpAlert
        open={alertOpen}
        data={pending}
        kind="Employee"
        onClose={() => setAlertOpen(false)}
        onOpenLeads={() => { setAlertOpen(false); onNavigate?.('bde-desk') }}
      />
    </motion.div>
  )
}
