import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { motion } from 'motion/react'
import { MessagesSquare, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/Auth'
import { useCrmUI } from '../context/CrmUI'
import { apiList, apiCreate, apiUpdate } from '../lib/crmApi'
import ChatContacts from '../components/chat/ChatContacts'
import ChatThread from '../components/chat/ChatThread'
import { sameId, stamp } from '../components/chat/chatUtils'

const POLL_MS = 10000

/*
 * Internal Chat — purane First Owner CRM wala one-to-one private chat.
 * Sirf CRM users ke beech; koi group chat / customer chat nahi.
 * "Realtime" ke liye 10 second ka simple polling hai (websocket nahi).
 */
export default function InternalChat() {
  const { users, currentUser } = useAuth()
  const { toast } = useCrmUI()
  const meId = currentUser?.id
  const meName = currentUser?.name || currentUser?.username || 'CRM User'

  const [messages, setMessages] = useState([])
  const [peerId, setPeerId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const markingRef = useRef(false)

  // Sirf apne se jude messages rakhte hain — baaki logon ki chat kabhi load na ho
  const load = useCallback(async (silent) => {
    if (!silent) setLoading(true)
    try {
      const rows = await apiList('chat_messages')
      setMessages(rows.filter((m) => sameId(m.fromUser, meId) || sameId(m.toUser, meId)))
      setError('')
    } catch (e) {
      setError(e.message || 'Chat load nahi ho paya.')
    }
    if (!silent) setLoading(false)
  }, [meId])

  useEffect(() => {
    if (!meId) return
    load()
    const t = setInterval(() => load(true), POLL_MS)
    return () => clearInterval(t)
  }, [meId, load])

  const sorted = useMemo(
    () => [...messages].sort((a, b) => stamp(a.createdAt) - stamp(b.createdAt)),
    [messages],
  )

  // Contacts = active CRM users (khud ko chhod kar) + last message aur unread
  const contacts = useMemo(() => {
    const list = (users || []).filter((u) => u.status === 'Active' && !sameId(u.id, meId))
    return list
      .map((u) => {
        const thread = sorted.filter((m) =>
          (sameId(m.fromUser, u.id) && sameId(m.toUser, meId)) ||
          (sameId(m.fromUser, meId) && sameId(m.toUser, u.id)))
        const last = thread[thread.length - 1] || null
        const unread = thread.filter((m) => sameId(m.fromUser, u.id) && !m.readAt).length
        return { ...u, last, unread, lastAt: last ? stamp(last.createdAt) : 0 }
      })
      .sort((a, b) => b.lastAt - a.lastAt || String(a.name || '').localeCompare(String(b.name || '')))
  }, [users, sorted, meId])

  const peer = useMemo(() => contacts.find((c) => sameId(c.id, peerId)) || null, [contacts, peerId])
  const thread = useMemo(() => {
    if (!peer) return []
    return sorted.filter((m) =>
      (sameId(m.fromUser, peer.id) && sameId(m.toUser, meId)) ||
      (sameId(m.fromUser, meId) && sameId(m.toUser, peer.id)))
  }, [sorted, peer, meId])

  const totalUnread = useMemo(() => contacts.reduce((s, c) => s + c.unread, 0), [contacts])

  // Thread khulte hi incoming messages ko read mark kar dete hain
  useEffect(() => {
    if (!peer || markingRef.current) return
    const pending = thread.filter((m) => sameId(m.fromUser, peer.id) && !m.readAt)
    if (!pending.length) return
    markingRef.current = true
    const at = new Date().toISOString()
    const ids = pending.map((m) => String(m.id))
    setMessages((l) => l.map((m) => (ids.includes(String(m.id)) ? { ...m, readAt: at } : m)))
    Promise.all(pending.map((m) => apiUpdate('chat_messages', m.id, { readAt: at })))
      .catch(() => { /* read-receipt fail hone par chat rukni nahi chahiye */ })
      .finally(() => { markingRef.current = false })
  }, [peer, thread])

  const send = useCallback(async (text) => {
    if (!peer || sending) return
    setSending(true)
    try {
      const row = await apiCreate('chat_messages', {
        fromUser: String(meId), fromName: meName,
        toUser: String(peer.id), toName: peer.name || peer.username || 'CRM User',
        text, readAt: '',
      })
      setMessages((l) => [...l, row])
    } catch (e) {
      toast(e.message || 'Message send nahi ho paya', 'error')
    }
    setSending(false)
  }, [peer, sending, meId, meName, toast])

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
        className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <MessagesSquare size={23} strokeWidth={2.1} />
            {totalUnread > 0 && (
              <span className="tnum absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-rose-500 px-1 text-[9.5px] font-extrabold text-white">
                {totalUnread}
              </span>
            )}
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              Internal <span className="text-gradient">Chat</span>
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Sirf CRM users ke beech one-to-one private chat — na group chat, na customer chat.
            </p>
          </div>
        </div>

        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={() => load()}
          className="glass shine flex items-center gap-2 self-start rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 transition-colors hover:text-brand-600"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Refresh
        </motion.button>
      </motion.div>

      {error && (
        <div className="rounded-2xl bg-rose-500/10 px-4 py-2.5 text-[12.5px] font-semibold text-rose-600">{error}</div>
      )}

      {/* Two-pane shell — purane CRM jaisa: left users, right conversation */}
      <div
        className="glass-strong glass-sheen depth-2 grid grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-[300px_1fr]"
        style={{ height: '580px' }}
      >
        <ChatContacts contacts={contacts} activeId={peerId} onSelect={setPeerId} meId={meId} />
        <ChatThread peer={peer} messages={thread} meId={meId} onSend={send} sending={sending} />
      </div>
    </motion.div>
  )
}
