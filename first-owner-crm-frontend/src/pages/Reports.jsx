import { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { FileBarChart2, Search, RefreshCw, Sparkles } from 'lucide-react'
import ReportTabs from '../components/reports/ReportTabs'
import ReportStats from '../components/reports/ReportStats'
import ReportFilters from '../components/reports/ReportFilters'
import ReportTable from '../components/reports/ReportTable'
import { getReport } from '../data/reports'
import { useCrmCollection } from '../lib/useCrmCollection'
import { exportCSV } from '../lib/exportCSV'
import { useCrmUI } from '../context/CrmUI'

/* Server ke apne fields — search me inhe count nahi karna */
const META_KEYS = new Set(['report', 'createdAt', 'updatedAt'])

/* Skeleton shown briefly while a report "loads" */
function TableSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="glass-strong glass-sheen depth-2 space-y-2.5 rounded-3xl p-4"
    >
      <div className="mb-2 h-10 w-full animate-pulse rounded-xl bg-white/50" />
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="h-14 w-full animate-pulse rounded-2xl bg-white/40"
          style={{ animationDelay: `${i * 90}ms` }}
        />
      ))}
    </motion.div>
  )
}

export default function Reports() {
  const { toast, setExporter } = useCrmUI()
  const [tab, setTab] = useState('participant')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({})
  const [shimmer, setShimmer] = useState(false)

  const report = useMemo(() => getReport(tab), [tab])

  // Rows server se — har report ka apna `report` field filter
  const { rows: fetched, loading: dataLoading } = useCrmCollection('reports', [], { report: tab })

  // Tab switch ke beech purane report ki rows na dikhein — active report hi rakho
  const serverRows = useMemo(() => fetched.filter((r) => r.report === tab), [fetched, tab])

  // Brief load shimmer on report switch (feels live, echoes old CRM)
  useEffect(() => {
    setSearch('')
    setFilters({})
    setShimmer(true)
    const t = setTimeout(() => setShimmer(false), 520)
    return () => clearTimeout(t)
  }, [tab])

  // Skeleton tab tak dikhe jab tak shimmer ya server fetch chal raha ho
  const loading = shimmer || dataLoading

  const stats = useMemo(() => report.stats(serverRows), [report, serverRows])

  const firstDateCol = useMemo(
    () => report.columns.find((c) => c.type === 'date')?.key,
    [report]
  )

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return serverRows.filter((row) => {
      // free-text search across all values (server ke meta fields chhod ke)
      if (q) {
        const hay = Object.entries(row)
          .filter(([k]) => !META_KEYS.has(k))
          .map(([, v]) => v)
          .join(' ')
        if (!hay.toLowerCase().includes(q)) return false
      }

      for (const [key, val] of Object.entries(filters)) {
        if (!val) continue
        if (key === 'fromDate' && firstDateCol) {
          if (row[firstDateCol] && row[firstDateCol] < val) return false
        } else if (key === 'toDate' && firstDateCol) {
          if (row[firstDateCol] && row[firstDateCol] > val) return false
        } else if (key === 'startDate') {
          if (row.startDate && row.startDate !== val) return false
        } else if (key in row) {
          if (String(row[key]) !== String(val)) return false
        }
      }
      return true
    })
  }, [serverRows, search, filters, firstDateCol])

  const exportCols = useMemo(
    () => report.columns.map((c) => ({ key: c.key, label: c.label })),
    [report]
  )

  const doExport = () => exportCSV(`first-owner-${report.id}-report`, rows, exportCols)

  useEffect(() => {
    setExporter(() => doExport())
  }, [rows, exportCols, setExporter]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleExport = () => {
    const ok = doExport()
    toast(ok === false ? 'Export ke liye koi data nahi' : `CSV download ho gaya • ${rows.length} rows`, ok === false ? 'warn' : 'success')
  }

  const handlePdf = () => {
    toast('Print dialog khul gaya — A4 PDF me save karein', 'info')
    setTimeout(() => window.print(), 150)
  }

  const handleApply = () => toast(`Filter applied • ${rows.length} of ${serverRows.length} records`, 'success')
  const handleReset = () => toast('Filters reset', 'info')

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 px-6 pb-12"
    >
      {/* Heading */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-wrap items-center justify-between gap-3 pt-1"
      >
        <div className="flex items-center gap-3">
          <motion.div
            whileHover={{ rotate: 8, scale: 1.05 }}
            className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg"
            style={{ boxShadow: '0 12px 28px rgba(44,98,65,0.4)' }}
          >
            <FileBarChart2 size={23} strokeWidth={2.1} />
          </motion.div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              Analytics &amp; <span className="text-gradient">Reports</span>
            </h1>
            <p className="text-[12px] font-medium text-slate-500">
              All operational reports — filters, A4 PDF & company header/footer in print.
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="glass shine flex items-center gap-2.5 rounded-2xl px-4 py-2.5 lg:min-w-[300px]">
          <Search size={17} className="text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${report.label}…`}
            className="w-full bg-transparent text-[13.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-[11px] font-bold text-brand-500 hover:text-brand-700"
            >
              Clear
            </button>
          )}
        </div>
      </motion.div>

      {/* Report tabs */}
      <ReportTabs active={tab} setActive={setTab} />

      {/* Live stats strip (re-animates per report) */}
      <AnimatePresence mode="wait">
        <motion.div key={report.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <ReportStats stats={stats} reportId={report.id} />
        </motion.div>
      </AnimatePresence>

      {/* Filters + actions */}
      <ReportFilters
        report={report}
        filters={filters}
        setFilters={setFilters}
        shown={rows.length}
        total={serverRows.length}
        onExport={handleExport}
        onPdf={handlePdf}
        onApply={handleApply}
        onReset={handleReset}
      />

      {/* Table / loading */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div key="loading" className="relative">
            <div className="mb-2 flex items-center gap-2 px-1 text-[12.5px] font-bold text-brand-600">
              <RefreshCw size={14} className="animate-spin" />
              Loading {report.label}…
            </div>
            <TableSkeleton />
          </motion.div>
        ) : (
          <motion.div key={`table-${report.id}`}>
            <ReportTable report={report} rows={rows} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footnote */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex items-center justify-center gap-1.5 pt-1 text-[11.5px] font-medium text-slate-400"
      >
        <Sparkles size={12} className="text-brand-400" />
        Every report exports to CSV and prints as an A4 PDF with First Owner company header & footer.
      </motion.p>
    </motion.div>
  )
}
