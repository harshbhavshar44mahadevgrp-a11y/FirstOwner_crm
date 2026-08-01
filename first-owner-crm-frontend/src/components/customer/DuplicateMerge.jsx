import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { GitMerge, RefreshCw, Phone, ShieldCheck, CheckCircle2, Users2 } from 'lucide-react'
import { useCrmUI } from '../../context/CrmUI'

const COLS = 'grid-cols-[0.5fr_1.6fr_1fr_1fr_1.4fr_1.1fr_1.2fr]'

const statusStyle = {
  'Repeat Customer': 'bg-violet-500/12 text-violet-600 ring-violet-500/30',
  Active:            'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30',
  New:               'bg-amber-500/12 text-amber-600 ring-amber-500/30',
  Inactive:          'bg-slate-400/15 text-slate-500 ring-slate-400/30',
  Merged:            'bg-slate-400/15 text-slate-500 ring-slate-400/30',
}
const dash = (v) => (v ? v : <span className="text-slate-300">-</span>)

/* Normalise a mobile to its last 10 digits for matching */
const norm = (m) => String(m || '').replace(/\D/g, '').slice(-10)
const collOf = (paid, pending) => (pending === 0 ? 'Cleared' : paid === 0 ? 'Pending' : 'Partial')

function findGroups(rows) {
  const map = {}
  for (const c of rows) {
    if (c.status === 'Merged') continue
    const k = norm(c.mobile)
    if (!k) continue
    if (!map[k]) map[k] = []
    map[k].push(c)
  }
  return Object.entries(map)
    .filter(([, arr]) => arr.length > 1)
    .map(([key, arr]) => ({
      key,
      records: arr.slice().sort((a, b) => String(a.created).localeCompare(String(b.created))),
    }))
}

// `onMerge(keptId, keptPatch, mergedIds)` persists the merge (server-backed).
export default function DuplicateMerge({ rows, onMerge }) {
  const { toast, confirm } = useCrmUI()
  const [keep, setKeep] = useState({}) // groupKey -> id to keep

  const groups = useMemo(() => findGroups(rows), [rows])
  const keptId = (g) => keep[g.key] ?? g.records[0].id

  const mergeGroup = async (g) => {
    const id = keptId(g)
    const kept = g.records.find((r) => r.id === id)
    const others = g.records.filter((r) => r.id !== id)
    if (!kept || others.length === 0) return

    const ok = await confirm({
      title: `Merge ${others.length} record${others.length === 1 ? '' : 's'} into "${kept.name}"?`,
      message: 'Duplicate records ko "Merged" mark kiya jayega (delete nahi honge). Kept record me combined business, paid, orders aur persons aa jayenge.',
      confirmLabel: 'Merge Selected',
    })
    if (!ok) return

    const num = (v) => Number(v) || 0
    const business = num(kept.business) + others.reduce((s, o) => s + num(o.business), 0)
    const paid = num(kept.paid) + others.reduce((s, o) => s + num(o.paid), 0)
    const orders = num(kept.orders) + others.reduce((s, o) => s + num(o.orders), 0)
    const persons = num(kept.persons) + others.reduce((s, o) => s + num(o.persons), 0)
    const pending = business - paid
    const email = kept.email || others.find((o) => o.email)?.email || ''
    const keptPatch = {
      business, paid, orders, persons, pending,
      collection: collOf(paid, pending),
      email, status: 'Repeat Customer',
    }
    try {
      await onMerge?.(id, keptPatch, others.map((o) => o.id))
      toast(`${others.length} duplicate${others.length === 1 ? '' : 's'} merged into ${kept.name}`, 'success')
    } catch (e) {
      toast(e.message || 'Merge nahi ho paya', 'error')
    }
  }

  const refresh = () => toast(groups.length ? `${groups.length} duplicate group${groups.length === 1 ? '' : 's'} found` : 'No duplicates found — clean!', groups.length ? 'info' : 'success')

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="glass-strong glass-sheen depth-2 rounded-3xl p-5"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-white/50 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-[16px] font-extrabold tracking-tight text-slate-800">
            <GitMerge size={18} className="text-brand-500" /> Customer Duplicate Merge
          </h3>
          <p className="mt-1 max-w-2xl text-[12.5px] font-medium text-slate-500">
            Find duplicate customers by mobile / name and merge safely. Duplicate records are marked as
            <span className="font-bold text-slate-600"> Merged</span>, not deleted.
          </p>
        </div>
        <motion.button
          whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
          onClick={refresh}
          className="glass shine flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
        >
          <RefreshCw size={15} /> Refresh Duplicates
        </motion.button>
      </div>

      {/* Groups */}
      <div className="mt-4 space-y-4">
        <AnimatePresence mode="popLayout">
          {groups.length > 0 ? (
            groups.map((g) => {
              const id = keptId(g)
              return (
                <motion.div
                  key={g.key}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
                  className="rounded-2xl border border-white/60 bg-white/40 p-4"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <p className="flex items-center gap-2 text-[13px] font-bold text-slate-700">
                      <Phone size={14} className="text-brand-500" /> Same mobile / WhatsApp: {g.key}
                    </p>
                    <span className="rounded-full bg-brand-500/12 px-2.5 py-0.5 text-[11px] font-bold text-brand-700">
                      {g.records.length} records
                    </span>
                  </div>

                  <div className="scroll-area overflow-x-auto">
                    <div className="min-w-[820px]">
                      <div className={`${COLS} grid items-center gap-3 border-b border-white/50 px-3 py-2 text-[10.5px] font-bold uppercase tracking-wide text-slate-400`}>
                        <span>Keep</span><span>Name</span><span>Mobile</span><span>WhatsApp</span><span>Email</span><span>Status</span><span>Created</span>
                      </div>
                      {g.records.map((r) => {
                        const selected = r.id === id
                        return (
                          <label
                            key={r.id}
                            className={`${COLS} grid cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${selected ? 'bg-brand-500/8' : 'hover:bg-white/50'}`}
                          >
                            <span>
                              <input
                                type="radio"
                                name={`keep-${g.key}`}
                                checked={selected}
                                onChange={() => setKeep((k) => ({ ...k, [g.key]: r.id }))}
                                className="h-4 w-4 accent-brand-600"
                              />
                            </span>
                            <span className="truncate text-[13px] font-bold text-slate-800" title={r.name}>{r.name}</span>
                            <span className="tnum text-[12.5px] font-semibold text-slate-600">{r.mobile}</span>
                            <span className="tnum text-[12.5px] font-semibold text-slate-600">{r.whatsapp || r.mobile}</span>
                            <span className="truncate text-[12px] font-medium text-slate-500" title={r.email}>{dash(r.email)}</span>
                            <span><span className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 ${statusStyle[r.status] || statusStyle.Inactive}`}>{r.status}</span></span>
                            <span className="tnum text-[12px] font-semibold text-slate-500">{r.created}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-400">
                      <ShieldCheck size={13} className="text-emerald-500" />
                      Keep <span className="font-bold text-slate-600">{g.records.find((r) => r.id === id)?.name}</span> — baaki merge honge
                    </p>
                    <motion.button
                      whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
                      onClick={() => mergeGroup(g)}
                      className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
                      style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
                    >
                      <GitMerge size={15} /> Merge Selected Customers
                    </motion.button>
                  </div>
                </motion.div>
              )
            })
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center gap-3 py-14 text-center"
            >
              <div className="grid h-16 w-16 place-items-center rounded-3xl bg-emerald-500/12 text-emerald-600">
                <CheckCircle2 size={30} />
              </div>
              <p className="text-[15px] font-bold text-slate-600">No duplicate customers found</p>
              <p className="text-[13px] text-slate-400">Sab records unique hain — customer master clean hai. 🎉</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}
