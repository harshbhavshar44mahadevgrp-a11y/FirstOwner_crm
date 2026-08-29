import { useState, useMemo } from 'react'
import { motion } from 'motion/react'
import {
  Headset, User, Phone, Mail, Building2, MapPin, StickyNote,
  ArrowLeft, CalendarClock, Download,
} from 'lucide-react'
import FormModal from '../components/ui/FormModal'
import { Toolbar, Avatar, Pill, ActionBtn } from '../components/staff/ui'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useAuth } from '../context/Auth'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

/*
 * BDE Desk — BDE log remote kaam karte hain, isliye jitni bhi leads se baat hui
 * uski entry yahan khud daalte hain. Admin / Super-Admin ko yahi page BDE-wise
 * dikhta hai: kisi ke naam pe click → us bande ki saari bheji hui details.
 */
const STATUS = ['Interested', 'Follow-up', 'Meeting Fixed', 'Converted', 'Not Interested']
const SOURCES = ['Cold Call', 'WhatsApp', 'Reference', 'LinkedIn', 'Instagram', 'Website', 'Walk-in', 'Other']

const statusTone = (s) =>
  s === 'Converted' ? 'emerald' : s === 'Not Interested' ? 'rose'
    : s === 'Meeting Fixed' ? 'violet' : s === 'Follow-up' ? 'amber' : 'sky'

const FIELDS = [
  { key: 'clientName', label: 'Lead / Client Name', icon: User },
  { key: 'mobile', label: 'Mobile', type: 'tel', icon: Phone },
  { key: 'email', label: 'Email', type: 'email', icon: Mail },
  { key: 'company', label: 'Company / Business', icon: Building2 },
  { key: 'city', label: 'City', icon: MapPin },
  { key: 'source', label: 'Kahan se mila', type: 'select', options: SOURCES },
  { key: 'requirement', label: 'Requirement / Service', full: true },
  { key: 'status', label: 'Status', type: 'select', options: STATUS },
  { key: 'talkedOn', label: 'Baat hui (date)', type: 'date', icon: CalendarClock },
  { key: 'nextFollowUp', label: 'Next Follow-up', type: 'date', icon: CalendarClock },
  { key: 'notes', label: 'Baat ka summary', type: 'textarea', full: true, icon: StickyNote },
]

const EXPORT_COLS = [
  { key: 'bdeName', label: 'BDE' },
  { key: 'clientName', label: 'Lead' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'email', label: 'Email' },
  { key: 'company', label: 'Company' },
  { key: 'city', label: 'City' },
  { key: 'source', label: 'Source' },
  { key: 'requirement', label: 'Requirement' },
  { key: 'status', label: 'Status' },
  { key: 'talkedOn', label: 'Talked On' },
  { key: 'nextFollowUp', label: 'Next Follow-up' },
  { key: 'notes', label: 'Notes' },
]

const GRID = 'grid-cols-[1.4fr_1fr_1.3fr_0.9fr_0.9fr_0.9fr]'
const today = () => new Date().toISOString().slice(0, 10)

/* Login user aur staff row ka match — 'BDE' role staff row me hi rakha hota hai */
const samePerson = (u, s) =>
  (u?.id && s?.id && String(u.id) === String(s.id)) ||
  (u?.username && s?.username && String(u.username).toLowerCase() === String(s.username).toLowerCase()) ||
  (u?.name && s?.name && String(u.name).toLowerCase() === String(s.name).toLowerCase())

function EntryTable({ rows, showBde, onOpen }) {
  if (!rows.length) {
    return (
      <div className="glass-strong rounded-3xl p-10 text-center text-[13.5px] font-semibold text-slate-500">
        Abhi koi entry nahi hai.
      </div>
    )
  }
  return (
    <div className="glass-strong glass-sheen depth-1 overflow-x-auto rounded-3xl">
      <div className="min-w-[900px]">
        <div className={`grid ${GRID} gap-3 border-b border-white/40 px-5 py-3 text-[11.5px] font-bold uppercase tracking-wide text-slate-500`}>
          <span>{showBde ? 'Lead / BDE' : 'Lead'}</span>
          <span>Mobile</span>
          <span>Company / Requirement</span>
          <span>Source</span>
          <span>Status</span>
          <span>Follow-up</span>
        </div>
        {rows.map((r) => (
          <button
            key={r.id}
            onClick={() => onOpen?.(r)}
            className={`grid w-full ${GRID} items-center gap-3 border-b border-white/25 px-5 py-3.5 text-left text-[13px] font-semibold text-slate-700 last:border-0 hover:bg-white/40`}
          >
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-800">{r.clientName || '—'}</p>
              <p className="truncate text-[11.5px] font-semibold text-slate-500">
                {showBde ? r.bdeName : (r.talkedOn || String(r.createdAt || '').slice(0, 10) || '—')}
              </p>
            </div>
            <span className="truncate">{r.mobile || '—'}</span>
            <div className="min-w-0">
              <p className="truncate">{r.company || '—'}</p>
              <p className="truncate text-[11.5px] font-medium text-slate-500">{r.requirement || '—'}</p>
            </div>
            <span className="truncate">{r.source || '—'}</span>
            <span><Pill tone={statusTone(r.status)}>{r.status || 'Interested'}</Pill></span>
            <span className="truncate">{r.nextFollowUp || '—'}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function DetailCard({ row, onClose }) {
  if (!row) return null
  const items = [
    ['BDE', row.bdeName], ['Lead', row.clientName], ['Mobile', row.mobile], ['Email', row.email],
    ['Company', row.company], ['City', row.city], ['Source', row.source],
    ['Requirement', row.requirement], ['Status', row.status],
    ['Baat hui', row.talkedOn], ['Next Follow-up', row.nextFollowUp], ['Summary', row.notes],
  ]
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        className="glass-strong depth-3 relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6"
      >
        <h3 className="text-[17px] font-extrabold tracking-tight text-slate-800">{row.clientName || 'Lead'}</h3>
        <p className="mb-4 text-[12.5px] font-medium text-slate-500">{row.bdeName} ne bheji hui details</p>
        <div className="space-y-2">
          {items.map(([k, v]) => (
            <div key={k} className="flex gap-3 border-b border-white/30 pb-2 text-[13px] last:border-0">
              <span className="w-36 shrink-0 font-bold text-slate-500">{k}</span>
              <span className="font-semibold text-slate-800">{v || '—'}</span>
            </div>
          ))}
        </div>
        <button onClick={onClose} className="mt-5 w-full rounded-2xl bg-slate-800 py-2.5 text-[13.5px] font-bold text-white">
          Close
        </button>
      </motion.div>
    </div>
  )
}

export default function BdeDesk() {
  const { toast } = useCrmUI()
  const { currentUser } = useAuth()
  const { rows: staff } = useCrmCollection('staff')
  const { rows, loading, add } = useCrmCollection('bde_leads')
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [openBde, setOpenBde] = useState(null)
  const [detail, setDetail] = useState(null)

  const role = String(currentUser?.role || '').toLowerCase()
  const isBoss = role === 'admin' || role === 'super-admin'
  const myStaff = useMemo(
    () => (staff || []).find((s) => samePerson(currentUser, s)),
    [staff, currentUser]
  )
  const isBde = String(myStaff?.role || '').toUpperCase() === 'BDE'

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = isBoss ? rows : rows.filter((r) => String(r.bdeId) === String(currentUser?.id))
    if (openBde) list = list.filter((r) => String(r.bdeId || r.bdeName) === String(openBde.key))
    if (q) {
      list = list.filter((r) =>
        `${r.clientName} ${r.mobile} ${r.company} ${r.city} ${r.requirement} ${r.status} ${r.bdeName}`
          .toLowerCase().includes(q))
    }
    return list
  }, [rows, search, isBoss, currentUser, openBde])

  /* Admin view — har BDE ka card, click pe uski entries */
  const byBde = useMemo(() => {
    const map = new Map()
    rows.forEach((r) => {
      const key = String(r.bdeId || r.bdeName || 'unknown')
      const cur = map.get(key) || { key, bdeName: r.bdeName || 'Unknown', total: 0, converted: 0, pending: 0, last: '' }
      cur.total += 1
      if (r.status === 'Converted') cur.converted += 1
      if (r.status === 'Follow-up' || r.status === 'Meeting Fixed') cur.pending += 1
      const d = String(r.talkedOn || r.createdAt || '')
      if (d > cur.last) cur.last = d
      map.set(key, cur)
    })
    return [...map.values()].sort((a, b) => b.total - a.total)
  }, [rows])

  const handleAdd = async (v) => {
    if (!String(v.clientName || '').trim()) return toast('Lead ka naam to daaliye', 'error')
    try {
      await add({
        ...v,
        status: v.status || 'Interested',
        talkedOn: v.talkedOn || today(),
        bdeId: currentUser?.id,
        bdeName: currentUser?.name || currentUser?.username || 'BDE',
      })
      setAddOpen(false)
      toast('Lead entry save ho gayi ✅', 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  return (
    <div className="mx-4 space-y-4 pb-10 sm:mx-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
        className="glass-strong glass-sheen depth-1 flex items-center gap-3 rounded-3xl p-5"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <Headset size={22} />
        </div>
        <div>
          <h2 className="text-[18px] font-extrabold tracking-tight text-slate-800">BDE Desk</h2>
          <p className="text-[12.5px] font-medium text-slate-500">
            {isBoss
              ? 'Har BDE ki bheji hui lead entries — naam pe click karke uski details dekhiye.'
              : 'Jis bhi lead se baat hui, uski entry yahan add kijiye.'}
          </p>
        </div>
      </motion.div>

      {isBoss && !openBde && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {byBde.length === 0 && (
            <div className="glass-strong rounded-3xl p-8 text-center text-[13.5px] font-semibold text-slate-500 sm:col-span-2 xl:col-span-3">
              {loading ? 'Load ho raha hai…' : 'Abhi kisi BDE ne entry nahi bheji.'}
            </div>
          )}
          {byBde.map((b) => (
            <motion.button
              key={b.key}
              whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}
              onClick={() => setOpenBde(b)}
              className="glass-strong glass-sheen depth-1 rounded-3xl p-5 text-left"
            >
              <Avatar name={b.bdeName} sub={`Last activity: ${b.last.slice(0, 10) || '—'}`} />
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Pill tone="sky">{b.total} leads</Pill>
                <Pill tone="emerald">{b.converted} converted</Pill>
                <Pill tone="amber">{b.pending} pending</Pill>
              </div>
            </motion.button>
          ))}
        </div>
      )}

      {(!isBoss || openBde) && (
        <>
          <Toolbar
            title={openBde ? `${openBde.bdeName} ki lead entries` : 'Meri lead entries'}
            note={isBoss ? undefined : 'Entry save hote hi admin aur super-admin ko aapke naam se dikh jayegi.'}
            search={search}
            setSearch={setSearch}
            placeholder="Lead, mobile, company…"
            addLabel="+ Add Lead Entry"
            onAdd={isBde && !openBde ? () => setAddOpen(true) : undefined}
          >
            {openBde && (
              <ActionBtn icon={ArrowLeft} label="Sab BDE" onClick={() => { setOpenBde(null); setSearch('') }} />
            )}
            {isBoss && (
              <ActionBtn icon={Download} label="Export" onClick={() => exportCSV(visible, EXPORT_COLS, 'bde-leads')} />
            )}
          </Toolbar>

          {!isBoss && !isBde ? (
            <div className="glass-strong rounded-3xl p-8 text-center text-[13.5px] font-semibold text-slate-500">
              Ye section sirf BDE role ke liye hai.
            </div>
          ) : (
            <EntryTable rows={visible} showBde={isBoss} onOpen={setDetail} />
          )}
        </>
      )}

      <DetailCard row={detail} onClose={() => setDetail(null)} />

      <FormModal
        open={addOpen}
        title="Nayi Lead Entry"
        subtitle="Jis lead se baat hui uski poori details"
        fields={FIELDS}
        initial={{ status: 'Interested', source: 'Cold Call', talkedOn: today() }}
        saveLabel="Save Entry"
        onSave={handleAdd}
        onClose={() => setAddOpen(false)}
      />
    </div>
  )
}
