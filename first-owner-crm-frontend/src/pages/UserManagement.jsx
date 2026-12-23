import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  UsersRound, UserPlus, Search, Pencil, Trash2, Power, ShieldCheck,
  User, AtSign, Lock, Phone, Mail, X, Check, AlertTriangle, KeyRound, Eye, EyeOff, Briefcase, Wallet,
} from 'lucide-react'
import { useAuth } from '../context/Auth'
import { useCrmCollection } from '../lib/useCrmCollection'
import { ROLES, ROLE_ORDER } from '../data/roles'
import CountUp from '../components/CountUp'
import Select from '../components/ui/Select'
import UserAvatar from '../components/ui/UserAvatar'
import PhotoPicker from '../components/ui/PhotoPicker'
import { apiCreate, apiList, apiUpdate } from '../lib/crmApi'

const DEPARTMENTS = ['BDE', 'Sales Executive', 'Telecaller', 'Developer', 'MetaAds', 'HR']

const roleBadge = (roleId) => ROLES[roleId]?.badge || 'from-slate-500 to-slate-600'
const roleLabel = (roleId) => ROLES[roleId]?.label || roleId

/* Defined OUTSIDE the modal on purpose: a component created inside a render is
 * a brand-new type every keystroke, so React unmounts and remounts its inputs —
 * which is what makes the cursor jump out of the box while typing. */
function Field({ label, icon: Icon, children }) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
        <Icon size={12} className="text-brand-500" /> {label}
      </label>
      {children}
    </div>
  )
}

/* ---------- Add / Edit user modal ---------- */
function UserFormModal({ open, mode, initial, onSave, onClose, usernameTaken }) {
  const [form, setForm] = useState(initial)
  const [showPass, setShowPass] = useState(false)
  const [err, setErr] = useState('')
  // A field name the browser has never seen means it has no saved password to
  // autofill into it. Generated once per mount so it never changes while typing.
  const pwdFieldName = useMemo(() => `pwd-${Math.random().toString(36).slice(2, 10)}`, [])

  // Reset each time it opens. The password box ALWAYS starts blank — the server
  // never sends passwords back, so there is nothing to pre-fill.
  useEffect(() => {
    if (open) { setForm({ ...initial, password: '' }); setErr(''); setShowPass(false) }
  }, [open]) // eslint-disable-line

  const set = (k) => (v) => { setForm((f) => ({ ...f, [k]: v })); setErr('') }

  const save = () => {
    if (!form.name?.trim()) return setErr('Enter a name')
    if (!form.username?.trim()) return setErr('Enter a username')
    // New user must have a password. While EDITING, a blank box means
    // "keep the existing password" — so it is optional there.
    if (mode !== 'edit' && !form.password?.trim()) return setErr('Enter a password')
    if (form.password?.trim() && form.password.trim().length < 8) return setErr('Password must be at least 8 characters')
    if (usernameTaken(form.username.trim(), form.id)) return setErr('This username is already taken')

    const payload = { ...form, name: form.name.trim(), username: form.username.trim() }
    // Don't send an empty password on edit — that would wipe the real one.
    if (!payload.password?.trim()) delete payload.password
    onSave(payload)
  }

  // Fixed colours: popups flip the slate palette (index.css), which made typed
  // values pale and placeholders look like real values.
  const inputCls = 'w-full bg-transparent text-[13.5px] font-semibold text-[#1a0b12] placeholder:font-medium placeholder:text-[#9a8890] focus:outline-none'

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[95] grid place-items-center p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl"
          >
            <div className="flex items-center justify-between bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-3.5 text-white">
              <div>
                <p className="text-[14px] font-extrabold leading-none">{mode === 'edit' ? 'Edit User' : 'Add New User'}</p>
                <p className="mt-1 text-[11px] font-medium text-white/70">Set role, access and credentials</p>
              </div>
              <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg bg-white/15 hover:bg-white/25"><X size={16} /></button>
            </div>

            <div className="scroll-area flex-1 overflow-y-auto p-5">
              {/* Photo — sabse upar, kyunki list me yahi sabse pehle dikhti hai */}
              <div className="mb-4 rounded-2xl border border-slate-200/70 bg-white/40 p-4">
                <PhotoPicker
                  value={form.photo || ''}
                  name={form.name}
                  role={form.role}
                  uploadedBy={form.username || form.name || ''}
                  onChange={(url) => set('photo')(url)}
                  onError={setErr}
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label="Full Name" icon={User}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5"><input value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="Full name" className={inputCls} /></div>
                </Field>
                <Field label="Username" icon={AtSign}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5"><input value={form.username} onChange={(e) => set('username')(e.target.value)} placeholder="login username" autoComplete="off" className={inputCls} /></div>
                </Field>
                <Field label={mode === 'edit' ? 'New Password (optional)' : 'Password'} icon={Lock}>
                  <div className="field flex items-center gap-2 rounded-xl px-3 py-2.5">
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={form.password || ''}
                      onChange={(e) => set('password')(e.target.value)}
                      placeholder={mode === 'edit' ? 'Leave blank = unchanged' : 'At least 8 characters'}
                      autoComplete="new-password"
                      name={pwdFieldName}
                      className={inputCls}
                    />
                    <button type="button" onClick={() => setShowPass((s) => !s)} className="text-slate-400 hover:text-slate-600">{showPass ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                  </div>
                  {mode === 'edit' && (
                    <p className="mt-1 text-[11px] font-medium text-slate-400">
                      Fill only to change the password — otherwise the current one stays.
                    </p>
                  )}
                </Field>
                <Field label="Role / Access" icon={ShieldCheck}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <Select value={form.role} onChange={(e) => set('role')(e.target.value)} className={inputCls}>
                      {/* Kisi purane account ka role agar ab list me na ho to wo bhi
                          dikhe — warna select khaali dikhta aur save karte waqt role
                          badal jaata. */}
                      {(ROLE_ORDER.includes(form.role) ? ROLE_ORDER : [...ROLE_ORDER, form.role])
                        .map((id) => (<option key={id} value={id}>{ROLES[id]?.label || id}</option>))}
                    </Select>
                  </div>
                </Field>
                <Field label="Mobile" icon={Phone}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5"><input value={form.mobile || ''} onChange={(e) => set('mobile')(e.target.value)} placeholder="mobile" className={inputCls} /></div>
                </Field>
                <Field label="Company Email" icon={Mail}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5"><input value={form.email || ''} onChange={(e) => set('email')(e.target.value)} placeholder="name@company.com" className={inputCls} /></div>
                </Field>
                <Field label="Personal Email" icon={Mail}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5"><input value={form.personalEmail || ''} onChange={(e) => set('personalEmail')(e.target.value)} placeholder="optional" className={inputCls} /></div>
                </Field>
                <Field label="Shift / Daily Alerts Go To" icon={Mail}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <Select value={form.alertEmailTo || 'company'} onChange={(e) => set('alertEmailTo')(e.target.value)} className={inputCls}>
                      <option value="company">Company email</option>
                      <option value="personal">Personal email</option>
                    </Select>
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-slate-400">Inactivity and 6 PM shift emails. If that address is empty, the other one is used.</p>
                </Field>
                <Field label="Status" icon={Power}>
                  <div className="field flex items-center rounded-xl px-3 py-2.5">
                    <Select value={form.status} onChange={(e) => set('status')(e.target.value)} className={inputCls}>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </Select>
                  </div>
                </Field>
                {form.role === 'employee' && (
                  <Field label="Department / Team" icon={Briefcase}>
                    <div className="field flex items-center rounded-xl px-3 py-2.5">
                      <Select value={form.department || ''} onChange={(e) => set('department')(e.target.value)} className={inputCls}>
                        <option value="">— choose —</option>
                        {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                      </Select>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-slate-400">Decides which team head (CTO / BDM) sees them and whether they get the Sales Portal.</p>
                  </Field>
                )}
                {form.role === 'employee' && (
                  <Field label="Base Salary (₹ / month)" icon={Wallet}>
                    <div className="field flex items-center rounded-xl px-3 py-2.5"><input type="number" min="0" value={form.salary ?? ''} onChange={(e) => set('salary')(e.target.value)} placeholder="0" className={inputCls} /></div>
                  </Field>
                )}
              </div>

              {/* role access preview */}
              <div className="mt-4 rounded-2xl border border-slate-200/70 bg-white/40 p-3">
                <p className="text-[10.5px] font-bold uppercase tracking-wide text-brand-600">Visible to {roleLabel(form.role)}</p>
                <p className="mt-1 text-[11.5px] font-medium text-slate-500">{ROLES[form.role]?.desc}</p>
              </div>

              {err && <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-[12px] font-semibold text-rose-600">{err}</p>}
            </div>

            <div className="flex justify-end gap-2.5 border-t border-white/50 bg-white/50 px-5 py-3">
              <button onClick={onClose} className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800">Cancel</button>
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} onClick={save}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg">
                <Check size={15} /> {mode === 'edit' ? 'Save Changes' : 'Create User'}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ---------- Delete confirm ---------- */
function ConfirmDelete({ user, onCancel, onConfirm }) {
  return (
    <AnimatePresence>
      {user && (
        <motion.div className="fixed inset-0 z-[96] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onCancel} />
          <motion.div initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="glass-strong depth-3 relative z-10 w-full max-w-sm rounded-3xl p-6 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-3xl bg-gradient-to-br from-rose-500 to-red-500 text-white shadow-lg"><AlertTriangle size={26} /></div>
            <h3 className="text-[17px] font-extrabold tracking-tight text-slate-800">Delete this user?</h3>
            <p className="mt-1.5 text-[13px] font-medium text-slate-500"><span className="font-bold text-slate-700">{user.name}</span> ({user.username})'s account will be permanently deleted.</p>
            <div className="mt-5 flex justify-center gap-2.5">
              <button onClick={onCancel} className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60">Cancel</button>
              <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={onConfirm}
                className="shine flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-500 to-red-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg">
                <Trash2 size={15} /> Delete
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const emptyUser = { name: '', username: '', password: '', role: 'employee', status: 'Active', mobile: '', email: '', personalEmail: '', alertEmailTo: 'company', photo: '', department: '', salary: '' }

export default function UserManagement() {
  const { users, currentUser, addUser, updateUser, deleteUser } = useAuth()
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState({ open: false, mode: 'add', data: emptyUser })
  const [confirm, setConfirm] = useState(null)
  const [toast, setToast] = useState('')

  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 2200) }

  // Logins left behind by a failed "Add Employee": no employee card, and
  // another login has the same name. Tagged so they are easy to delete.
  const { rows: staffRows } = useCrmCollection('staff')
  const leftover = useMemo(() => {
    const low = (x) => String(x || '').trim().toLowerCase()
    const set = new Set()
    for (const u of users) {
      if (u.role === 'super-admin') continue
      const hasCard = (staffRows || []).some((s) => String(s.id) === String(u.id) || (s.username && low(s.username) === low(u.username)))
      const twin = users.some((o) => o.id !== u.id && low(o.name) === low(u.name))
      if (!hasCard && twin) set.add(String(u.id))
    }
    return set
  }, [users, staffRows])

  const usernameTaken = (uname, selfId) =>
    users.some((u) => u.username.toLowerCase() === uname.toLowerCase() && u.id !== selfId)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return users
    return users.filter((u) => `${u.name} ${u.username} ${u.role} ${u.email || ''}`.toLowerCase().includes(q))
  }, [users, search])

  const stats = useMemo(() => ({
    total: users.length,
    active: users.filter((u) => u.status === 'Active').length,
    admins: users.filter((u) => u.role === 'super-admin' || u.role === 'admin').length,
    staff: users.filter((u) => u.role === 'employee').length,
  }), [users])

  const openAdd = () => setModal({ open: true, mode: 'add', data: emptyUser })
  const openEdit = (u) => setModal({ open: true, mode: 'edit', data: u })
  // User management is server-backed now, so these are async.
  const onSave = async (data) => {
    try {
      const { department, ...userData } = data
      if (modal.mode === 'edit') {
        await updateUser(data.id, userData)
        // Department lives on the staff card.
        if (department !== undefined) {
          try {
            const staff = await apiList('staff')
            const card = staff.find((s) => String(s.id) === String(data.id) || (s.username && String(s.username).toLowerCase() === String(data.username).toLowerCase()))
            if (card && department && card.role !== department) await apiUpdate('staff', card.id, { role: department })
          } catch { /* card is optional */ }
        }
        flash('User updated ✅')
      } else {
        if (data.role === 'employee' && !department) throw new Error('Choose a department for the employee.')
        const created = await addUser(userData)
        if (data.role === 'employee') {
          try {
            await apiCreate('staff', {
              id: (created && created.id) || data.id || `staff_${Date.now()}`,
              name: data.name,
              username: data.username,
              role: department,
              mobile: data.mobile || '—',
              email: data.email || '—',
              salary: Number(data.salary) || 0,
              targetMult: 1.5,
              incentivePct: 5,
              status: data.status || 'Active',
              approval: 'Approved',
              createdAt: new Date().toISOString()
            })
          } catch {}
        }
        flash('New user created ✅')
      }
      setModal((m) => ({ ...m, open: false }))
    } catch (e) { flash(e.message || 'Could not save') }
  }
  const toggleStatus = async (u) => {
    try {
      await updateUser(u.id, { status: u.status === 'Active' ? 'Inactive' : 'Active' })
      flash(u.status === 'Active' ? 'User deactivated' : 'User activated')
    } catch (e) { flash(e.message || 'Could not update') }
  }
  const doDelete = async () => {
    try { await deleteUser(confirm); flash('User deleted ✅') }
    catch (e) { flash(e.message || 'Could not delete') }
    setConfirm(null)
  }

  const COLS = 'grid-cols-[1.5fr_1fr_1fr_0.9fr_1.4fr]'

  const statCards = [
    { label: 'Total Users', value: stats.total, grad: 'from-indigo-500 to-violet-500' },
    { label: 'Active', value: stats.active, grad: 'from-emerald-500 to-teal-500' },
    { label: 'Admins', value: stats.admins, grad: 'from-brand-500 to-accent-500' },
    { label: 'Employees', value: stats.staff, grad: 'from-sky-500 to-blue-500' },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      {/* Heading */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg"><UsersRound size={23} strokeWidth={2.1} /></div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">User <span className="text-gradient">Management</span></h1>
            <p className="text-[12.5px] font-medium text-slate-500">Users, roles, access and passwords — all controlled by Super Admin</p>
          </div>
        </div>
        <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={openAdd}
          className="shine flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
          style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
          <UserPlus size={17} strokeWidth={2.4} /> Add User
        </motion.button>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} whileHover={{ y: -4 }}
            className="glass shine glass-sheen depth-1 relative overflow-hidden rounded-3xl p-4">
            <div className={`accent-bar mb-3 w-9 bg-gradient-to-r ${c.grad}`} />
            <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-slate-400">{c.label}</p>
            <div className="mt-1.5 text-[26px] font-extrabold leading-none tracking-tight text-slate-800"><CountUp value={c.value} /></div>
          </motion.div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="glass-strong glass-sheen depth-1 flex items-center justify-between gap-3 rounded-3xl p-4">
        <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">All Users</h3>
        <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
          <Search size={17} className="text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users…"
            className="w-40 bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-52" />
        </div>
      </div>

      {/* Table */}
      <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
        className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl">
        <div className="scroll-area overflow-x-auto">
          <div className="min-w-[860px]">
            <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
              <span>User</span><span>Username</span><span>Role / Access</span><span className="text-center">Status</span><span className="text-right">Actions</span>
            </div>
            <div className="space-y-1.5 p-2.5">
              <AnimatePresence mode="popLayout">
                {filtered.map((u, i) => {
                  const isSelf = currentUser?.id === u.id
                  return (
                    <motion.div key={u.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.35, delay: Math.min(i * 0.03, 0.3) }} whileHover={{ y: -2 }}
                      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_16px_40px_rgba(46,54,36,0.12)]">
                      <div className={`${COLS} grid items-center gap-3`}>
                        {/* User */}
                        <div className="flex items-center gap-2.5">
                          <UserAvatar user={u} size="md" className="!rounded-full" />
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-bold text-slate-800">{u.name} {isSelf && <span className="text-[10px] font-bold text-brand-500">(You)</span>}</p>
                            <p className="truncate text-[11px] font-medium text-slate-400">{u.email || u.mobile || '—'}</p>
                          </div>
                        </div>
                        {/* Username */}
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <AtSign size={12} className="text-slate-400" />
                          <span className="truncate text-[12.5px] font-semibold">{u.username}</span>
                          {leftover.has(String(u.id)) && <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700" title="Same name as another login and no employee card — likely left by a failed Add Employee">No employee card</span>}
                        </div>
                        {/* Role */}
                        <div>
                          <span className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r ${roleBadge(u.role)} px-2.5 py-1 text-[11px] font-bold text-white shadow-sm`}>
                            <ShieldCheck size={11} /> {roleLabel(u.role)}
                          </span>
                        </div>
                        {/* Status */}
                        <div className="flex justify-center">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
                            u.status === 'Active' ? 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30' : 'bg-slate-400/15 text-slate-500 ring-slate-400/30'}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${u.status === 'Active' ? 'bg-emerald-500 pulse-dot' : 'bg-slate-400'}`} />
                            {u.status}
                          </span>
                        </div>
                        {/* Actions */}
                        <div className="flex items-center justify-end gap-1">
                          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.9 }} onClick={() => openEdit(u)}
                            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-bold text-brand-600 hover:bg-brand-500/12" title="Edit / Change password"><Pencil size={13} /> Edit</motion.button>
                          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.9 }} onClick={() => toggleStatus(u)} disabled={isSelf}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-bold transition-colors ${u.status === 'Active' ? 'text-amber-600 hover:bg-amber-500/12' : 'text-emerald-600 hover:bg-emerald-500/12'} disabled:opacity-30`}
                            title={isSelf ? 'You cannot deactivate yourself' : ''}><Power size={13} /> {u.status === 'Active' ? 'Off' : 'On'}</motion.button>
                          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.9 }} onClick={() => setConfirm(u)} disabled={isSelf}
                            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-bold text-rose-600 hover:bg-rose-500/12 disabled:opacity-30"
                            title={isSelf ? 'You cannot delete your own account' : ''}><Trash2 size={13} /> Del</motion.button>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </AnimatePresence>
              {filtered.length === 0 && (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400"><KeyRound size={30} /></div>
                  <p className="text-[15px] font-bold text-slate-600">No users found</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      <UserFormModal open={modal.open} mode={modal.mode} initial={modal.data} usernameTaken={usernameTaken}
        onSave={onSave} onClose={() => setModal((m) => ({ ...m, open: false }))} />
      <ConfirmDelete user={confirm} onCancel={() => setConfirm(null)} onConfirm={doDelete} />

      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: 24, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="glass-strong depth-3 fixed bottom-6 left-1/2 z-[97] flex -translate-x-1/2 items-center gap-2.5 rounded-2xl px-5 py-3 text-[13px] font-bold text-emerald-600 shadow-xl">
            <Check size={18} /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
