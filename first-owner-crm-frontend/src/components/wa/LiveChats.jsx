import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Send, Bot, UserRound, Search, CheckCheck } from 'lucide-react'
import { BOT_REPLIES } from '../../data/whatsappAgent'

const GRADS = ['from-indigo-500 to-violet-500', 'from-cyan-500 to-sky-500', 'from-emerald-500 to-teal-500', 'from-rose-500 to-pink-500', 'from-amber-500 to-orange-500']
const gradFor = (n = '?') => GRADS[(n.charCodeAt(0) || 0) % GRADS.length]
const now = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
let mid = 1000
let botIdx = 0

function TypingDots() {
  return (
    <div className="flex justify-end">
      <div className="flex items-center gap-1 rounded-2xl rounded-br-md bg-[#dcf8c6] px-3.5 py-2.5 shadow-sm">
        {[0, 1, 2].map((i) => (
          <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-emerald-600/70"
            animate={{ opacity: [0.3, 1, 0.3], y: [0, -2, 0] }} transition={{ repeat: Infinity, duration: 0.9, delay: i * 0.15 }} />
        ))}
      </div>
    </div>
  )
}

export default function LiveChats({ chats, setChats, agentOn, rules = [] }) {
  const [selectedId, setSelectedId] = useState(chats[0]?.id ?? null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [typingIn, setTypingIn] = useState(null)
  const endRef = useRef(null)

  const selected = chats.find((c) => c.id === selectedId) || null
  const filtered = chats.filter((c) => `${c.name} ${c.mobile} ${c.stage}`.toLowerCase().includes(q.trim().toLowerCase()))
  const botLive = agentOn && selected?.botOn

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [selected?.messages.length, selectedId, typingIn])

  const openChat = (id) => {
    setSelectedId(id)
    setChats((cs) => cs.map((c) => (c.id === id ? { ...c, unread: 0 } : c)))
  }

  const botReplyFor = (userText) => {
    const t = userText.toLowerCase()
    const rule = rules.find((r) => r.active && r.keyword.trim() && t.includes(r.keyword.trim().toLowerCase()))
    return rule ? rule.reply : BOT_REPLIES[botIdx++ % BOT_REPLIES.length]
  }

  const send = () => {
    const t = text.trim()
    if (!t || !selected) return
    setText('')
    const id = selectedId

    if (botLive) {
      // Simulate the customer's message → AutoBot replies (keyword-aware)
      setChats((cs) => cs.map((c) => (c.id === id ? { ...c, unread: 0, lastTime: 'now', messages: [...c.messages, { id: ++mid, from: 'user', text: t, time: now() }] } : c)))
      setTypingIn(id)
      const reply = botReplyFor(t)
      setTimeout(() => {
        setTypingIn(null)
        setChats((cs) => cs.map((c) => (c.id === id ? { ...c, messages: [...c.messages, { id: ++mid, from: 'bot', text: reply, time: now() }] } : c)))
      }, 1100)
    } else {
      // Bot off → you reply manually as the business
      setChats((cs) => cs.map((c) => (c.id === id ? { ...c, lastTime: 'now', messages: [...c.messages, { id: ++mid, from: 'agent', text: t, time: now() }] } : c)))
    }
  }

  const toggleBot = (id) => setChats((cs) => cs.map((c) => (c.id === id ? { ...c, botOn: !c.botOn } : c)))

  return (
    <div className="glass-strong glass-sheen depth-2 grid grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-[300px_1fr]" style={{ height: '560px' }}>
      {/* Conversation list */}
      <div className="flex flex-col border-b border-white/50 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2 border-b border-white/50 px-4 py-3">
          <Search size={15} className="text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats…"
            className="w-full bg-transparent text-[12.5px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none" />
        </div>
        <div className="scroll-area flex-1 overflow-y-auto p-1.5">
          {filtered.map((c) => (
            <button key={c.id} onClick={() => openChat(c.id)}
              className={`flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2.5 text-left transition-colors ${c.id === selectedId ? 'bg-[#25d366]/12' : 'hover:bg-white/60'}`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${gradFor(c.name)} text-[13px] font-bold text-white`}>{c.name.charAt(0)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-bold text-slate-800">{c.name}</span>
                  <span className="shrink-0 text-[10px] font-semibold text-slate-400">{c.lastTime}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11.5px] font-medium text-slate-500">{c.messages[c.messages.length - 1]?.text}</span>
                  {c.unread > 0 && <span className="grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-[#25d366] px-1 text-[9px] font-bold text-white">{c.unread}</span>}
                </span>
                <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${c.botOn ? 'bg-[#25d366]/15 text-[#128c3e]' : 'bg-slate-400/15 text-slate-500'}`}>
                  {c.botOn ? <Bot size={9} /> : <UserRound size={9} />} {c.stage}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Thread */}
      {selected ? (
        <div className="flex min-h-0 flex-col" style={{ background: 'linear-gradient(180deg, #eef7f0, #e6f2ea)' }}>
          {/* header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/60 bg-white/70 px-4 py-2.5 backdrop-blur">
            <div className="flex items-center gap-2.5">
              <span className={`grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br ${gradFor(selected.name)} text-[12px] font-bold text-white`}>{selected.name.charAt(0)}</span>
              <div>
                <p className="text-[13px] font-extrabold text-slate-800">{selected.name}</p>
                <p className="text-[11px] font-semibold text-slate-400">{selected.mobile} · {selected.stage}</p>
              </div>
            </div>
            <button onClick={() => toggleBot(selected.id)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors ${selected.botOn ? 'bg-[#25d366]/15 text-[#128c3e]' : 'bg-slate-400/15 text-slate-500'}`}>
              {selected.botOn ? <Bot size={13} /> : <UserRound size={13} />} {selected.botOn ? 'Bot Active' : 'Manual (Take over)'}
            </button>
          </div>

          {/* messages */}
          <div className="scroll-area min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3">
            <AnimatePresence initial={false}>
              {selected.messages.map((m) => {
                const out = m.from !== 'user'
                return (
                  <motion.div key={m.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                    className={`flex ${out ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-[12.5px] font-medium shadow-sm ${out ? 'rounded-br-md bg-[#dcf8c6] text-slate-800' : 'rounded-bl-md bg-white text-slate-800'}`}>
                      {m.from === 'bot' && <span className="mb-0.5 flex items-center gap-1 text-[9.5px] font-bold text-[#128c3e]"><Bot size={10} /> AutoBot</span>}
                      <p className="leading-relaxed">{m.text}</p>
                      <span className="mt-0.5 flex items-center justify-end gap-0.5 text-[9px] font-semibold text-slate-400">
                        {m.time} {out && <CheckCheck size={11} className="text-sky-500" />}
                      </span>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
            {typingIn === selectedId && <TypingDots />}
            <div ref={endRef} />
          </div>

          {/* composer */}
          <div className="shrink-0 border-t border-white/60 bg-white/70 px-3 py-2.5 backdrop-blur">
            <div className="flex items-center gap-2">
              <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()}
                placeholder={botLive ? 'Customer ki taraf se message type karo — AutoBot reply karega 🤖' : 'Manually reply as First Owner…'}
                className="flex-1 rounded-2xl border border-slate-200/70 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#25d366]/40" />
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.92 }} onClick={send}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#25d366] text-white shadow-md">
                <Send size={17} />
              </motion.button>
            </div>
            <p className="mt-1 pl-1 text-[10.5px] font-medium text-slate-400">
              {botLive ? 'Bot ON hai — aap customer message likho, bot khud jawab dega (keyword rules se).' : 'Bot OFF hai — aap khud reply kar rahe ho. Bot Active karo to automation chालu.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid place-items-center text-slate-400">Select a chat</div>
      )}
    </div>
  )
}
