import { motion } from 'motion/react'
import {
  Sparkles, Clock, FileText, Handshake, CreditCard, CheckCircle2, Star, Zap,
} from 'lucide-react'
import { JOURNEY_PLACEHOLDERS } from '../../data/whatsappAgent'

const ICONS = { Sparkles, Clock, FileText, Handshake, CreditCard, CheckCircle2, Star }
const COLORS = {
  sky:     { grad: 'from-sky-500 to-blue-500',       text: 'text-sky-600',     ring: 'rgba(141,151,84,0.3)' },
  amber:   { grad: 'from-amber-500 to-orange-500',   text: 'text-amber-600',   ring: 'rgba(245,158,11,0.3)' },
  violet:  { grad: 'from-violet-500 to-purple-500',  text: 'text-violet-600',  ring: 'rgba(179,154,99,0.3)' },
  orange:  { grad: 'from-orange-500 to-red-500',     text: 'text-orange-600',  ring: 'rgba(249,115,22,0.3)' },
  emerald: { grad: 'from-emerald-500 to-teal-500',   text: 'text-emerald-600', ring: 'rgba(53,148,99,0.3)' },
  green:   { grad: 'from-green-500 to-emerald-500',  text: 'text-green-600',   ring: 'rgba(53,148,99,0.3)' },
  fuchsia: { grad: 'from-fuchsia-500 to-purple-500', text: 'text-fuchsia-600', ring: 'rgba(192,121,79,0.3)' },
}

function MiniToggle({ on, onClick, disabled }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}>
      <motion.span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md"
        animate={{ left: on ? 22 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 32 }} />
    </button>
  )
}

export default function JourneyFlow({ stages, agentOn, onToggle, onEdit }) {
  return (
    <div className="space-y-3">
      <div className="glass rounded-2xl px-4 py-3 text-[12.5px] font-medium text-slate-600">
        <span className="font-bold text-slate-700">Automation flow:</span> jaise-jaise lead aage badhti hai, agent har stage par apne aap
        WhatsApp message bhejta hai — <span className="font-bold text-[#128c3e]">Lead → Follow-up → Quotation → Order → Post-Service</span>. Har message edit kar sakte ho.
      </div>

      <div className="relative space-y-3">
        {/* connecting line */}
        <div className="pointer-events-none absolute left-[27px] top-6 bottom-6 w-0.5 bg-gradient-to-b from-sky-300 via-violet-300 to-fuchsia-300 opacity-50" />

        {stages.map((s, i) => {
          const Icon = ICONS[s.icon] || Zap
          const c = COLORS[s.color] || COLORS.sky
          const live = agentOn && s.auto
          return (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className="relative flex gap-4"
            >
              {/* Node */}
              <div className="relative z-10 shrink-0">
                <div className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${c.grad} text-white shadow-lg ${live ? '' : 'opacity-50 grayscale'}`}
                  style={live ? { boxShadow: `0 8px 22px ${c.ring}` } : undefined}>
                  <Icon size={22} strokeWidth={2.1} />
                </div>
              </div>

              {/* Card */}
              <div className="glass-strong glass-sheen depth-1 flex-1 rounded-2xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-[14px] font-extrabold tracking-tight text-slate-800">{s.stage}</h4>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-400">
                      <Zap size={12} className={c.text} /> Trigger: {s.trigger}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-bold ${live ? 'text-emerald-600' : 'text-slate-400'}`}>{live ? 'Auto ON' : 'Auto OFF'}</span>
                    <MiniToggle on={s.auto} disabled={!agentOn} onClick={() => onToggle(s.id)} />
                  </div>
                </div>

                <div className="field mt-3 rounded-xl px-3 py-2.5">
                  <textarea
                    value={s.template}
                    onChange={(e) => onEdit(s.id, e.target.value)}
                    rows={2}
                    disabled={!agentOn}
                    className="w-full resize-none bg-transparent text-[12.5px] font-medium leading-relaxed text-slate-700 focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>

      {/* placeholders */}
      <div className="glass rounded-2xl px-4 py-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Placeholders (auto-filled per customer)</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {JOURNEY_PLACEHOLDERS.map((p) => (
            <span key={p} className="rounded-lg bg-[#25d366]/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#128c3e]">{p}</span>
          ))}
        </div>
      </div>
    </div>
  )
}
