import { useState, useMemo } from 'react'
import { motion } from 'motion/react'
import {
  Bot, Power, RefreshCw, Workflow, MessagesSquare, Zap, Users, Send, CheckCircle2,
} from 'lucide-react'
import JourneyFlow from '../components/wa/JourneyFlow'
import LiveChats from '../components/wa/LiveChats'
import AutoReplies from '../components/wa/AutoReplies'
import { JOURNEY, CONVERSATIONS, KEYWORD_RULES, AGENT } from '../data/whatsappAgent'
import { useCrmUI } from '../context/CrmUI'
import { useCrmCollection } from '../lib/useCrmCollection'

const TABS = [
  { id: 'flow', label: 'Journey Automation', icon: Workflow },
  { id: 'chats', label: 'Live Chats', icon: MessagesSquare },
  { id: 'replies', label: 'Auto-Replies', icon: Zap },
]

export default function WhatsAppAgent() {
  const { toast } = useCrmUI()
  const [agentOn, setAgentOn] = useState(true)
  const [tab, setTab] = useState('flow')
  
  const { rows: journeyData, update: updateJourney } = useCrmCollection('whatsapp_journeys', JOURNEY, undefined, { seedIfEmpty: true })
  const { rows: chatsData, update: updateChat, add: addChat, remove: removeChat } = useCrmCollection('whatsapp_chats', CONVERSATIONS)
  const { rows: rulesData, update: updateRule, add: addRule, remove: removeRule } = useCrmCollection('whatsapp_rules', KEYWORD_RULES)

  const journey = Array.isArray(journeyData) ? journeyData : []
  const chats = Array.isArray(chatsData) ? chatsData : []
  const rules = Array.isArray(rulesData) ? rulesData : []

  const stats = useMemo(() => {
    const autoStages = journey.filter((s) => s.auto).length
    const sent = chats.reduce((s, c) => s + c.messages.filter((m) => m.from !== 'user').length, 0)
    const confirmed = chats.filter((c) => c.stage === 'Order Confirmed').length
    return { autoStages, total: journey.length, chats: chats.length, sent: sent + 214, conversions: confirmed + 33 }
  }, [journey, chats])

  const toggleStage = (id) => {
    const stage = journey.find(s => s.id === id)
    if (stage) updateJourney(id, { auto: !stage.auto })
  }
  const editStage = (id, template) => {
    updateJourney(id, { template })
  }

  const toggleAgent = () => {
    setAgentOn((v) => {
      toast(v ? 'WhatsApp Agent paused ⏸️' : 'WhatsApp Agent live — auto conversations ON 🤖', v ? 'warn' : 'success')
      return !v
    })
  }

  const cards = [
    { id: 'status', label: 'Agent Status', value: agentOn ? 'Live' : 'Paused', icon: Power, grad: agentOn ? 'from-[#25d366] to-emerald-500' : 'from-slate-400 to-slate-500', glow: agentOn ? 'rgba(37,211,102,0.32)' : 'rgba(110,109,98,0.25)' },
    { id: 'chats', label: 'Active Chats', value: stats.chats, icon: Users, grad: 'from-sky-500 to-blue-500', glow: 'rgba(141,151,84,0.3)' },
    { id: 'sent', label: 'Auto Messages Sent', value: stats.sent, icon: Send, grad: 'from-violet-500 to-purple-500', glow: 'rgba(179,154,99,0.3)' },
    { id: 'conv', label: 'Bot → Orders', value: stats.conversions, icon: CheckCircle2, grad: 'from-emerald-500 to-teal-500', glow: 'rgba(53,148,99,0.3)' },
  ]

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4 }} className="space-y-5 px-6 pb-12">
      {/* Heading */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#25d366] to-emerald-500 text-white shadow-lg">
            <Bot size={23} strokeWidth={2.1} />
            {agentOn && <span className="pulse-dot absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />}
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              WhatsApp <span className="text-gradient">Agent</span>
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Fully-automatic agent — {AGENT.name} · {AGENT.number} · har lead se order tak khud baat karta hai
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button whileTap={{ scale: 0.94 }} onClick={() => toast('Agent refreshed', 'info')}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors">
            <RefreshCw size={15} /> Refresh
          </motion.button>
          <motion.button whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }} onClick={toggleAgent}
            className={`shine flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13px] font-bold text-white shadow-lg ${agentOn ? 'bg-gradient-to-r from-[#25d366] to-emerald-500' : 'bg-gradient-to-r from-slate-400 to-slate-500'}`}
            style={{ boxShadow: agentOn ? '0 10px 26px rgba(37,211,102,0.4)' : '0 10px 26px rgba(110,109,98,0.3)' }}>
            <Power size={16} strokeWidth={2.4} /> Agent {agentOn ? 'ON' : 'OFF'}
          </motion.button>
        </div>
      </motion.div>

      {/* Stat cards */}
      <div className="scene grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c, i) => {
          const Icon = c.icon
          return (
            <motion.div key={c.id} initial={{ opacity: 0, y: 20, rotateX: -10 }} animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.5, delay: i * 0.06 }} whileHover={{ y: -5, z: 28 }} style={{ transformStyle: 'preserve-3d' }}
              className="glass shine glass-sheen depth-1 group relative overflow-hidden rounded-3xl p-4">
              <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl" style={{ background: c.glow }} />
              <div className="flex items-start justify-between">
                <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-slate-400">{c.label}</p>
                <div className={`grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br ${c.grad} text-white shadow-sm`}><Icon size={15} strokeWidth={2.2} /></div>
              </div>
              <div className="mt-2.5 text-[22px] font-extrabold leading-none tracking-tight text-slate-800">{c.value}</div>
            </motion.div>
          )
        })}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2.5">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <motion.button key={t.id} whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13.5px] font-bold transition-colors ${active ? 'bg-gradient-to-r from-[#25d366] to-emerald-500 text-white shadow-lg' : 'glass text-slate-600 hover:text-[#128c3e]'}`}
              style={active ? { boxShadow: '0 10px 26px rgba(37,211,102,0.4)' } : undefined}>
              <Icon size={16} /> {t.label}
            </motion.button>
          )
        })}
      </div>

      {/* Tab content (keyed wrapper — no freeze) */}
      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
        {tab === 'flow' ? (
          <JourneyFlow stages={journey} agentOn={agentOn} onToggle={toggleStage} onEdit={editStage} />
        ) : tab === 'chats' ? (
          <LiveChats chats={chats} updateChat={updateChat} addChat={addChat} removeChat={removeChat} agentOn={agentOn} rules={rules} />
        ) : (
          <AutoReplies rules={rules} updateRule={updateRule} addRule={addRule} removeRule={removeRule} />
        )}
      </motion.div>
    </motion.div>
  )
}
