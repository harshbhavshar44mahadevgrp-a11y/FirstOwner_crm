import { motion } from 'motion/react'

/* Relative luminance → is this colour dark? */
function isDark(hex) {
  const n = parseInt(hex.replace('#', ''), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.55
}

export default function ThemePreview({ colors, mode, compact }) {
  const { sidebar, primary, highlight, bg } = colors
  const dark = mode === 'dark'
  const panel = dark ? '#2b2a23' : '#ffffff'
  const text = dark ? '#f2f0e8' : '#1a1a15'
  const muted = dark ? '#a5a294' : '#a5a294'
  const line = dark ? 'rgba(255,255,255,0.08)' : 'rgba(26,26,21,0.06)'
  const sideDark = isDark(sidebar)
  const tick = sideDark ? 'rgba(255,255,255,0.22)' : 'rgba(26,26,21,0.14)'
  const gap = compact ? 6 : 10
  const pad = compact ? 8 : 12

  const card = (h, extra = {}) => (
    <div style={{ background: panel, border: `1px solid ${line}`, height: h, borderRadius: 12, ...extra }} />
  )

  return (
    <div
      className="scene overflow-hidden rounded-2xl"
      style={{ background: bg, padding: pad, display: 'flex', gap, transition: 'all .35s ease' }}
    >
      {/* Mini sidebar */}
      <div
        style={{ background: sidebar, borderRadius: 12, padding: 8, width: 44, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}
      >
        <motion.div
          layout
          style={{ background: primary, height: 24, width: 24, borderRadius: 8, boxShadow: `0 6px 16px ${primary}66` }}
        />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ background: i === 0 ? highlight : tick, height: 6, width: 22, borderRadius: 999 }} />
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap }}>
        {/* Topbar */}
        {card(28)}
        {/* Stat cards */}
        <div style={{ display: 'flex', gap }}>
          {card(compact ? 34 : 42, { flex: 1 })}
          {card(compact ? 34 : 42, { flex: 1 })}
          {card(compact ? 34 : 42, { flex: 1 })}
        </div>
        {/* Feature card */}
        <div style={{ background: panel, border: `1px solid ${line}`, borderRadius: 12, padding: pad + 2 }}>
          <p style={{ color: text, fontSize: 13, fontWeight: 800, margin: 0 }}>First Owner CRM</p>
          <p style={{ color: muted, fontSize: 10.5, fontWeight: 500, margin: '4px 0 0' }}>
            Theme preview: cards, buttons, table and menu colors.
          </p>
          <motion.button
            layout
            whileHover={{ y: -1 }}
            style={{
              marginTop: 10, background: primary, color: '#fff', border: 'none', cursor: 'pointer',
              padding: '7px 12px', borderRadius: 9, fontSize: 11.5, fontWeight: 800,
              boxShadow: `0 8px 18px ${primary}55`,
            }}
          >
            Sample Button
          </motion.button>
        </div>
        {/* Mini table rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 4 : 7 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                background: panel, border: `1px solid ${line}`, height: compact ? 16 : 20, borderRadius: 8,
                borderLeft: `3px solid ${highlight}`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
