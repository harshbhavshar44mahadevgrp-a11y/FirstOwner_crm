import { createContext, useContext, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react'

const Ctx = createContext(null)
export const useCrmUI = () => useContext(Ctx)

const TOAST_STYLE = {
  success: { icon: CheckCircle2, ring: 'text-emerald-600' },
  info:    { icon: Info,        ring: 'text-brand-600' },
  warn:    { icon: AlertTriangle, ring: 'text-amber-600' },
  error:   { icon: XCircle,     ring: 'text-rose-600' },
}

function ToastItem({ message, type }) {
  const s = TOAST_STYLE[type] || TOAST_STYLE.success
  const Icon = s.icon
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={`glass-strong depth-3 flex items-center gap-2.5 rounded-2xl px-5 py-3 text-[13px] font-bold shadow-2xl ${s.ring}`}
    >
      <Icon size={18} /> <span className="text-slate-800">{message}</span>
    </motion.div>
  )
}

export function CrmUIProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState(null)
  const exporterRef = useRef(null)
  const idRef = useRef(0)
  const resolveRef = useRef(null)

  const toast = useCallback((message, type = 'success') => {
    const id = ++idRef.current
    setToasts([{ id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000)
  }, [])

  const setExporter = useCallback((fn) => { exporterRef.current = fn }, [])
  const runExport = useCallback(() => {
    if (exporterRef.current) {
      const ok = exporterRef.current()
      toast(ok === false ? 'Export ke liye koi data nahi' : 'CSV download ho gaya', ok === false ? 'warn' : 'success')
    } else {
      toast('Is page par CSV export available nahi hai', 'info')
    }
  }, [toast])

  const confirm = useCallback((opts) => {
    return new Promise((resolve) => {
      resolveRef.current = resolve
      setConfirmState({
        title: 'Are you sure?',
        message: '',
        confirmLabel: 'Confirm',
        cancelLabel: 'Cancel',
        tone: 'rose',
        ...opts,
      })
    })
  }, [])

  const closeConfirm = (val) => {
    setConfirmState(null)
    resolveRef.current?.(val)
    resolveRef.current = null
  }

  const toneBtn = {
    rose: 'from-rose-500 to-red-500',
    brand: 'from-brand-600 to-accent-500',
    emerald: 'from-emerald-500 to-teal-500',
  }

  return (
    <Ctx.Provider value={{ toast, confirm, setExporter, runExport }}>
      {children}

      {/* Toast single fixed slot — stuck in one exact spot at bottom center */}
      <div className="pointer-events-none fixed bottom-8 left-1/2 z-[100] -translate-x-1/2 flex items-center justify-center">
        <AnimatePresence mode="wait">
          {toasts.map((t) => <ToastItem key={t.id} {...t} />)}
        </AnimatePresence>
      </div>

      {/* Confirm dialog */}
      <AnimatePresence>
        {confirmState && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] grid place-items-center p-4"
          >
            <div className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm" onClick={() => closeConfirm(false)} />
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              className="glass-strong depth-3 relative z-10 w-full max-w-sm rounded-3xl p-6"
            >
              <button onClick={() => closeConfirm(false)} className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-xl text-slate-400 hover:bg-slate-500/10 hover:text-slate-600 transition-colors">
                <X size={16} />
              </button>
              <div className={`mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${toneBtn[confirmState.tone] || toneBtn.rose} text-white shadow-lg`}>
                <AlertTriangle size={22} />
              </div>
              <h3 className="text-[17px] font-extrabold tracking-tight text-slate-800">{confirmState.title}</h3>
              {confirmState.message && <p className="mt-1.5 text-[13px] font-medium text-slate-500">{confirmState.message}</p>}
              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={() => closeConfirm(false)}
                  className="glass rounded-2xl px-5 py-2.5 text-[13px] font-bold text-slate-600 hover:text-slate-800 transition-colors"
                >
                  {confirmState.cancelLabel}
                </button>
                <motion.button
                  whileHover={{ y: -2, scale: 1.03 }} whileTap={{ scale: 0.95 }}
                  onClick={() => closeConfirm(true)}
                  className={`shine rounded-2xl bg-gradient-to-r ${toneBtn[confirmState.tone] || toneBtn.rose} px-6 py-2.5 text-[13px] font-bold text-white shadow-lg`}
                >
                  {confirmState.confirmLabel}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  )
}
