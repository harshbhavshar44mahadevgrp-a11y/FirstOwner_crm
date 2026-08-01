import { useState, useEffect, useCallback } from 'react'
import { motion } from 'motion/react'
import { DatabaseBackup, Download, RotateCcw, HardDriveDownload, RefreshCw, ShieldCheck } from 'lucide-react'
import { useCrmUI } from '../context/CrmUI'
import { apiListBackups, apiBackupNow, apiRestoreBackup, apiDownloadBackup } from '../lib/backupApi'

/*
 * BackupPanel — System Health page ka "Data Backups" section.
 * Har din ki pehli API request pe server khud backup bana leta hai
 * (backend/backups/ folder me, last 30 din). Yahan se manual backup,
 * download aur restore hota hai.
 */

const fmtSize = (b) => {
  if (!b && b !== 0) return ''
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / (1024 * 1024)).toFixed(2)} MB`
}

const fmtDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const REASON_BADGE = {
  'auto-daily': { label: 'Auto', cls: 'bg-emerald-500/12 text-emerald-600' },
  manual: { label: 'Manual', cls: 'bg-sky-500/12 text-sky-600' },
}
const badgeFor = (reason) => {
  if (!reason) return { label: 'Backup', cls: 'bg-slate-400/12 text-slate-600' }
  if (reason.startsWith('pre-restore')) return { label: 'Pre-restore', cls: 'bg-amber-500/12 text-amber-600' }
  return REASON_BADGE[reason] || { label: reason, cls: 'bg-slate-400/12 text-slate-600' }
}

export default function BackupPanel() {
  const { toast } = useCrmUI()
  const [backups, setBackups] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try { setBackups(await apiListBackups()) }
    catch (e) { toast(e.message, 'error') }
    setLoading(false)
  }, [toast])

  useEffect(() => { load() }, [load])

  const backupNow = async () => {
    setBusy('now')
    try {
      const d = await apiBackupNow()
      setBackups(d.backups || [])
      toast(`Backup ban gaya — ${d.backup?.rowCount ?? ''} rows, ${d.backup?.collections ?? ''} sections`, 'success')
    } catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const download = async (name) => {
    setBusy(name)
    try { await apiDownloadBackup(name); toast('Download shuru ho gaya', 'success') }
    catch (e) { toast(e.message, 'error') }
    setBusy('')
  }

  const restore = async (name) => {
    const sure = window.confirm(
      `${name} se data RESTORE karna hai?\n\n` +
      `• Abhi ka poora data pehle ek safety backup me save hoga\n` +
      `• Phir is backup ka data wapas aa jayega\n\n` +
      `Pakka aage badhna hai?`
    )
    if (!sure) return
    setBusy(name)
    try {
      const d = await apiRestoreBackup(name)
      toast(`Restore ho gaya — ${d.restored} sections (${d.rows} rows). Page reload ho raha hai…`, 'success')
      setTimeout(() => window.location.reload(), 1200)
    } catch (e) { toast(e.message, 'error'); setBusy('') }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.12 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-white/50 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm">
            <DatabaseBackup size={18} />
          </div>
          <div>
            <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Data Backups</h3>
            <p className="flex items-center gap-1 text-[12px] font-medium text-slate-500">
              <ShieldCheck size={12} className="text-emerald-500" />
              Har din ka pehla use hote hi automatic backup — last 30 din safe rehte hain
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <motion.button whileTap={{ scale: 0.95 }} onClick={load}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[12.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </motion.button>
          <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={backupNow} disabled={busy === 'now'}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg disabled:opacity-60"
            style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.35)' }}>
            <HardDriveDownload size={15} /> {busy === 'now' ? 'Ban raha hai…' : 'Backup Now'}
          </motion.button>
        </div>
      </div>

      {/* List */}
      <div className="scroll-area max-h-[340px] overflow-y-auto p-2.5">
        {loading && backups.length === 0 ? (
          <p className="px-3 py-6 text-center text-[13px] font-medium text-slate-400">Backups load ho rahe hain…</p>
        ) : backups.length === 0 ? (
          <p className="px-3 py-6 text-center text-[13px] font-medium text-slate-400">
            Abhi koi backup nahi — "Backup Now" dabao ya kal ka auto-backup ban jayega.
          </p>
        ) : (
          <div className="space-y-1.5">
            {backups.map((b) => {
              const badge = badgeFor(b.reason)
              return (
                <div key={b.name}
                  className="flex flex-col gap-2 rounded-2xl bg-white/45 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[13px] font-bold text-slate-800">
                      <span className="truncate">{b.name}</span>
                      <span className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>{badge.label}</span>
                    </p>
                    <p className="text-[11.5px] font-medium text-slate-500">
                      {fmtDate(b.createdAt || b.modified)}
                      {b.rowCount != null && <> · {b.rowCount.toLocaleString('en-IN')} rows</>}
                      {b.collectionCount != null && <> · {b.collectionCount} sections</>}
                      {' · '}{fmtSize(b.size)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button onClick={() => download(b.name)} disabled={busy === b.name}
                      className="glass flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold text-slate-600 hover:text-brand-600 transition-colors disabled:opacity-50">
                      <Download size={13} /> Download
                    </button>
                    <button onClick={() => restore(b.name)} disabled={busy === b.name}
                      className="flex items-center gap-1.5 rounded-xl bg-amber-500/12 px-3 py-2 text-[12px] font-bold text-amber-600 hover:bg-amber-500/20 transition-colors disabled:opacity-50">
                      <RotateCcw size={13} /> Restore
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </motion.div>
  )
}
