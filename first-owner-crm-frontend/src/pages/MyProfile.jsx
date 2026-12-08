import { useState, useMemo } from 'react'
import { LEAVE_TYPES, noticeOk, minLeaveDate } from '../lib/employeeRules'
import { motion, AnimatePresence } from 'motion/react'
import {
  CircleUser, Share2, UserPen, BadgeCheck, ShieldCheck, X, Check,
  CalendarDays, Briefcase, Phone, MessageCircle, Mail, MapPin,
  Building2, LifeBuoy, PhoneCall, Home, PlaneTakeoff, Wallet, Clock,
} from 'lucide-react'
import Tilt3D from '../components/Tilt3D'
import FormModal from '../components/ui/FormModal'
import SecuritySection from '../components/account/SecuritySection'
import PasskeySection from '../components/account/PasskeySection'
import { formatINR } from '../lib/format'
import { useAuth } from '../context/Auth'
import { useRequests } from '../context/Requests'
import { useCrmCollection } from '../lib/useCrmCollection'
import { currentMonth, rowMonth, samePerson, monthLabel } from '../lib/payroll'
import { MonthPicker } from '../components/staff/ui'

const statusTone = {
  Pending:  'bg-amber-500/12 text-amber-600',
  Approved: 'bg-emerald-500/12 text-emerald-600',
  Rejected: 'bg-rose-500/12 text-rose-600',
}
const leaveFields = () => [
  { key: 'type', label: 'Leave Type', type: 'select', options: LEAVE_TYPES },
  { key: 'from', label: 'From', type: 'date', min: minLeaveDate() },
  { key: 'to', label: 'To (ignored for Half Day)', type: 'date', min: minLeaveDate() },
  { key: 'reason', label: 'Reason', type: 'textarea', full: true },
]
const ADV_FIELDS = [
  { key: 'amount', label: 'Amount (₹)', type: 'number' },
  { key: 'date', label: 'Request Date', type: 'date' },
  { key: 'reason', label: 'Reason', type: 'textarea', full: true },
]

/* Fields shown as tiles — order matches the live CRM form */
const TILES = [
  { key: 'joinDate',   label: 'Join Date',        icon: CalendarDays },
  { key: 'role',       label: 'Role / Position',  icon: Briefcase },
  { key: 'mobile',     label: 'Mobile',           icon: Phone },
  { key: 'whatsapp',   label: 'WhatsApp',         icon: MessageCircle },
  { key: 'email',      label: 'Email',            icon: Mail },
  { key: 'city',       label: 'City',             icon: MapPin },
  { key: 'department', label: 'Department',       icon: Building2 },
  { key: 'emgContact', label: 'Emergency Contact',icon: LifeBuoy },
  { key: 'emgNumber',  label: 'Emergency Number', icon: PhoneCall },
]

const initialsOf = (name = '') =>
  name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'U'

function InfoTile({ tile, value, index }) {
  const Icon = tile.icon
  const filled = value && value !== '-'
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, rotateX: -8 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.4, delay: 0.05 + index * 0.04 }}
      whileHover={{ y: -4, z: 22 }}
      style={{ transformStyle: 'preserve-3d' }}
      className={`glass shine glass-sheen depth-1 group rounded-2xl border border-white/60 p-4 transition-colors ${tile.span || ''}`}
    >
      <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-slate-500">
        <Icon size={13} className="text-brand-500" />
        {tile.label}
      </p>
      <p className={`mt-2 truncate text-[14.5px] font-bold ${filled ? 'text-slate-800' : 'text-slate-300'}`} title={filled ? value : ''}>
        {filled ? value : '—'}
      </p>
    </motion.div>
  )
}

function EditField({ label, icon: Icon, value, onChange, type = 'text', full }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
        <Icon size={13} className="text-brand-500" />
        {label}
      </label>
      <div className="field flex items-center rounded-xl px-3 py-2.5">
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-300 focus:outline-none"
          placeholder={`Enter ${label.toLowerCase()}`}
        />
      </div>
    </div>
  )
}

export default function MyProfile() {
  const { role, currentUser: me } = useAuth()
  const { rows: staffList } = useCrmCollection('staff')

  const myStaff = useMemo(() => {
    return (staffList || []).find(
      (s) => (s.id && me?.id && String(s.id) === String(me.id)) ||
             (s.username && me?.username && String(s.username).toLowerCase() === String(me.username).toLowerCase()) ||
             (s.name && me?.name && String(s.name).toLowerCase() === String(me.name).toLowerCase())
    )
  }, [staffList, me])

  // Salary may live on the login row or the staff card — use whichever is set.
  const baseSalary = Math.max(Number(myStaff?.salary) || 0, Number(me?.salary) || 0)
  // Month-wise from the salary cut records (picker starts on the current month),
  // so a new month always starts again from the full base salary.
  const [salaryMonth, setSalaryMonth] = useState(currentMonth)
  const { rows: cutRows } = useCrmCollection('salary_cuts')
  const myCuts = useMemo(() => (cutRows || []).filter((c) => rowMonth(c) === salaryMonth &&
    (samePerson(c, me || {}) || (myStaff && samePerson(c, myStaff)))), [cutRows, salaryMonth, me, myStaff])
  const salaryCut = myCuts.reduce((s, c) => s + (Number(c.amount) || 0), 0)
  const cutReason = [...new Set(myCuts.map((c) => c.reason).filter(Boolean))].join(', ')
  const netSalary = Math.max(0, baseSalary - salaryCut)

  const [profile, setProfile] = useState({
    // Jo user login hua hai uska apna naam — role card ka hardcoded naam nahi.
    name: me?.name || '',
    role: me?.role || role?.label || '',
    profileType: 'Team Profile',
    joinDate: '',
    mobile: '',
    whatsapp: '',
    email: '',
    city: '',
    department: '',
    emgContact: '',
    emgNumber: '',
    address: '',
  })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(profile)
  const [toast, setToast] = useState(null)
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [advOpen, setAdvOpen] = useState(false)

  const { leaves, advances, addLeave, addAdvance } = useRequests()
  const myName = me?.name || ''

  const flash = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2200) }
  const initials = useMemo(() => initialsOf(profile.name), [profile.name])

  const myRequests = useMemo(() => [
    ...leaves.filter((l) => l.emp === myName).map((l) => ({
      id: `L${l.id}`, kind: 'Leave', title: l.type, detail: `${l.from} → ${l.to} · ${l.days}d`, reason: l.reason, status: l.status,
    })),
    ...advances.filter((a) => a.emp === myName).map((a) => ({
      id: `A${a.id}`, kind: 'Advance', title: `₹${formatINR(a.amount)}`, detail: a.date, reason: a.reason, status: a.status,
    })),
  ], [leaves, advances, myName])

  const submitLeave = async (v) => {
    if (!noticeOk(v.from)) return flash(`Leave must be applied a day in advance — the earliest date is ${minLeaveDate()}.`)
    if (v.to && v.from && v.to < v.from) return flash('The end date cannot be before the start date')
    try {
      await addLeave({ emp: myName, ...v, to: v.type === 'Half Day' ? v.from : v.to })
      setLeaveOpen(false); flash('Leave request sent to Super Admin')
    } catch (e) { flash(e.message || 'Could not send the request') }
  }
  const submitAdvance = async (v) => {
    if (!(Number(v.amount) > 0)) return flash('Enter an amount greater than 0')
    try { await addAdvance({ emp: myName, ...v }); setAdvOpen(false); flash('Advance request sent to Super Admin') }
    catch (e) { flash(e.message || 'Could not send the request') }
  }

  const openEdit = () => { setDraft(profile); setEditing(true) }
  const saveEdit = () => { setProfile(draft); setEditing(false); flash('Profile saved successfully') }
  const setField = (key) => (val) => setDraft((d) => ({ ...d, [key]: val }))

  const shareWhatsApp = () => {
    const line = (l, v) => (v ? `${l}: ${v}\n` : '')
    const text =
      `*${profile.name}* — ${profile.role}\n` +
      line('Department', profile.department) +
      line('Mobile', profile.mobile) +
      line('WhatsApp', profile.whatsapp) +
      line('Email', profile.email) +
      line('City', profile.city) +
      line('Address', profile.address) +
      `\nShared from First Owner CRM`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
    flash('Opening WhatsApp share…')
  }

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
          <CircleUser size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            My <span className="text-gradient">Profile</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">Complete your personal profile details</p>
        </div>
      </motion.div>

      {/* Main frame */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.05 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5 sm:p-6"
      >
        {/* Frame header */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">First Owner My Profile Form</h3>
            <p className="mt-1 text-[12.5px] font-medium text-slate-500">
              Employee can edit their own profile. Admin can also share admin profile by WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
              onClick={shareWhatsApp}
              className="glass flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
            >
              <Share2 size={15} /> Share My Profile
            </motion.button>
            <motion.button
              whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }}
              onClick={openEdit}
              className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
            >
              <UserPen size={15} /> Add / Edit Profile
            </motion.button>
          </div>
        </div>

        {/* Inner profile card */}
        <div className="mt-5 rounded-3xl border border-white/60 bg-white/40 p-4 sm:p-5">
          {/* Hero banner */}
          <Tilt3D max={4} lift={8} className="scene rounded-3xl">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-sky-100/80 via-indigo-50/70 to-white p-5 sm:p-6">
              <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-brand-400/20 blur-3xl" />
              <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4 sm:gap-5">
                  <motion.div
                    initial={{ scale: 0.7, rotate: -12, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.1 }}
                    className="grid h-20 w-20 shrink-0 place-items-center rounded-3xl bg-gradient-to-br from-blue-500 to-sky-400 text-2xl font-extrabold text-white shadow-xl ring-4 ring-white/70"
                  >
                    {initials}
                  </motion.div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full border border-brand-400/50 bg-white/60 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-brand-600">
                      {profile.profileType}
                    </span>
                    <h2 className="mt-1.5 truncate text-[26px] font-extrabold leading-tight tracking-tight text-slate-900">
                      {profile.name}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-brand-400/50 bg-brand-500/10 px-3 py-1 text-[12px] font-bold text-brand-700">
                        {profile.role}
                      </span>
                      <span className="rounded-full border border-slate-300/70 bg-white/60 px-3 py-1 text-[12px] font-bold text-slate-400">
                        {profile.department || '-'}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-400/50 bg-emerald-500/10 px-3.5 py-1.5 text-[12px] font-extrabold text-emerald-600">
                  <BadgeCheck size={14} /> Active CRM User
                </span>
              </div>
            </div>
          </Tilt3D>

          {/* Info tiles */}
          <div className="scene mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {TILES.map((tile, i) => (
              <InfoTile key={tile.key} tile={tile} value={profile[tile.key]} index={i} />
            ))}
          </div>

          {/* Salary & Deduction Breakdown Card */}
          {myStaff && (
            <div className="mt-4 rounded-2xl border border-brand-500/20 bg-gradient-to-r from-brand-500/8 via-sky-500/5 to-emerald-500/8 p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500 text-white shadow-md">
                    <Wallet size={18} />
                  </div>
                  <div>
                    <p className="text-[13px] font-extrabold text-slate-800">My Salary &amp; Deductions Breakdown</p>
                    <p className="text-[11.5px] font-medium text-slate-500">{monthLabel(salaryMonth)} · cuts are counted month by month</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[13px]">
                  <MonthPicker value={salaryMonth} onChange={setSalaryMonth} label="Salary month" />
                  <div className="rounded-xl bg-white/70 px-3 py-1.5 border border-slate-200">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">Base Salary</span>
                    <span className="font-black text-slate-800">₹{formatINR(baseSalary)}</span>
                  </div>
                  {salaryCut > 0 ? (
                    <div className="rounded-xl bg-rose-500/10 px-3 py-1.5 border border-rose-500/20">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-rose-500 block">Salary Cut / Deduction</span>
                      <span className="font-black text-rose-600">-₹{formatINR(salaryCut)}</span>
                    </div>
                  ) : null}
                  <div className="rounded-xl bg-emerald-500/10 px-3.5 py-1.5 border border-emerald-500/20">
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-600 block">Net Payable Salary</span>
                    <span className="font-black text-emerald-700 text-[14.5px]">₹{formatINR(netSalary)}</span>
                  </div>
                </div>
              </div>
              {salaryCut > 0 && cutReason && (
                <div className="mt-3.5 flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-[12px] font-semibold text-amber-800 border border-amber-500/20">
                  <span className="font-extrabold uppercase tracking-wide text-[10.5px] bg-amber-500/20 px-2 py-0.5 rounded">Deduction Reason:</span>
                  <span>{cutReason}</span>
                </div>
              )}
            </div>
          )}

          {/* Address (full width) */}
          <div className="scene mt-3">
            <InfoTile
              tile={{ key: 'address', label: 'Address', icon: Home, span: 'w-full' }}
              value={profile.address}
              index={TILES.length}
            />
          </div>
        </div>
      </motion.div>

      {/* Leave & Advance requests (employee → super admin) */}
      <motion.div
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5 sm:p-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Leave &amp; Advance Requests</h3>
            <p className="mt-1 max-w-2xl text-[12.5px] font-medium text-slate-500">
              Apply for leave or advance salary — the request goes straight to <span className="font-bold text-slate-600">Super Admin</span> for approval.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} onClick={() => setLeaveOpen(true)}
              className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
              <PlaneTakeoff size={15} /> Apply for Leave
            </motion.button>
            <motion.button whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }} onClick={() => setAdvOpen(true)}
              className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
              <Wallet size={15} /> Request Advance Salary
            </motion.button>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {myRequests.length ? myRequests.map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/40 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${r.kind === 'Leave' ? 'bg-sky-500/12 text-sky-600' : 'bg-emerald-500/12 text-emerald-600'}`}>
                  {r.kind === 'Leave' ? <PlaneTakeoff size={16} /> : <Wallet size={16} />}
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-slate-800">{r.kind} · {r.title}</p>
                  <p className="truncate text-[11.5px] font-medium text-slate-500" title={r.reason}>{r.detail}{r.reason ? ` · ${r.reason}` : ''}</p>
                </div>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${statusTone[r.status] || statusTone.Pending}`}>{r.status}</span>
            </motion.div>
          )) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-500/10 text-slate-400"><Clock size={22} /></div>
              <p className="text-[13px] font-bold text-slate-600">No requests yet</p>
              <p className="text-[12px] text-slate-400">Apply for Leave or Advance Salary above.</p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Security — password change + login history */}
      <PasskeySection />


      <SecuritySection />

      <FormModal open={leaveOpen} title="Apply for Leave" subtitle={`Applicant: ${myName}`}
        fields={leaveFields()} initial={{ type: 'Full Day', days: 1 }} saveLabel="Send for Approval"
        onSave={submitLeave} onClose={() => setLeaveOpen(false)} />
      <FormModal open={advOpen} title="Request Advance Salary" subtitle={`Applicant: ${myName}`}
        fields={ADV_FIELDS} initial={{ date: '' }} saveLabel="Send for Approval"
        onSave={submitAdvance} onClose={() => setAdvOpen(false)} />

      {/* Edit modal */}
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-center p-4"
          >
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setEditing(false)} />
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              className="glass-strong glass-sheen depth-3 relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto scroll-area rounded-3xl p-6"
            >
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
                    <UserPen size={18} />
                  </div>
                  <h3 className="text-[17px] font-extrabold tracking-tight text-slate-800">Add / Edit Profile</h3>
                </div>
                <button onClick={() => setEditing(false)} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-500/10 hover:text-slate-600 transition-colors">
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <EditField label="Full Name"        icon={CircleUser}    value={draft.name}       onChange={setField('name')} />
                <EditField label="Role / Position"  icon={Briefcase}     value={draft.role}       onChange={setField('role')} />
                <EditField label="Join Date"        icon={CalendarDays}  value={draft.joinDate}   onChange={setField('joinDate')} type="date" />
                <EditField label="Department"       icon={Building2}     value={draft.department} onChange={setField('department')} />
                <EditField label="Mobile"           icon={Phone}         value={draft.mobile}     onChange={setField('mobile')} />
                <EditField label="WhatsApp"         icon={MessageCircle} value={draft.whatsapp}   onChange={setField('whatsapp')} />
                <EditField label="Email"            icon={Mail}          value={draft.email}      onChange={setField('email')} type="email" />
                <EditField label="City"             icon={MapPin}        value={draft.city}       onChange={setField('city')} />
                <EditField label="Emergency Contact" icon={LifeBuoy}     value={draft.emgContact} onChange={setField('emgContact')} />
                <EditField label="Emergency Number" icon={PhoneCall}     value={draft.emgNumber}  onChange={setField('emgNumber')} />
                <EditField label="Address"          icon={Home}          value={draft.address}    onChange={setField('address')} full />
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={() => setEditing(false)}
                  className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }}
                  onClick={saveEdit}
                  className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-6 py-2.5 text-[13px] font-bold text-white shadow-lg"
                  style={{ boxShadow: '0 10px 26px rgba(44,98,65,0.4)' }}
                >
                  <Check size={16} /> Save Profile
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2"
          >
            <div className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-[13.5px] font-bold text-white shadow-2xl">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white/25"><ShieldCheck size={14} strokeWidth={2.6} /></span>
              {toast}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
