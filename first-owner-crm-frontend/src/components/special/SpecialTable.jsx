import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Building2, MapPin, CalendarDays, FileCheck2, Clock3, ExternalLink,
  UserRound, Eye, Pencil, Link2, Check, BarChart3, Inbox,
} from 'lucide-react'

const COLS =
  'grid-cols-[0.9fr_1.5fr_1.4fr_0.9fr_0.7fr_1.3fr_0.75fr_0.9fr_1fr_1.2fr_1.6fr]'

const formTypeStyle = {
  School:    'bg-sky-500/12 text-sky-600 ring-sky-500/30',
  Corporate: 'bg-indigo-500/12 text-indigo-600 ring-indigo-500/30',
  Society:   'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  Group:     'bg-violet-500/12 text-violet-600 ring-violet-500/30',
  General:   'bg-amber-500/12 text-amber-600 ring-amber-500/30',
}

function CopyLinkButton({ link }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      /* clipboard may be blocked; still show feedback */
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.04 }}
      whileTap={{ scale: 0.92 }}
      onClick={copy}
      className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
        copied
          ? 'bg-emerald-500 text-white'
          : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20'
      }`}
    >
      {copied ? <Check size={13} /> : <Link2 size={13} />}
      {copied ? 'Copied!' : 'Copy Link'}
    </motion.button>
  )
}

function Row({ r, index, onView, onEdit, onReport }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 18, rotateX: -6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.35), ease: [0.16, 1, 0.3, 1] }}
      whileHover={{ y: -3 }}
      className="row-glow group rounded-2xl border border-transparent bg-white/40 px-4 py-3 transition-[box-shadow,background,border] duration-300 hover:border-white/70 hover:bg-white/70 hover:shadow-[0_18px_45px_rgba(46,54,36,0.14)]"
    >
      <div className={`${COLS} grid items-center gap-3`}>
        {/* Form Type */}
        <div>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${formTypeStyle[r.formType]}`}>
            {r.formType}
          </span>
        </div>

        {/* Organization */}
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-500/15 to-accent-500/15 text-brand-600">
            <Building2 size={15} />
          </div>
          <span className="truncate text-[13px] font-bold text-slate-800" title={r.org}>{r.org}</span>
        </div>

        {/* Service Name */}
        <div className="flex items-center gap-1.5">
          <MapPin size={13} className="shrink-0 text-accent-500" />
          <span className="truncate text-[12.5px] font-semibold text-slate-700">{r.service}</span>
        </div>

        {/* Service Date */}
        <div className="flex items-center gap-1.5 text-slate-600">
          <CalendarDays size={13} className="text-slate-400" />
          <span className="tnum text-[12.5px] font-semibold">{r.startDate}</span>
        </div>

        {/* Filled Forms */}
        <div className="flex justify-center">
          {r.filled != null ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/12 px-2.5 py-1 text-[12px] font-extrabold text-brand-700">
              <FileCheck2 size={12} />
              {r.filled}
            </span>
          ) : (
            <span className="text-[12px] font-bold text-slate-300">—</span>
          )}
        </div>

        {/* Last Submission */}
        <div className="flex items-center gap-1.5 text-slate-500">
          <Clock3 size={12} className="shrink-0 text-slate-400" />
          <span className="tnum truncate text-[11.5px] font-semibold">{r.lastSubmission || '—'}</span>
        </div>

        {/* Status */}
        <div className="flex justify-center">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${
              r.status === 'Active'
                ? 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30'
                : 'bg-slate-400/15 text-slate-500 ring-slate-400/30'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${r.status === 'Active' ? 'bg-emerald-500 pulse-dot' : 'bg-slate-400'}`} />
            {r.status}
          </span>
        </div>

        {/* Registration Link */}
        <div>
          <a
            href={r.link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-bold text-brand-600 hover:text-brand-700 hover:underline"
          >
            Open Link <ExternalLink size={12} />
          </a>
        </div>

        {/* Created By */}
        <div className="flex items-center gap-1.5 text-slate-600">
          <UserRound size={13} className="text-slate-400" />
          <span className="truncate text-[12px] font-semibold capitalize">{r.createdBy}</span>
        </div>

        {/* Created At */}
        <div className="text-slate-500">
          <span className="tnum truncate text-[11.5px] font-semibold">{r.createdAt}</span>
        </div>

        {/* Actions — icon-only taaki table fit rahe */}
        <div className="flex items-center justify-end gap-1.5">
          <motion.button whileHover={{ y: -2, scale: 1.08 }} whileTap={{ scale: 0.92 }}
            onClick={() => onView?.(r)} title="View"
            className="grid h-8 w-8 place-items-center rounded-lg border border-brand-500/40 bg-brand-500/10 text-brand-600 hover:bg-brand-500/20 transition-colors">
            <Eye size={15} />
          </motion.button>
          <motion.button whileHover={{ y: -2, scale: 1.08 }} whileTap={{ scale: 0.92 }}
            onClick={() => onEdit?.(r)} title="Edit"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 hover:bg-slate-500/12 transition-colors">
            <Pencil size={15} />
          </motion.button>
          <CopyLinkButton link={r.link} />
          <motion.button whileHover={{ y: -2, scale: 1.08 }} whileTap={{ scale: 0.92 }}
            onClick={() => onReport?.(r)} title="Report"
            className="grid h-8 w-8 place-items-center rounded-lg text-violet-600 hover:bg-violet-500/12 transition-colors">
            <BarChart3 size={15} />
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}

export default function SpecialTable({ items, onView, onEdit, onReport }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="scroll-area overflow-x-auto">
        <div className="min-w-[1320px]">
          <div className={`${COLS} sticky top-0 z-10 grid items-center gap-3 border-b border-white/50 bg-white/50 px-4 py-3.5 text-[10.5px] font-bold uppercase tracking-wide text-slate-500 backdrop-blur`}>
            <span>Form Type</span>
            <span>Organization / Company</span>
            <span>Service / Project Name</span>
            <span>Start Date</span>
            <span className="text-center">Filled</span>
            <span>Last Submission</span>
            <span className="text-center">Status</span>
            <span>Reg. Link</span>
            <span>Created By</span>
            <span>Created At</span>
            <span className="text-right">Action</span>
          </div>

          <div className="scene space-y-1.5 p-2.5">
            <AnimatePresence mode="popLayout">
              {items.length > 0 ? (
                items.map((r, i) => <Row key={r.id} r={r} index={i} onView={onView} onEdit={onEdit} onReport={onReport} />)
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center gap-3 py-16 text-center"
                >
                  <div className="grid h-16 w-16 place-items-center rounded-3xl bg-slate-500/10 text-slate-400">
                    <Inbox size={30} />
                  </div>
                  <p className="text-[15px] font-bold text-slate-600">No special forms found</p>
                  <p className="text-[13px] text-slate-400">Try clearing the filters or create a new form.</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
