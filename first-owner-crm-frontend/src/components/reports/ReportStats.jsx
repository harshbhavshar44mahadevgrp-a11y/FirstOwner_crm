import { motion } from 'motion/react'
import CountUp from '../CountUp'
import Tilt3D from '../Tilt3D'
import { accentMap } from '../../lib/format'

function StatCard({ stat, index }) {
  const a = accentMap[stat.accent] || accentMap.indigo
  const Icon = stat.icon
  return (
    <Tilt3D max={9} lift={16} className="scene-near rounded-3xl">
      <motion.div
        initial={{ opacity: 0, y: 22, rotateX: -10 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 0.5, delay: 0.05 + index * 0.07, ease: [0.16, 1, 0.3, 1] }}
        className="glass-strong glass-sheen shine depth-2 relative overflow-hidden rounded-3xl p-4"
      >
        {/* soft accent glow blob */}
        <div
          className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-60 blur-2xl"
          style={{ background: a.glow }}
        />
        <div className="accent-bar mb-3.5" style={{ background: `linear-gradient(90deg, ${a.text}, var(--color-accent-400))` }} />

        <div className="relative flex items-start justify-between" style={{ transform: 'translateZ(30px)' }}>
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-1.5 text-[24px] font-extrabold leading-none tracking-tight text-slate-800 tnum">
              <CountUp value={stat.value} prefix={stat.prefix || ''} />
            </p>
          </div>
          <div
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${a.grad} text-white shadow-lg`}
            style={{ boxShadow: `0 10px 24px ${a.glow}` }}
          >
            <Icon size={19} strokeWidth={2.2} />
          </div>
        </div>
      </motion.div>
    </Tilt3D>
  )
}

export default function ReportStats({ stats, reportId }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {stats.map((stat, i) => (
        <StatCard key={`${reportId}-${stat.label}`} stat={stat} index={i} />
      ))}
    </div>
  )
}
