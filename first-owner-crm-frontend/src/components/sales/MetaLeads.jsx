import { useState } from 'react'
import { Phone, Trash2, UserCheck, Megaphone } from 'lucide-react'
import Select from '../ui/Select'

/*
 * Meta Leads (super admin only): Facebook / Instagram lead-form leads wait here
 * until the super admin hands each one to a salesperson. Assigned leads move
 * onto that person's board and leave this list.
 */
const when = (v) => {
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function PoolRow({ r, people, onAssign, onDelete }) {
  const [pick, setPick] = useState('')
  const [busy, setBusy] = useState(false)
  const assign = async () => {
    const u = people.find((p) => String(p.id) === pick)
    if (!u) return
    setBusy(true)
    try { await onAssign(r, u) } finally { setBusy(false) }
  }
  return (
    <li className="grid gap-3 rounded-[20px] bg-white p-4 shadow-sm ring-1 ring-ink/5 md:grid-cols-[1fr_auto] md:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-[15px] font-semibold">{r.clientName || 'Meta lead'}</p>
          {r.campaign && <span className="inline-flex items-center gap-1 rounded-full bg-[#dbe6ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1d4ed8]"><Megaphone size={11} />{r.campaign}</span>}
          <span className="text-[12px] text-ink-400">{when(r.metaAt || r.createdAt)}</span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-3 text-[13px] text-ink-500">
          {r.mobile && <a href={`tel:${r.mobile}`} className="inline-flex items-center gap-1 hover:text-brand-600"><Phone size={12} />{r.mobile}</a>}
          {r.email && <span>{r.email}</span>}
        </p>
        {r.notes && <p className="mt-1.5 whitespace-pre-line text-[12.5px] text-ink-500">{r.notes}</p>}
      </div>
      <div className="flex items-center gap-2">
        <div className="w-[190px]">
          <Select value={pick} onChange={(e) => setPick(e.target.value)} ariaLabel="Assign to salesperson"
            className="rounded-full bg-cream px-4 py-2 text-[13.5px] font-semibold text-ink ring-1 ring-ink/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-300">
            <option value="">Assign to…</option>
            {people.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
          </Select>
        </div>
        <button disabled={!pick || busy} onClick={assign}
          className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13.5px] font-semibold text-cream disabled:opacity-40">
          <UserCheck size={15} /> Assign
        </button>
        <button onClick={() => onDelete(r)} title="Delete (spam / test lead)" className="grid h-9 w-9 place-items-center rounded-full text-ink-400 hover:bg-rose-50 hover:text-rose-600">
          <Trash2 size={15} />
        </button>
      </div>
    </li>
  )
}

export default function MetaLeadsList({ rows, people, onAssign, onDelete }) {
  if (!rows.length) {
    return <p className="rounded-[24px] bg-white p-6 text-[14px] text-ink-400 shadow-sm ring-1 ring-ink/5">No Meta leads waiting. New Facebook / Instagram form leads appear here, or press "Fetch from Meta".</p>
  }
  return (
    <ul className="space-y-3">
      {!people.length && <li className="rounded-[20px] bg-amber-50 p-4 text-[13px] font-semibold text-amber-800">No active salesperson (BDM team) to assign to yet.</li>}
      {rows.map((r) => <PoolRow key={r.id} r={r} people={people} onAssign={onAssign} onDelete={onDelete} />)}
    </ul>
  )
}
