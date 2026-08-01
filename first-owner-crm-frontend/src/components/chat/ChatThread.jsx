import { useState, useRef, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Send, MessageSquareText, CheckCheck, Check, Lock } from 'lucide-react'
import { initials, gradFor, roleLabel, timeLabel, dayLabel, dayKey, sameId } from './chatUtils'

/* Messages ko date ke hisaab se group karke separator dikhate hain */
function groupByDay(messages) {
  const out = []
  let key = null
  messages.forEach((m) => {
    const k = dayKey(m.createdAt)
    if (k !== key) { key = k; out.push({ sep: true, id: `sep-${k}`, at: m.createdAt }) }
    out.push(m)
  })
  return out
}

/* Right pane — selected user ke saath ki private conversation */
export default function ChatThread({ peer, messages, meId, onSend, sending }) {
  const [text, setText] = useState('')
  const endRef = useRef(null)
  const rows = useMemo(() => groupByDay(messages), [messages])

  // Thread khulte hi ya naya message aate hi neeche scroll
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, peer?.id])

  // Peer badle to adhoora draft na chipke
  useEffect(() => { setText('') }, [peer?.id])

  const submit = () => {
    const t = text.trim()
    if (!t || sending) return
    setText('')
    onSend(t)
  }

  const onKeyDown = (e) => {
    // Enter = send, Shift+Enter = nayi line
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() }
  }

  if (!peer) {
    return (
      <div className="grid min-h-0 place-items-center px-8 py-16 text-center">
        <div>
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <MessageSquareText size={30} strokeWidth={2} />
          </div>
          <h3 className="text-[16px] font-extrabold tracking-tight text-slate-700">Koi user select karo</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] font-medium text-slate-500">
            Left side se kisi bhi active CRM user par click karo — uske saath ki purani private chat yahan khul jayegi.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-col">
      {/* Peer header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/60 bg-white/70 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <span className={`grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br ${gradFor(peer.name || peer.username)} text-[12px] font-extrabold text-white shadow-sm`}>
            {initials(peer.name || peer.username)}
          </span>
          <div>
            <p className="text-[13px] font-extrabold text-slate-800">{peer.name || peer.username}</p>
            <p className="text-[11px] font-semibold capitalize text-slate-400">{roleLabel(peer)} · Private user chat</p>
          </div>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-brand-500/12 px-3 py-1.5 text-[11px] font-bold text-brand-700 sm:flex">
          <Lock size={12} /> Sirf aap dono
        </span>
      </div>

      {/* Messages */}
      <div className="scroll-area min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <div className="grid h-full place-items-center px-6 text-center">
            <div>
              <MessageSquareText size={26} className="mx-auto mb-2 text-slate-300" />
              <p className="text-[13px] font-bold text-slate-500">Abhi tak koi message nahi</p>
              <p className="mt-1 text-[12px] font-medium text-slate-400">
                Chhota sa internal note bhej kar baat shuru karo.
              </p>
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {rows.map((m) => {
              if (m.sep) {
                return (
                  <div key={m.id} className="flex justify-center py-1.5">
                    <span className="glass rounded-full px-3 py-1 text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
                      {dayLabel(m.at)}
                    </span>
                  </div>
                )
              }
              const mine = sameId(m.fromUser, meId)
              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[76%] rounded-2xl px-3.5 py-2 text-[12.5px] font-medium shadow-sm ${
                    mine
                      ? 'rounded-br-md bg-gradient-to-br from-brand-500 to-accent-400 text-white'
                      : 'glass rounded-bl-md text-slate-800'
                  }`}>
                    <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                    <span className={`tnum mt-0.5 flex items-center justify-end gap-1 text-[9.5px] font-semibold ${mine ? 'text-white/75' : 'text-slate-400'}`}>
                      {timeLabel(m.createdAt)}
                      {mine && (m.readAt ? <CheckCheck size={11} /> : <Check size={11} />)}
                    </span>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-white/60 bg-white/70 px-3 py-2.5 backdrop-blur">
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder={`${peer.name || peer.username} ko message likho…`}
            className="scroll-area max-h-28 flex-1 resize-none rounded-2xl border border-slate-200/70 bg-white px-3.5 py-2.5 text-[13px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/35"
          />
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
            onClick={submit}
            disabled={!text.trim() || sending}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md disabled:opacity-45"
            style={{ boxShadow: '0 10px 22px rgba(61,128,85,0.35)' }}
          >
            <Send size={17} />
          </motion.button>
        </div>
        <p className="mt-1 pl-1 text-[10.5px] font-medium text-slate-400">
          Enter se send, Shift + Enter se nayi line. Ye chat sirf CRM users ke beech private hai.
        </p>
      </div>
    </div>
  )
}
