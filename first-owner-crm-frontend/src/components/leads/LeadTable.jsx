import { motion, AnimatePresence } from 'motion/react'
import {
  Share2, MessageCircle, Eye, Pencil, FileText, Trash2, Phone, CalendarClock, Inbox,
} from 'lucide-react'
import StageSelect from './StageSelect'
import AssignSelect from './AssignSelect'
import { useAuth } from '../../context/Auth'

// minmax(0,…) zaroori hai — warna `fr` track ka min-width auto hota hai aur lamba
// naam column ko chauda kar deta hai, jisse har row ka alignment alag ho jata hai.
const COLS =
  'grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)_170px_minmax(0,1.15fr)_150px_minmax(0,1.7fr)]'

const AVATAR_GRADS = [
  'from-indigo-500 to-violet-500',
  'from-cyan-500 to-sky-500',
  'from-emerald-500 to-teal-500',
  'from-rose-500 to-pink-500',
  'from-amber-500 to-orange-500',
  'from-fuchsia-500 to-purple-500',
]
const gradFor = (name) =>
  AVATAR_GRADS[name.charCodeAt(0) % AVATAR_GRADS.length]

const statusStyle = {
  Hot: 'bg-rose-500/12 text-rose-600',
  Warm: 'bg-amber-500/12 text-amber-600',
  Cold: 'bg-sky-500/12 text-sky-600',
}

function WAButton({ variant, icon: Icon, label, onClick }) {
  const filled = variant === 'filled'
  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.04 }}
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
        filled
          ? 'bg-[#25d366] text-white shadow-md'
          : 'border border-[#25d366]/50 bg-[#25d366]/10 text-[#128c3e] hover:bg-[#25d366]/20'
      }`}
      style={filled ? { boxShadow: '0 6px 14px rgba(37,211,102,0.4)' } : undefined}
    >
      <Icon size={13} strokeWidth={2.4} />
      {label}
    </motion.button>
  )
}

function ActionButton({ icon: Icon, label, tone, onClick }) {
  const tones = {
    view: 'text-brand-600 hover:bg-brand-500/12',
    edit: 'text-slate-600 hover:bg-slate-500/12',
    quote: 'text-violet-600 hover:bg-violet-500/12',
    delete: 'text-rose-600 hover:bg-rose-500/12',
  }
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-bold transition-colors ${tones[tone]}`}
    >
      <Icon size={13} />
      {label}
    </motion.button>
  )
}

function LeadRow({ lead, index, onStage, onView, onQuote, onEdit, onDelete, onShare, onChat, onAssign, assignees, canSeeTime }) {
  const src = String(lead.source || '')
  const leadByLabel = lead.leadBy || (src.startsWith('Meta · ') ? src.slice(7) : '')
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.035, 0.4), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      onClick={(e) => {
        if (e.target.closest('button, select, input, a')) return
        onView?.(lead)
      }}
      className="row-glow group cursor-pointer grid items-center gap-3 rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_18px_45px_rgba(46,54,36,0.14)] "
      role="row"
    >
      <div className={`${COLS} col-span-full grid items-center gap-3`}>
        {/* Customer */}
        <div className="flex items-center gap-2.5" role="cell">
          <div
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(
              lead.name
            )} text-[13px] font-bold text-white shadow-sm`}
          >
            {String(lead.name || '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-bold capitalize text-slate-800">{lead.name}</p>
            <span
              className={`inline-block rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ${statusStyle[lead.status]}`}
            >
              {lead.status}
            </span>
          </div>
        </div>

        {/* Mobile */}
        <div className="flex min-w-0 items-center gap-1.5 text-slate-600" role="cell">
          <Phone size={13} className="shrink-0 text-slate-400" />
          <span className="tnum truncate text-[13px] font-semibold">{lead.mobile}</span>
        </div>

        {/* Service */}
        <div className="min-w-0" role="cell">
          <span className="block truncate rounded-lg bg-gradient-to-r from-brand-500/10 to-accent-500/10 px-2.5 py-1 text-[12px] font-semibold text-slate-700" title={lead.service}>
            {lead.service}
          </span>
        </div>

        {/* Follow-up — meeting time sirf admin / super admin dekh paate hain */}
        <div className="flex min-w-0 items-center gap-1.5 text-slate-600" role="cell">
          <CalendarClock size={13} className="shrink-0 text-brand-500" />
          <div className="min-w-0">
            <span className="tnum block text-[12.5px] font-semibold">{lead.followUp}</span>
            {canSeeTime && lead.followUpTime && (
              <span className="tnum block text-[11px] font-bold text-brand-600">{String(lead.followUpTime).slice(0, 5)}</span>
            )}
          </div>
        </div>

        {/* Stage */}
        <div role="cell">
          <StageSelect value={lead.stage} onChange={(v) => onStage(lead.id, v)} />
        </div>

        {/* Lead By / Assign — Meta lead ka koi employee nahi hota, isliye
            leadBy khaali ho to source ("Meta · <campaign>") se naam le lo. */}
        <div className="min-w-0" role="cell">
          {onAssign ? (
            <AssignSelect value={leadByLabel} assignees={assignees} onChange={(name) => onAssign(lead.id, name)} />
          ) : (
            <div className="flex items-center gap-2">
              <div className="grid h-6 w-6 place-items-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-600">
                {String(leadByLabel || '?').charAt(0).toUpperCase()}
              </div>
              <span className="truncate text-[12.5px] font-semibold capitalize text-slate-600">{leadByLabel}</span>
            </div>
          )}
        </div>

        {/* WA */}
        <div className="flex items-center gap-1.5" role="cell">
          <WAButton variant="filled" icon={Share2} label="Share" onClick={() => onShare?.(lead)} />
          <WAButton variant="outline" icon={MessageCircle} label="Chat" onClick={() => onChat?.(lead)} />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-0.5" role="cell">
          <ActionButton icon={Eye} label="View" tone="view" onClick={() => onView?.(lead)} />
          <ActionButton icon={Pencil} label="Edit" tone="edit" onClick={() => onEdit?.(lead)} />
          <ActionButton icon={FileText} label="Quote" tone="quote" onClick={() => onQuote?.(lead)} />
          <ActionButton icon={Trash2} label="Delete" tone="delete" onClick={() => onDelete?.(lead)} />
        </div>
      </div>
    </motion.div>
  )
}

/* Phone par grid ki jagah card — 1200px wali table mobile me na scroll hoti thi
   na buttons tap ho paate the. */
function LeadCard({ lead, onStage, onView, onQuote, onEdit, onDelete, onShare, onChat, onAssign, assignees, canSeeTime }) {
  const src = String(lead.source || '')
  const leadByLabel = lead.leadBy || (src.startsWith('Meta · ') ? src.slice(7) : '')
  return (
    <div className="rounded-2xl border border-white/60 bg-white/55 p-3.5 shadow-sm">
      <div className="flex items-start gap-2.5">
        <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(lead.name)} text-[13px] font-bold text-white shadow-sm`}>
          {String(lead.name || '?').charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold capitalize text-slate-800">{lead.name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ${statusStyle[lead.status]}`}>
              {lead.status}
            </span>
            <a href={`tel:${lead.mobile}`} className="tnum text-[12.5px] font-semibold text-slate-600">{lead.mobile}</a>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] text-slate-600">
        <span className="rounded-lg bg-gradient-to-r from-brand-500/10 to-accent-500/10 px-2 py-1 font-semibold text-slate-700">{lead.service}</span>
        <span className="flex items-center gap-1 font-semibold">
          <CalendarClock size={12} className="text-brand-500" />
          <span className="tnum">{lead.followUp}{canSeeTime && lead.followUpTime ? ` · ${String(lead.followUpTime).slice(0, 5)}` : ''}</span>
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <StageSelect value={lead.stage} onChange={(v) => onStage(lead.id, v)} />
        {onAssign ? (
          <AssignSelect value={leadByLabel} assignees={assignees} onChange={(name) => onAssign(lead.id, name)} />
        ) : (
          leadByLabel && <span className="truncate text-[12.5px] font-semibold capitalize text-slate-600">{leadByLabel}</span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-900/5 pt-2.5">
        <WAButton variant="filled" icon={Share2} label="Share" onClick={() => onShare?.(lead)} />
        <WAButton variant="outline" icon={MessageCircle} label="Chat" onClick={() => onChat?.(lead)} />
        <ActionButton icon={Eye} label="View" tone="view" onClick={() => onView?.(lead)} />
        <ActionButton icon={Pencil} label="Edit" tone="edit" onClick={() => onEdit?.(lead)} />
        <ActionButton icon={FileText} label="Quote" tone="quote" onClick={() => onQuote?.(lead)} />
        <ActionButton icon={Trash2} label="Delete" tone="delete" onClick={() => onDelete?.(lead)} />
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
        <Inbox size={30} />
      </div>
      <p className="text-[15px] font-bold text-slate-600">No leads match these filters</p>
      <p className="text-[13px] text-slate-400">Try clearing the filters to see all leads.</p>
    </div>
  )
}

export default function LeadTable({ leads, onStage, onView, onQuote, onEdit, onDelete, onShare, onChat, onAssign, assignees }) {
  const { roleId } = useAuth()
  const canSeeTime = roleId === 'super-admin' || roleId === 'admin'

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      {/* Mobile / tablet — cards */}
      <div className="space-y-2.5 p-2.5 lg:hidden">
        {leads.length > 0 ? (
          leads.map((lead) => (
            <LeadCard key={lead.id} lead={lead} onStage={onStage} onView={onView} onQuote={onQuote} onEdit={onEdit} onDelete={onDelete} onShare={onShare} onChat={onChat} onAssign={onAssign} assignees={assignees} canSeeTime={canSeeTime} />
          ))
        ) : (
          <EmptyState />
        )}
      </div>

      {/* Desktop — table */}
      <div className="scroll-area hidden overflow-x-auto lg:block">
        <div className="min-w-[1200px]">
          {/* Header */}
          {/* px-[26px] = rows wrapper ka p-2.5 + row ka px-4 — tabhi header cell
              aur row cell ek line me aate hain */}
          <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-[26px] py-3.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
            <span>Customer Name</span>
            <span>Mobile</span>
            <span>Interested Service</span>
            <span>Follow-up Date</span>
            <span>Change Stage</span>
            <span>Lead By</span>
            <span>WA</span>
            <span className="text-right">Action</span>
          </div>

          {/* Rows */}
          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {leads.length > 0 ? (
                leads.map((lead, i) => (
                  <LeadRow key={lead.id} lead={lead} index={i} onStage={onStage} onView={onView} onQuote={onQuote} onEdit={onEdit} onDelete={onDelete} onShare={onShare} onChat={onChat} onAssign={onAssign} assignees={assignees} canSeeTime={canSeeTime} />
                ))
              ) : (
                <EmptyState />
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
