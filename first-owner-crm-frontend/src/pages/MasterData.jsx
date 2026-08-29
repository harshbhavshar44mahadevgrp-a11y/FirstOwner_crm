import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Database, Radio, MonitorSmartphone, CreditCard, Tag, Briefcase, Ban, Code2, IdCard,
  Plus, X, Search, Pencil, Check, ListChecks, Layers,
} from 'lucide-react'
import { PageHead, StatStrip } from '../components/account/ui'
import { MASTER_LISTS } from '../data/masterData'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useCrmUI } from '../context/CrmUI'

const ICONS = { Radio, MonitorSmartphone, CreditCard, Tag, Briefcase, Ban, Code2, IdCard }

function MasterCard({ list, index, query, onAdd, onRemove, onRename }) {
  const Icon = ICONS[list.icon] || Tag
  const [draft, setDraft] = useState('')
  const [editIdx, setEditIdx] = useState(-1)
  const [editVal, setEditVal] = useState('')

  const items = query ? list.items.filter((it) => it.toLowerCase().includes(query.toLowerCase())) : list.items

  const add = () => {
    const v = draft.trim()
    if (!v) return
    if (list.items.some((x) => x.toLowerCase() === v.toLowerCase())) return
    onAdd(list.id, v)
    setDraft('')
  }

  const saveEdit = (oldVal) => {
    const v = editVal.trim()
    if (v && v !== oldVal) onRename(list.id, oldVal, v)
    setEditIdx(-1)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, rotateX: -8 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.5, delay: index * 0.05 }} whileHover={{ y: -4 }}
      className="glass-strong glass-sheen depth-1 group flex flex-col overflow-hidden rounded-3xl p-5"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className={`grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br ${list.grad} text-white shadow-md`}><Icon size={18} strokeWidth={2.1} /></div>
          <div>
            <h3 className="text-[14.5px] font-extrabold tracking-tight text-slate-800">{list.title}</h3>
            <p className="text-[11px] font-medium text-slate-400">{list.note}</p>
          </div>
        </div>
        <span className="rounded-full bg-brand-500/12 px-2.5 py-1 text-[11px] font-extrabold text-brand-700">{list.items.length}</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <AnimatePresence mode="popLayout">
          {items.map((it) => (
            <motion.span
              key={it} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
              className="group/chip inline-flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/60 py-1.5 pl-3 pr-1.5 text-[12.5px] font-bold text-slate-700 shadow-sm"
            >
              {editIdx === list.items.indexOf(it) ? (
                <input autoFocus value={editVal} onChange={(e) => setEditVal(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(it); if (e.key === 'Escape') setEditIdx(-1) }}
                  onBlur={() => saveEdit(it)}
                  className="w-24 bg-transparent text-[12.5px] font-bold text-slate-700 focus:outline-none" />
              ) : (
                <button onDoubleClick={() => { setEditIdx(list.items.indexOf(it)); setEditVal(it) }} title="Double-click to edit" className="cursor-text">{it}</button>
              )}
              <button onClick={() => onRemove(list.id, it)} className="grid h-5 w-5 place-items-center rounded-md text-slate-400 hover:bg-rose-500/15 hover:text-rose-500 transition-colors">
                <X size={12} strokeWidth={2.6} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        {items.length === 0 && <span className="py-2 text-[12px] font-semibold text-slate-400">Koi item nahi{query ? ' (search match nahi)' : ''}.</span>}
      </div>

      <div className="mt-auto pt-4">
        <div className="field flex items-center gap-2 rounded-xl px-3 py-2">
          <Plus size={15} className="text-slate-400" />
          <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder={`Naya ${list.title.toLowerCase()} add karo…`}
            className="w-full bg-transparent text-[12.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
          <button onClick={add} disabled={!draft.trim()}
            className="shrink-0 rounded-lg bg-gradient-to-r from-brand-600 to-accent-500 px-2.5 py-1 text-[11.5px] font-bold text-white shadow-sm disabled:opacity-40">
            Add
          </button>
        </div>
      </div>
    </motion.div>
  )
}

export default function MasterData() {
  const { toast } = useCrmUI()
  // Server-backed: har master list ek row hai, uska `items` array hi edit hota hai.
  const { rows: lists, update, reload } = useCrmCollection('master_data', MASTER_LISTS, undefined, { seedIfEmpty: true })
  const [search, setSearch] = useState('')

  // Ek list ka items array server par likhne ka common helper
  const saveItems = async (id, next, msg) => {
    try {
      await update(id, { items: next })
      toast(msg, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const add = (id, val) => {
    const l = lists.find((x) => x.id === id)
    if (!l) return
    saveItems(id, [...l.items, val], `"${val}" add ho gaya`)
  }
  const remove = (id, val) => {
    const l = lists.find((x) => x.id === id)
    if (!l) return
    saveItems(id, l.items.filter((x) => x !== val), `"${val}" hata diya`)
  }
  const rename = (id, oldVal, newVal) => {
    const l = lists.find((x) => x.id === id)
    if (!l) return
    saveItems(id, l.items.map((x) => (x === oldVal ? newVal : x)), `"${oldVal}" → "${newVal}" update ho gaya`)
  }

  const totals = useMemo(() => ({
    lists: lists.length,
    items: lists.reduce((s, l) => s + l.items.length, 0),
    biggest: lists.reduce((a, b) => (b.items.length > a.items.length ? b : a), lists[0]),
  }), [lists])

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      <PageHead icon={Database} title="Master" accent="Data" subtitle="Saare dropdown / master lists ek jagah — jo CRM ke forms me use hoti hain"
        onRefresh={() => { reload(); toast('Master data refreshed', 'info') }}>
        <div className="glass flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
          <Search size={16} className="text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search any item…"
            className="w-40 bg-transparent text-[13px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none sm:w-48" />
        </div>
      </PageHead>

      <StatStrip cards={[
        { label: 'Master Lists', value: totals.lists, icon: Layers, grad: 'from-brand-500 to-accent-500', glow: 'rgba(61,128,85,0.3)', sub: 'Editable categories' },
        { label: 'Total Items', value: totals.items, icon: ListChecks, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)', sub: 'Across all lists' },
        { label: 'Largest List', raw: totals.biggest?.title, icon: Database, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)', sub: `${totals.biggest?.items.length || 0} items` },
        { label: 'Used In Forms', value: 12, icon: Tag, grad: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.3)', sub: 'CRM modules' },
      ]} />

      <div className="glass rounded-2xl px-4 py-3 text-[12.5px] font-medium text-slate-600">
        <span className="font-bold text-slate-700">Tip:</span> item par <b>double-click</b> karke rename karo · <b>✕</b> se delete · neeche input se naya add. Ye lists poore CRM ke dropdowns me use hoti hain.
      </div>

      <div className="scene grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {lists.map((l, i) => (
          <MasterCard key={l.id} list={l} index={i} query={search} onAdd={add} onRemove={remove} onRename={rename} />
        ))}
      </div>
    </motion.div>
  )
}
