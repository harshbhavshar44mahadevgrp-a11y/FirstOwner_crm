import { useState, useMemo, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Upload, FileDown, ClipboardPaste, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react'
import { parseCSV } from '../../lib/parseCSV'

const TEMPLATE =
  'Name,Mobile,Service,Follow-up Date,Lead By,Status,Source\n' +
  'Customer Name,9876543210,Website Development,2026-08-01,Lead By,Warm,Website\n' +
  'Second Customer,9812345678,Meta Ads Setup & Campaign Management,2026-08-05,Super Admin,Hot,WhatsApp'

const findCol = (headers, keys) => headers.findIndex((h) => keys.some((k) => h.includes(k)))

function mapRows(text) {
  const rows = parseCSV(text)
  if (rows.length === 0) return []
  const first = rows[0].map((c) => c.toLowerCase())
  const hasHeader = first.some((c) => c.includes('name') || c.includes('mobile') || c.includes('phone'))
  const data = hasHeader ? rows.slice(1) : rows

  let idx = { name: 0, mobile: 1, service: 2, followUp: 3, leadBy: 4, status: 5, source: 6 }
  if (hasHeader) {
    idx = {
      name: findCol(first, ['name', 'customer']),
      mobile: findCol(first, ['mobile', 'phone', 'contact']),
      service: findCol(first, ['service', 'requirement', 'package']),
      followUp: findCol(first, ['follow', 'date']),
      leadBy: findCol(first, ['lead by', 'leadby', 'assign', 'owner', 'staff', 'by']),
      status: findCol(first, ['status', 'temp']),
      source: findCol(first, ['source', 'channel']),
    }
  }
  const at = (row, i) => (i >= 0 && i < row.length ? row[i] : '')
  return data.map((row, k) => {
    const name = at(row, idx.name)
    const mobile = at(row, idx.mobile)
    return {
      _n: k + 1,
      name, mobile,
      service: at(row, idx.service),
      followUp: at(row, idx.followUp),
      leadBy: at(row, idx.leadBy),
      status: at(row, idx.status),
      source: at(row, idx.source),
      valid: !!name && !!mobile,
    }
  })
}

export default function ImportLeadsModal({ open, onClose, onImport }) {
  const [raw, setRaw] = useState('')
  const fileRef = useRef(null)

  useEffect(() => { if (open) setRaw('') }, [open])

  const parsed = useMemo(() => mapRows(raw), [raw])
  const valid = parsed.filter((p) => p.valid)

  const onFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setRaw(String(reader.result || ''))
    reader.readAsText(f)
  }

  const downloadTemplate = () => {
    const blob = new Blob(['﻿' + TEMPLATE], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'first-owner-leads-template.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  const doImport = () => { if (valid.length) onImport(valid) }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[95] grid place-items-center p-3 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 27 }}
            className="glass-strong depth-3 relative z-10 flex max-h-[93vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15 backdrop-blur"><Upload size={19} /></div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight">Import Leads</h3>
                  <p className="text-[12px] font-medium text-white/75">CSV file upload karo ya paste karo — bulk leads add ho jayenge</p>
                </div>
              </div>
              <motion.button whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"><X size={18} /></motion.button>
            </div>

            {/* Body */}
            <div className="scroll-area flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {/* Template + upload */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-slate-500">
                  <FileSpreadsheet size={15} className="text-brand-500" />
                  Columns: <span className="font-bold text-slate-600">Name, Mobile, Service, Follow-up Date, Lead By, Status, Source</span>
                </p>
                <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} onClick={downloadTemplate}
                  className="glass shine flex items-center gap-2 rounded-2xl px-3.5 py-2 text-[12.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
                  <FileDown size={15} /> Download Template
                </motion.button>
              </div>

              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-brand-400/50 bg-brand-500/5 px-4 py-6 text-center transition-colors hover:bg-brand-500/10">
                <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md"><Upload size={20} /></div>
                <p className="text-[13px] font-bold text-slate-700">Click to choose a CSV file</p>
                <p className="text-[11.5px] font-medium text-slate-400">.csv / .txt supported</p>
                <input ref={fileRef} type="file" accept=".csv,.txt,text/csv" onChange={onFile} className="hidden" />
              </label>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
                  <ClipboardPaste size={13} className="text-accent-500" /> …or paste CSV here
                </label>
                <div className="field rounded-2xl px-3.5 py-2.5">
                  <textarea
                    value={raw} onChange={(e) => setRaw(e.target.value)} rows={4}
                    placeholder={'Name,Mobile,Service,Follow-up Date,Lead By,Status,Source\nCustomer Name,9876543210,Website Development,2026-08-01,Lead By,Warm,Website'}
                    className="w-full resize-none bg-transparent font-mono text-[12px] leading-relaxed text-slate-700 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Preview */}
              {parsed.length > 0 && (
                <div className="rounded-2xl border border-white/60 bg-white/40 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-slate-700">
                      <CheckCircle2 size={14} className="text-emerald-500" />
                      {parsed.length} rows detected · <span className="text-emerald-600">{valid.length} valid</span>
                      {parsed.length - valid.length > 0 && <span className="text-rose-500"> · {parsed.length - valid.length} skipped</span>}
                    </p>
                  </div>
                  <div className="scroll-area max-h-52 overflow-auto rounded-xl">
                    <div className="min-w-[560px]">
                      <div className="grid grid-cols-[0.4fr_1.4fr_1fr_1.5fr_0.8fr] gap-2 border-b border-white/50 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        <span>#</span><span>Name</span><span>Mobile</span><span>Service</span><span>Status</span>
                      </div>
                      {parsed.slice(0, 20).map((p) => (
                        <div key={p._n} className={`grid grid-cols-[0.4fr_1.4fr_1fr_1.5fr_0.8fr] items-center gap-2 px-2 py-1.5 text-[12px] ${p.valid ? '' : 'opacity-45'}`}>
                          <span className="text-slate-400">{p.valid ? p._n : <AlertTriangle size={12} className="text-rose-500" />}</span>
                          <span className="truncate font-bold text-slate-800">{p.name || <span className="text-rose-400">missing</span>}</span>
                          <span className="tnum truncate font-semibold text-slate-600">{p.mobile || <span className="text-rose-400">missing</span>}</span>
                          <span className="truncate font-medium text-slate-500">{p.service || '—'}</span>
                          <span className="truncate font-semibold text-slate-500">{p.status || 'Warm'}</span>
                        </div>
                      ))}
                      {parsed.length > 20 && <p className="px-2 py-1.5 text-[11.5px] font-semibold text-slate-400">…and {parsed.length - 20} more</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-white/50 bg-white/40 px-6 py-4">
              <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }} onClick={onClose}
                className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors">Cancel</motion.button>
              <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={doImport}
                disabled={valid.length === 0}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg disabled:opacity-50"
                style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}>
                <Upload size={16} strokeWidth={2.4} /> Import {valid.length || ''} Lead{valid.length === 1 ? '' : 's'}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
