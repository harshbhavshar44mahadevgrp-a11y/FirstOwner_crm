import { useState, useMemo } from 'react'
import { motion } from 'motion/react'
import { Search, Users2 } from 'lucide-react'
import { initials, gradFor, roleLabel, shortWhen, sameId } from './chatUtils'

/* Left pane — CRM users ki searchable list, last message preview ke saath */
export default function ChatContacts({ contacts, activeId, onSelect, meId }) {
  const [q, setQ] = useState('')

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return contacts
    return contacts.filter((c) =>
      `${c.name || ''} ${c.username || ''} ${c.role || ''}`.toLowerCase().includes(term))
  }, [contacts, q])

  return (
    <div className="flex min-h-0 flex-col border-b border-white/50 lg:border-b-0 lg:border-r">
      {/* Search */}
      <div className="flex shrink-0 items-center gap-2 border-b border-white/50 px-4 py-3">
        <Search size={15} className="text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search CRM user…"
          className="w-full bg-transparent text-[12.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      <div className="scroll-area min-h-0 flex-1 overflow-y-auto p-1.5">
        {list.length === 0 ? (
          <div className="grid h-full place-items-center px-4 py-10 text-center">
            <div>
              <Users2 size={26} className="mx-auto mb-2 text-slate-300" />
              <p className="text-[12.5px] font-semibold text-slate-400">Koi active CRM user nahi mila</p>
            </div>
          </div>
        ) : list.map((c, i) => {
          const active = sameId(c.id, activeId)
          const mine = c.last && sameId(c.last.fromUser, meId)
          return (
            <motion.button
              key={c.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.03 }}
              onClick={() => onSelect(c.id)}
              className={`row-glow flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2.5 text-left transition-colors ${
                active ? 'bg-brand-500/12' : 'hover:bg-white/60'
              }`}
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(c.name || c.username)} text-[12px] font-extrabold text-white shadow-sm`}>
                {initials(c.name || c.username)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-bold text-slate-800">{c.name || c.username}</span>
                  <span className="tnum shrink-0 text-[10px] font-semibold text-slate-400">{shortWhen(c.last?.createdAt)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11.5px] font-medium text-slate-500">
                    {c.last ? `${mine ? 'Aap: ' : ''}${c.last.text}` : <span className="capitalize italic text-slate-400">{roleLabel(c)}</span>}
                  </span>
                  {c.unread > 0 && (
                    <span className="tnum grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-accent-400 px-1.5 text-[9.5px] font-extrabold text-white shadow-sm">
                      {c.unread}
                    </span>
                  )}
                </span>
              </span>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
