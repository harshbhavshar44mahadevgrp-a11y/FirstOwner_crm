import { motion } from 'motion/react'
import { SlidersHorizontal } from 'lucide-react'
import { scopeAudience, scopePeriod } from '../data/mockData'

function ChipGroup({ options, value, onChange, groupId }) {
  return (
    <div className="glass flex items-center gap-1 rounded-2xl p-1">
      {options.map((opt) => {
        const active = value === opt
        return (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            className="relative rounded-xl px-4 py-1.5 text-[13px] font-bold transition-colors"
          >
            {active && (
              <motion.span
                layoutId={`chip-${groupId}`}
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-600 to-accent-500 shadow-md"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <span className={`relative z-10 ${active ? 'text-white' : 'text-slate-500'}`}>
              {opt}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default function ScopeBar({ audience, setAudience, period, setPeriod }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.05 }}
      className="glass-strong glass-sheen mx-6 flex flex-col gap-4 rounded-3xl p-5 md:flex-row md:items-center md:justify-between"
    >
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-md">
          <SlidersHorizontal size={18} />
        </div>
        <div>
          <h2 className="text-[17px] font-extrabold tracking-tight text-slate-800">
            Dashboard KPI Scope
          </h2>
          <p className="mt-0.5 max-w-2xl text-[12px] font-medium leading-relaxed text-slate-500">
            <span className="font-bold text-brand-600">{audience}</span> ·{' '}
            <span className="font-bold text-brand-600">{period}</span> · Leads by lead_date ·
            Payments by payment_date / paid_date fallback
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <ChipGroup
          options={scopeAudience}
          value={audience}
          onChange={setAudience}
          groupId="aud"
        />
        <ChipGroup
          options={scopePeriod}
          value={period}
          onChange={setPeriod}
          groupId="per"
        />
      </div>
    </motion.section>
  )
}
