import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, Send, Smartphone, MessageSquareText } from 'lucide-react'

export default function TestSmsModal({ open, settings, onClose, onSend }) {
  const [mobile, setMobile] = useState('')
  const [message, setMessage] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    if (open) {
      setMobile('')
      setMessage(`Test SMS from ${settings.senderId || 'First Owner CRM'} — paid SMS gateway is working. First Owner`)
      setErr('')
    }
  }, [open, settings.senderId])

  const submit = () => {
    const clean = mobile.replace(/\s+/g, '')
    if (!/^\d{7,13}$/.test(clean)) {
      setErr('Enter a valid mobile number (7–13 digits).')
      return
    }
    onSend(clean, message)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          />
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.94, rotateX: -8 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="glass-strong glass-sheen depth-3 relative z-10 w-full max-w-md overflow-hidden rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/50 bg-gradient-to-r from-brand-500/10 to-accent-500/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
                  <Send size={18} />
                </div>
                <div>
                  <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Send Test SMS</h3>
                  <p className="text-[12px] font-medium text-slate-500">Check your paid gateway setup</p>
                </div>
              </div>
              <motion.button
                whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.9 }}
                onClick={onClose}
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-500 hover:bg-white/60 hover:text-slate-800 transition-colors"
              >
                <X size={18} />
              </motion.button>
            </div>

            {/* Body */}
            <div className="space-y-4 px-6 py-5">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
                  <Smartphone size={13} className="text-brand-500" /> Mobile Number
                </label>
                <div className="field flex items-center gap-2 rounded-2xl px-3.5 py-2.5">
                  <span className="text-[13.5px] font-bold text-slate-400">+{settings.countryCode || '91'}</span>
                  <input
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="9876543210"
                    className="w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
                  <MessageSquareText size={13} className="text-accent-500" /> Message
                </label>
                <div className="field rounded-2xl px-3.5 py-2.5">
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full resize-none bg-transparent text-[13px] font-medium text-slate-700 focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-[11.5px] font-medium text-slate-400">{message.length} characters</p>
              </div>

              {err && (
                <motion.p
                  initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  className="rounded-xl bg-rose-500/10 px-3 py-2 text-[12.5px] font-semibold text-rose-600"
                >
                  {err}
                </motion.p>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-white/50 bg-white/30 px-6 py-4">
              <motion.button
                whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
                onClick={onClose}
                className="rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors"
              >
                Cancel
              </motion.button>
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
                onClick={submit}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
                style={{ boxShadow: '0 10px 26px rgba(44,98,65,0.4)' }}
              >
                <Send size={16} strokeWidth={2.4} />
                Send Test
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
