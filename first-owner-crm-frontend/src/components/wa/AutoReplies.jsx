import { motion, AnimatePresence } from 'motion/react'
import { Plus, Trash2, MessageSquareText, Hash } from 'lucide-react'
import { useCrmUI } from '../../context/CrmUI'

function MiniToggle({ on, onClick }) {
  return (
    <button type="button" onClick={onClick} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}>
      <motion.span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md" animate={{ left: on ? 22 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 32 }} />
    </button>
  )
}

export default function AutoReplies({ rules, setRules }) {
  const { toast, confirm } = useCrmUI()

  const patch = (id, key, val) => setRules((rs) => rs.map((r) => (r.id === id ? { ...r, [key]: val } : r)))
  const add = () => {
    const id = Math.max(0, ...rules.map((r) => r.id)) + 1
    setRules((rs) => [{ id, keyword: '', reply: '', active: true }, ...rs])
    toast('New auto-reply rule added — keyword aur reply bhar do', 'info')
  }
  const remove = async (r) => {
    const ok = await confirm({ title: 'Delete this auto-reply?', message: r.keyword ? `Keyword: "${r.keyword}"` : 'Empty rule', confirmLabel: 'Delete' })
    if (ok) { setRules((rs) => rs.filter((x) => x.id !== r.id)); toast('Auto-reply deleted', 'success') }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl glass px-4 py-3">
        <p className="text-[12.5px] font-medium text-slate-600">
          <span className="font-bold text-slate-700">Keyword auto-reply:</span> jab customer ke message me ye word aaye, agent turant reply bhej dega.
        </p>
        <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={add}
          className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
          style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
          <Plus size={16} strokeWidth={2.6} /> Add Auto-Reply
        </motion.button>
      </div>

      <AnimatePresence mode="popLayout">
        {rules.map((r) => (
          <motion.div key={r.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}
            className="glass-strong glass-sheen depth-1 rounded-2xl p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="sm:w-52">
                <label className="mb-1 flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-slate-400"><Hash size={11} /> When message contains</label>
                <div className="field rounded-xl px-3 py-2">
                  <input value={r.keyword} onChange={(e) => patch(r.id, 'keyword', e.target.value)} placeholder="e.g. price"
                    className="w-full bg-transparent text-[13px] font-bold text-slate-700 placeholder:text-slate-400 focus:outline-none" />
                </div>
              </div>
              <div className="flex-1">
                <label className="mb-1 flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-slate-400"><MessageSquareText size={11} /> Auto reply</label>
                <div className="field rounded-xl px-3 py-2">
                  <textarea value={r.reply} onChange={(e) => patch(r.id, 'reply', e.target.value)} rows={2} placeholder="Reply message…"
                    className="w-full resize-none bg-transparent text-[12.5px] font-medium leading-relaxed text-slate-700 placeholder:text-slate-400 focus:outline-none" />
                </div>
              </div>
              <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:pt-5">
                <span className={`text-[11px] font-bold ${r.active ? 'text-emerald-600' : 'text-slate-400'}`}>{r.active ? 'ON' : 'OFF'}</span>
                <MiniToggle on={r.active} onClick={() => patch(r.id, 'active', !r.active)} />
                <button onClick={() => remove(r)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-500/12 transition-colors"><Trash2 size={15} /></button>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
