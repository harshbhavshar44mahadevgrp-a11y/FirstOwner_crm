import { useEffect, useState, useCallback } from 'react'
import { RotateCcw } from 'lucide-react'
import { authHeaders } from '../../lib/session'

/* Super admin, Sales Portal: Sales Portal leads deleted in the last 30 days
 * (the server's Recycle Bin), with a one-click Restore. */
const URL_ = `${import.meta.env.VITE_API_BASE || ''}/api/crm/trash`
const call = async (init) => {
  const r = await fetch(URL_, { ...init, headers: { 'Content-Type': 'application/json', ...authHeaders() }, cache: 'no-store' })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || d.ok === false) throw new Error(d.error || `Request failed (${r.status})`)
  return d
}
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function DeletedLeads({ onRestored, toast }) {
  const [items, setItems] = useState(null)
  const [busy, setBusy] = useState('')
  const load = useCallback(() => call().then((d) => setItems((d.items || []).filter((t) => t.collection === 'bde_leads')))
    .catch((e) => { setItems([]); toast?.(e.message, 'error') }), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])

  const restore = async (t) => {
    setBusy(t.id)
    try {
      await call({ method: 'POST', body: JSON.stringify({ op: 'restore', id: t.id }) })
      toast?.(`${t.row?.clientName || 'Lead'} is back on ${t.row?.bdeName || 'the'} board`, 'success')
      await load()
      onRestored?.()
    } catch (e) { toast?.(e.message, 'error') }
    setBusy('')
  }

  if (!items) return <p className="text-[14px] text-ink-400">Loading…</p>
  if (!items.length) return (
    <div className="rounded-[24px] bg-white px-6 py-12 text-center shadow-sm ring-1 ring-ink/5">
      <p className="text-[16px] font-semibold">Nothing deleted in the last 30 days</p>
    </div>
  )
  return (
    <div className="overflow-x-auto rounded-[24px] bg-white shadow-sm ring-1 ring-ink/5">
      <table className="w-full text-left text-[14px]">
        <thead className="text-[12px] uppercase tracking-[0.08em] text-ink-400">
          <tr>{['Client', 'BDE', 'Status', 'Mobile', 'Deleted', 'By', ''].map((h) => <th key={h} className="px-5 py-3.5 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {items.map((t) => (
            <tr key={t.id} className="border-t border-ink/5">
              <td className="px-5 py-3.5 font-semibold">{t.row?.clientName || t.label || '—'}{t.row?.company ? <span className="ml-1.5 font-normal text-ink-400">{t.row.company}</span> : null}</td>
              <td className="px-5 py-3.5">{t.row?.bdeName || '—'}</td>
              <td className="px-5 py-3.5">{t.row?.status || '—'}</td>
              <td className="px-5 py-3.5 tabular-nums">{t.row?.mobile || '—'}</td>
              <td className="px-5 py-3.5 tabular-nums text-ink-500">{when(t.deletedAt)}</td>
              <td className="px-5 py-3.5 text-ink-500">{t.deletedBy || '—'}</td>
              <td className="px-5 py-3.5 text-right">
                <button disabled={busy === t.id} onClick={() => restore(t)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-cream hover:bg-ink/85 disabled:opacity-60">
                  <RotateCcw size={14} /> {busy === t.id ? 'Restoring…' : 'Restore'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
