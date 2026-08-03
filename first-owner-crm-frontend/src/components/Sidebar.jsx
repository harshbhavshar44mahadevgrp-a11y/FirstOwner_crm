import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, LogOut } from 'lucide-react'
import { LogoMark } from './Logo'
import { navMain, navGroups } from '../data/mockData'
import { openWhatsApp } from '../lib/exportCSV'
import { useAuth } from '../context/Auth'

function NavItem({ item, active, onClick, index }) {
  const Icon = item.icon
  return (
    <motion.button
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.05 + index * 0.035, duration: 0.4 }}
      onClick={() => onClick(item.id)}
      className="relative w-full group"
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 shadow-lg"
          style={{ boxShadow: '0 8px 24px rgba(32,139,134,0.35)' }}
          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
        />
      )}
      <span
        className={`relative z-10 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold transition-colors ${
          active
            ? 'text-white'
            : 'text-slate-600 group-hover:text-slate-900 group-hover:bg-slate-100/70'
        }`}
      >
        <Icon size={18} className="shrink-0" strokeWidth={2.1} />
        <span className="truncate">{item.label}</span>
      </span>
    </motion.button>
  )
}

function NavGroup({ group, active, onClick }) {
  const [open, setOpen] = useState(true)
  const Icon = group.icon
  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 hover:text-slate-600 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Icon size={13} />
          {group.label}
        </span>
        <ChevronDown
          size={14}
          className={`transition-transform duration-300 ${open ? '' : '-rotate-90'}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="mt-1 space-y-1">
              {group.items.map((item, i) => (
                <NavItem
                  key={item.id}
                  item={item}
                  index={i}
                  active={active === item.id}
                  onClick={onClick}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function Sidebar({ active, setActive, mobileMenuOpen, setMobileMenuOpen }) {
  const { currentUser, role, canAccess, logout } = useAuth()

  // Only show nav items this role is allowed to access
  const mainItems = navMain.filter((item) => canAccess(item.id))
  const groups = navGroups
    .map((g) => ({ ...g, items: g.items.filter((item) => canAccess(item.id)) }))
    .filter((g) => g.items.length > 0)

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex h-full w-[264px] shrink-0 flex-col transition-transform duration-300 lg:static lg:translate-x-0 ${
        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="glass-strong m-3 flex h-[calc(100%-1.5rem)] flex-col rounded-3xl p-3 shadow-xl border border-white/80" style={{ background: 'var(--sidebar-bg, undefined)' }}>
        {/* Brand */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-3 px-3 py-3"
        >
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-lg">
            <LogoMark variant="light" style={{ width: 26 }} />
          </div>
          <div>
            <p className="text-[17px] font-extrabold leading-none tracking-tight text-slate-800">
              First Owner <span className="text-gradient">Tech</span>
            </p>
            <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Media Command Center
            </p>
          </div>
        </motion.div>

        {/* User card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="glass shine mx-1 mt-1 flex items-center gap-3 rounded-2xl p-3 border border-slate-200/50"
        >
          <div className="relative">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-accent-500 text-sm font-bold text-white shadow-md">
              {currentUser?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <span className="pulse-dot absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold text-slate-800">{currentUser?.name || 'User'}</p>
            <p className="truncate text-[11.5px] font-semibold text-brand-600">{role?.label || ''}</p>
          </div>
        </motion.div>

        {/* Nav */}
        <nav className="scroll-area mt-4 flex-1 space-y-1.5 overflow-y-auto pr-1">
          {mainItems.map((item, i) => (
            <NavItem
              key={item.id}
              item={item}
              index={i}
              active={active === item.id}
              onClick={setActive}
            />
          ))}

          {groups.map((group) => (
            <NavGroup key={group.id} group={group} active={active} onClick={setActive} />
          ))}
        </nav>

        {/* Footer */}
        <div className="mt-3 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 p-3.5 text-white shadow-lg">
          <p className="text-[12px] font-bold">Need help?</p>
          <p className="mt-0.5 text-[11px] text-white/80">Reach support anytime</p>
          <button
            onClick={() => openWhatsApp('919999999999', 'Hello First Owner Support 👋 — mujhe CRM me help chahiye.')}
            className="mt-2.5 w-full rounded-lg bg-white/20 py-1.5 text-[11.5px] font-semibold backdrop-blur hover:bg-white/30 transition-colors"
          >
            Contact Support
          </button>
        </div>

        {/* Logout */}
        <button
          onClick={logout}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200/80 bg-rose-50/70 py-2.5 text-[12.5px] font-bold text-rose-600 transition-colors hover:bg-rose-100"
        >
          <LogOut size={15} /> Logout
        </button>
      </div>
    </aside>
  )
}
