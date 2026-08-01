/* Indian-format currency & number helpers */

export function formatINR(value, decimals = 0) {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

export function compactINR(value) {
  if (value >= 10000000) return (value / 10000000).toFixed(2) + ' Cr'
  if (value >= 100000) return (value / 100000).toFixed(2) + ' L'
  if (value >= 1000) return (value / 1000).toFixed(1) + ' K'
  return String(value)
}

/* Accent palette: gradient + soft glow + icon tint per KPI accent key */
export const accentMap = {
  indigo:  { grad: 'from-indigo-500 to-violet-500',   glow: 'rgba(61,128,85,0.35)',  text: '#2c6241', soft: 'rgba(61,128,85,0.12)' },
  cyan:    { grad: 'from-cyan-500 to-sky-500',         glow: 'rgba(82,168,146,0.35)',   text: '#3e8977', soft: 'rgba(82,168,146,0.12)' },
  amber:   { grad: 'from-amber-500 to-orange-500',     glow: 'rgba(245,158,11,0.35)',  text: '#d97706', soft: 'rgba(245,158,11,0.12)' },
  emerald: { grad: 'from-emerald-500 to-teal-500',     glow: 'rgba(53,148,99,0.35)',  text: '#27794f', soft: 'rgba(53,148,99,0.12)' },
  rose:    { grad: 'from-rose-500 to-pink-500',         glow: 'rgba(244,63,94,0.35)',   text: '#e11d48', soft: 'rgba(244,63,94,0.12)' },
  violet:  { grad: 'from-violet-500 to-purple-500',     glow: 'rgba(179,154,99,0.35)',  text: '#96804d', soft: 'rgba(179,154,99,0.12)' },
  sky:     { grad: 'from-sky-500 to-blue-500',           glow: 'rgba(141,151,84,0.35)',  text: '#717941', soft: 'rgba(141,151,84,0.12)' },
  teal:    { grad: 'from-teal-500 to-emerald-500',       glow: 'rgba(52,141,124,0.35)',  text: '#267164', soft: 'rgba(52,141,124,0.12)' },
  fuchsia: { grad: 'from-fuchsia-500 to-pink-500',       glow: 'rgba(192,121,79,0.35)',  text: '#a06238', soft: 'rgba(192,121,79,0.12)' },
  orange:  { grad: 'from-orange-500 to-red-500',         glow: 'rgba(249,115,22,0.35)',  text: '#ea580c', soft: 'rgba(249,115,22,0.12)' },
  blue:    { grad: 'from-blue-500 to-indigo-500',        glow: 'rgba(47,109,96,0.35)',  text: '#24564c', soft: 'rgba(47,109,96,0.12)' },
  lime:    { grad: 'from-lime-500 to-green-500',         glow: 'rgba(132,204,22,0.35)',  text: '#65a30d', soft: 'rgba(132,204,22,0.12)' },
}
