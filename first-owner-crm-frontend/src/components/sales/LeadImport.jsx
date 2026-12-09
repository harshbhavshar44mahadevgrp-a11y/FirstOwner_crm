import { useRef, useState } from 'react'
import { Upload, Download, FileSpreadsheet, X, ChevronRight, CheckCheck, Undo2 } from 'lucide-react'
import { parseCSV } from '../../lib/parseCSV'
import { localDay } from '../../context/WorkSession'
import { useCrmCollection } from '../../lib/useCrmCollection'

/*
 * Sales Portal → Leads → right-side panel: Import (Excel .xlsx or .csv) and Export.
 *
 * Import never puts leads on the board by itself. Each row waits in the panel;
 * the BDE opens it (Add lead form, prefilled), fixes anything, picks the stage
 * and saves; only then is it a lead, and the row leaves the panel.
 * Rows are shown 15 at a time; the next 15 appear once these are done.
 * The waiting rows are stored on the server (collection lead_imports, one row
 * per BDE) and deleted automatically 7 days after the import. Importing the
 * same file again skips rows already on the board.
 */
export const BATCH = 15
const MAX_ROWS = 500
const digits = (m) => String(m || '').replace(/\D/g, '').slice(-10)

// Column header → lead field. Order matters: specific words first, plain "name" last.
// null = a column the export writes but import ignores.
const COLUMNS = [
  [null, ['bde', 'converted', 'history']],
  ['linkedin', ['linkedin']],
  ['email', ['email', 'e-mail', 'mail']],
  ['mobile', ['mobile', 'phone', 'contact no', 'whatsapp', 'number']],
  ['company', ['company', 'business', 'firm', 'organisation', 'organization']],
  ['position', ['position', 'designation', 'title']],
  ['industry', ['industry', 'sector']],
  ['source', ['source', 'channel']],
  ['status', ['status', 'stage']],
  ['talkedOn', ['talked', 'contacted']],
  ['nextFollowUp', ['follow']],
  ['meetingAt', ['meeting']],
  ['dealValue', ['value', 'amount', 'budget', 'deal']],
  ['requirement', ['requirement', 'concern', 'need', 'service']],
  ['notes', ['response', 'note', 'remark', 'summary', 'comment']],
  ['city', ['location', 'city', 'area', 'address']],
  ['clientName', ['lead', 'client', 'customer', 'name']],
]
const fieldOf = (header) => {
  const h = String(header || '').toLowerCase().trim()
  if (!h) return undefined
  const hit = COLUMNS.find(([, words]) => words.some((w) => h.includes(w)))
  return hit ? hit[0] : undefined
}

const pad = (n) => String(n).padStart(2, '0')
// Excel gives Date objects; CSV gives text like 15/12/2026, 15-12-2026 or 2026-12-15.
function toDay(v) {
  if (v instanceof Date && !isNaN(v)) return localDay(v)
  const s = String(v ?? '').trim()
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (m) return `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${pad(m[2])}-${pad(m[1])}`
  return ''
}
function toDateTime(v) {
  if (v instanceof Date && !isNaN(v)) return `${localDay(v)}T${pad(v.getHours())}:${pad(v.getMinutes())}`
  const day = toDay(v)
  if (!day) return ''
  const t = String(v).match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i)
  if (!t) return `${day}T11:00`
  let h = Number(t[1])
  if (t[3]) h = (h % 12) + (t[3].toLowerCase() === 'pm' ? 12 : 0)
  return `${day}T${pad(Math.min(h, 23))}:${t[2]}`
}
const pick = (v, list, fallback) => list.find((o) => o.toLowerCase() === String(v || '').trim().toLowerCase()) || fallback

/* File → array of rows (first row = headers). */
async function readTable(file) {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser')
    return readSheet(file)
  }
  if (/\.csv$/i.test(file.name)) return parseCSV((await file.text()).replace(/^﻿/, ''))
  throw new Error('Choose an Excel (.xlsx) or .csv file. Old .xls files: open in Excel and "Save As" .xlsx first.')
}

/* File → lead drafts + counts of what was skipped. */
export async function readLeadFile(file, { existing, STATUS, INDUSTRIES, SOURCES }) {
  const table = await readTable(file)
  if (!table.length) throw new Error('The file is empty.')
  const fields = table[0].map(fieldOf)
  if (!fields.includes('clientName') && !fields.includes('mobile')) {
    throw new Error('No "Name" or "Mobile" column found. Use Download template for the right columns.')
  }
  const onBoard = new Set(existing.map((r) => digits(r.mobile)).filter(Boolean))
  const seen = new Set()
  const out = []
  let skippedBoard = 0, skippedRepeat = 0, skippedEmpty = 0
  table.slice(1).forEach((row, i) => {
    const v = {}
    fields.forEach((f, c) => { if (f && v[f] === undefined) v[f] = row[c] })
    const lead = {
      clientName: String(v.clientName ?? '').trim(),
      mobile: String(v.mobile ?? '').trim(),
      email: String(v.email ?? '').trim(),
      company: String(v.company ?? '').trim(),
      position: String(v.position ?? '').trim(),
      industry: v.industry ? pick(v.industry, INDUSTRIES, 'Other') : '',
      city: String(v.city ?? '').trim(),
      linkedin: String(v.linkedin ?? '').trim(),
      source: pick(v.source, SOURCES, ''),
      requirement: String(v.requirement ?? '').trim(),
      dealValue: Number(String(v.dealValue ?? '').replace(/[^\d.]/g, '')) || '',
      status: pick(v.status, STATUS, 'Connection Sent'),
      talkedOn: toDay(v.talkedOn),
      nextFollowUp: toDay(v.nextFollowUp),
      meetingAt: toDateTime(v.meetingAt),
      notes: String(v.notes ?? '').trim(),
    }
    if (!lead.clientName && !lead.mobile) { skippedEmpty++; return }
    const d = digits(lead.mobile)
    if (d && onBoard.has(d)) { skippedBoard++; return }
    if (d && seen.has(d)) { skippedRepeat++; return }
    if (d) seen.add(d)
    out.push({ key: `${Date.now()}-${i}`, n: i + 2, values: lead })
  })
  return { rows: out.slice(0, MAX_ROWS), cut: Math.max(0, out.length - MAX_ROWS), skippedBoard, skippedRepeat, skippedEmpty }
}

/* Waiting rows, stored on the server for this BDE (deleted after 7 days).
 * `saved` remembers which rows became leads (with the lead id) so the BDE can
 * Undo: the lead is deleted and the row goes back to the waiting list. */
export function useImportQueue(userId) {
  const { rows, add, update, remove } = useCrmCollection('lead_imports')
  const doc = rows.find((r) => String(r.bdeId) === String(userId))
  const queue = doc?.rows || []
  const saved = doc?.saved || []
  const write = async (nextRows, nextSaved) => {
    if (!doc) return
    if (!nextRows.length && !nextSaved.length) await remove(doc.id)
    else await update(doc.id, { rows: nextRows, saved: nextSaved })
  }
  const byOrder = (x, y) => x.i - y.i
  return {
    queue,
    saved,
    fileName: doc?.fileName || '',
    expiresAt: doc?.expiresAt || '',
    replace: async (fileName, items) => {
      if (doc) await remove(doc.id)
      if (items.length) await add({ fileName, rows: items.map((r, i) => ({ ...r, i })), saved: [] })
    },
    // Remove waiting rows without saving them (one key or a list).
    drop: async (k) => {
      const gone = new Set([].concat(k))
      await write(queue.filter((q) => !gone.has(q.key)), saved)
    },
    // Rows that became leads: [{ ...row, leadId }].
    markSaved: async (entries) => {
      const gone = new Set(entries.map((e) => e.key))
      await write(queue.filter((q) => !gone.has(q.key)), [...entries, ...saved.filter((x) => !gone.has(x.key))])
    },
    // Undo: put the rows back in the waiting list (the caller deletes the leads).
    restore: async (entries) => {
      const back = new Set(entries.map((e) => e.key))
      const rowsBack = entries.map(({ leadId, savedAt, ...row }) => row) // eslint-disable-line no-unused-vars
      await write([...queue, ...rowsBack].sort(byOrder), saved.filter((x) => !back.has(x.key)))
    },
    // Clear the waiting rows; the Undo list stays until the import expires.
    clear: async () => write([], saved),
  }
}

/* Import / export panel. On wide screens it sits in the empty space to the
 * right of the page (the board keeps its full width); on smaller screens (under 1840 px) it
 * appears below the board. */
export function LeadImportPanel({ queue, saved = [], fileName, expiresAt, existing, onImportFile, onOpen, onDrop, onClear, onSaveAll, onUndo, onExport, onTemplate }) {
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [undoing, setUndoing] = useState(false)
  const undo = async (items) => { setUndoing(true); try { await onUndo(items) } finally { setUndoing(false) } }
  // Undo is only offered while the lead is untouched since it was saved.
  const leadById = new Map(existing.map((r) => [String(r.id), r]))
  const lockOf = (x) => {
    const lead = leadById.get(String(x.leadId))
    if (!lead) return 'Not on your board any more'
    if (lead.lastUpdateAt || lead.handledAt || lead.assignedAt) return 'Already worked on'
    return ''
  }
  const undoable = saved.filter((x) => !lockOf(x))
  const file = useRef(null)

  // Strict batches of 15: the next batch shows only when this one is finished.
  const batch = queue.length ? Math.floor(queue[0].i / BATCH) : 0
  const shown = queue.filter((q) => Math.floor(q.i / BATCH) === batch)
  const onBoard = new Set(existing.map((r) => digits(r.mobile)).filter(Boolean))

  const pickFile = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    try { await onImportFile(f) } finally { setBusy(false) }
  }

  const btn = 'inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent-300 disabled:opacity-50'
  return (
    <aside className="mt-5 w-full rounded-[24px] bg-white p-4 shadow-sm ring-1 ring-ink/5 min-[1840px]:fixed min-[1840px]:right-6 min-[1840px]:top-[96px] min-[1840px]:z-20 min-[1840px]:mt-0 min-[1840px]:max-h-[calc(100vh_-_112px)] min-[1840px]:w-[calc((100vw_-_1400px)/2_-_20px)] min-[1840px]:max-w-[340px] min-[1840px]:overflow-y-auto no-scrollbar">
      <p className="text-[15px] font-semibold text-ink">Import & export</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <input ref={file} type="file" accept=".xlsx,.csv" className="hidden" onChange={pickFile} />
        <button onClick={() => file.current?.click()} disabled={busy} className={`${btn} bg-ink text-cream hover:bg-[#2b1c23]`}><Upload size={15} /> {busy ? 'Reading…' : 'Import'}</button>
        <button onClick={onExport} className={`${btn} bg-cream text-ink hover:bg-sand`}><Download size={15} /> Export</button>
      </div>
      <button onClick={onTemplate} className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand-600 hover:underline"><FileSpreadsheet size={14} /> Download template</button>

      {queue.length === 0 && saved.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-cream/60 p-3 text-[12.5px] leading-relaxed text-ink-500">
          Import an Excel or CSV sheet of leads. Rows wait here, 15 at a time. Open each one, check it, pick the stage and save; only then does it go on the board. Unsaved rows are removed after 7 days.
        </p>
      ) : (
        <>
          {queue.length > 0 && (<>
          <div className="mt-4 flex items-baseline justify-between gap-2">
            <p className="text-[12.5px] font-semibold text-ink-500">
              {shown.length} to add · batch {batch + 1} of {Math.floor(queue[queue.length - 1].i / BATCH) + 1}
            </p>
            <button onClick={onClear} className="text-[12px] font-semibold text-rose-600 hover:underline">Clear all</button>
          </div>
          {queue.length > shown.length && <p className="text-[11.5px] text-ink-400">{queue.length - shown.length} more after these.</p>}
          <button
            onClick={async () => { setSaving(true); try { await onSaveAll(shown) } finally { setSaving(false) } }}
            disabled={saving}
            className={`${btn} mt-2 w-full bg-emerald-600 text-white hover:bg-emerald-700`}>
            <CheckCheck size={15} /> {saving ? 'Saving…' : `Save all ${shown.length} to the board`}
          </button>
          {expiresAt && (
            <p className="mt-1 text-[11.5px] text-ink-400">
              {fileName ? `${fileName} · ` : ''}kept until {new Date(expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, then removed automatically.
            </p>
          )}
          <ul className="no-scrollbar mt-2 max-h-[60vh] space-y-1.5 overflow-y-auto">
            {shown.map((q) => {
              const dup = digits(q.values.mobile) && onBoard.has(digits(q.values.mobile))
              return (
                <li key={q.key} className="group flex items-center gap-1 rounded-2xl bg-cream/60 ring-1 ring-ink/5 transition hover:bg-cream">
                  <button onClick={() => onOpen(q)} className="min-w-0 flex-1 px-3 py-2 text-left">
                    <p className="truncate text-[13.5px] font-semibold text-ink">{q.values.clientName || <span className="text-rose-600">No name</span>}</p>
                    <p className="truncate text-[11.5px] text-ink-500">{[q.values.company, q.values.mobile].filter(Boolean).join(' · ') || `Row ${q.n}`}</p>
                    {dup && <span className="mt-1 inline-block rounded-full bg-rose-100 px-2 py-0.5 text-[10.5px] font-bold text-rose-700">Duplicate: already on board</span>}
                  </button>
                  <ChevronRight size={15} className="shrink-0 text-ink-400" />
                  <button onClick={() => onDrop(q)} title="Remove this row" className="mr-1.5 shrink-0 rounded-full p-1.5 text-ink-400 hover:bg-white hover:text-rose-600"><X size={14} /></button>
                </li>
              )
            })}
          </ul>
          </>)}
          {queue.length === 0 && <p className="mt-4 text-[12.5px] font-semibold text-ink-500">All rows from this file are done.</p>}

          {saved.length > 0 && (
            <div className="mt-4 border-t border-ink/10 pt-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-[12.5px] font-semibold text-ink-500">Added · {saved.length}</p>
                {undoable.length > 1 && (
                  <button onClick={() => undo(undoable)} disabled={undoing} className="shrink-0 whitespace-nowrap text-[12px] font-semibold text-rose-600 hover:underline disabled:opacity-50">Undo all ({undoable.length})</button>
                )}
              </div>
              <p className="text-[11.5px] text-ink-400">Saved by mistake? Undo removes the lead from the board and puts the row back here.</p>
              <ul className="no-scrollbar mt-2 max-h-[40vh] space-y-1.5 overflow-y-auto">
                {saved.map((x) => {
                  const lock = lockOf(x)
                  return (
                    <li key={x.key} className="flex items-center gap-2 rounded-2xl bg-emerald-50/70 px-3 py-2 ring-1 ring-emerald-100">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">{x.values.clientName}</p>
                        <p className="truncate text-[11px] text-ink-500">{lock || [x.values.company, x.values.mobile].filter(Boolean).join(' · ')}</p>
                      </div>
                      {!lock && (
                        <button onClick={() => undo([x])} disabled={undoing} title="Remove this lead from the board and put the row back"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11.5px] font-bold text-rose-600 ring-1 ring-rose-200 hover:bg-rose-50 disabled:opacity-50">
                          <Undo2 size={12} /> Undo
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </aside>
  )
}
