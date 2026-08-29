import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Palette, RotateCcw, Check, Save, Eye, Users, Trash2, Sparkles,
} from 'lucide-react'
import Tilt3D from '../components/Tilt3D'
import ThemePreview from '../components/appearance/ThemePreview'
import { THEMES, DEFAULT_THEME } from '../data/appearance'

/* ---- brand/accent CSS vars we override to re-tint the live app ---- */
function shade(hex, amt) {
  const n = parseInt(hex.replace('#', ''), 16)
  const clamp = (v) => Math.max(0, Math.min(255, v))
  const r = clamp(((n >> 16) & 255) + amt)
  const g = clamp(((n >> 8) & 255) + amt)
  const b = clamp((n & 255) + amt)
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
}
const VARS = ['--color-brand-500', '--color-brand-600', '--color-brand-700', '--color-accent-400', '--color-accent-500']

export function applyToApp(colors, modeParam) {
  if (typeof document === 'undefined' || !colors) return
  const s = document.documentElement.style
  const { primary, highlight, sidebar, bg } = colors
  const mode = modeParam || (bg === '#0b1218' || bg === '#0f172a' ? 'dark' : 'light')

  if (primary) {
    s.setProperty('--color-brand-500', primary)
    s.setProperty('--color-brand-600', shade(primary, -18))
    s.setProperty('--color-brand-700', shade(primary, -32))
    s.setProperty('--color-indigo-500', primary)
    s.setProperty('--color-blue-500', primary)
  }
  if (highlight) {
    s.setProperty('--color-accent-400', highlight)
    s.setProperty('--color-accent-500', shade(highlight, -14))
    s.setProperty('--color-sky-500', highlight)
  }
  if (sidebar) {
    s.setProperty('--sidebar-bg', sidebar)
  }

  if (mode === 'dark') {
    document.documentElement.classList.add('dark')
    s.setProperty('--bg-1', bg || '#0b1218')
    s.setProperty('--bg-2', '#0f1922')
    s.setProperty('--bg-3', '#15222e')
    s.setProperty('--glass-bg', 'rgba(15, 25, 34, 0.90)')
    s.setProperty('--glass-bg-strong', 'rgba(21, 34, 46, 0.96)')
    s.setProperty('--glass-border', 'rgba(255, 255, 255, 0.12)')
    s.setProperty('--text-strong', '#f1f5f9')
    s.setProperty('--text-muted', '#cbd5e1')
  } else {
    document.documentElement.classList.remove('dark')
    s.setProperty('--bg-1', bg || '#d4e6f7')
    s.setProperty('--bg-2', '#b2d4f2')
    s.setProperty('--bg-3', '#90c2ed')
    s.setProperty('--glass-bg', 'rgba(255, 255, 255, 0.90)')
    s.setProperty('--glass-bg-strong', 'rgba(255, 255, 255, 0.97)')
    s.setProperty('--glass-border', 'rgba(45, 103, 149, 0.16)')
    s.setProperty('--text-strong', '#122434')
    s.setProperty('--text-muted', '#3d546a')
  }
}

export function applyStoredTheme() {
  try {
    const raw = localStorage.getItem('first-owner-crm-appearance')
    if (raw) {
      const data = JSON.parse(raw)
      if (data && data.colors) {
        const bgVal = String(data.colors.bg || '').toLowerCase()
        if (bgVal === '#f2f6fa' || bgVal === '#f8fafc' || bgVal === '#f5f3ff' || bgVal === '#e0ebf5' || bgVal === '') {
          data.colors.bg = '#d4e6f7';
          try { localStorage.setItem('first-owner-crm-appearance', JSON.stringify(data)) } catch {}
        }
        applyToApp(data.colors, data.mode)
      }
    }
  } catch {}
}

function restoreApp() {
  const s = document.documentElement.style
  VARS.forEach((v) => s.removeProperty(v))
  s.removeProperty('--sidebar-bg')
  document.documentElement.classList.remove('dark')
  try { localStorage.removeItem('first-owner-crm-appearance') } catch {}
}

const themeOf = (id) => THEMES.find((t) => t.id === id) || THEMES[0]

/* Diagonal split swatch for each theme card */
function ThemeIcon({ sidebar, primary, active }) {
  return (
    <div
      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl shadow-sm ring-1 ring-black/5"
      style={{ background: `linear-gradient(135deg, ${sidebar} 0 50%, ${primary} 50% 100%)` }}
    >
      {active && <Check size={16} className="text-white drop-shadow" strokeWidth={3} />}
    </div>
  )
}

function ColorRow({ label, value, onChange }) {
  return (
    <div className="field flex items-center justify-between rounded-2xl px-4 py-3.5">
      <span className="text-[13px] font-bold text-slate-700">{label}</span>
      <label className="relative h-7 w-9 cursor-pointer overflow-hidden rounded-lg ring-1 ring-black/10 shadow-sm">
        <span className="block h-full w-full" style={{ background: value }} />
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  )
}

export default function Appearance() {
  const [selected, setSelected] = useState(() => {
    try {
      const saved = localStorage.getItem('first-owner-crm-appearance')
      if (saved) { const d = JSON.parse(saved); if (d.selected) return d.selected }
    } catch {}
    return DEFAULT_THEME
  })
  const [colors, setColors] = useState(() => {
    try {
      const saved = localStorage.getItem('first-owner-crm-appearance')
      if (saved) { const d = JSON.parse(saved); if (d.colors) return d.colors }
    } catch {}
    const t = themeOf(DEFAULT_THEME)
    return { primary: t.primary, highlight: t.highlight, sidebar: t.sidebar, bg: t.bg }
  })
  const [compact, setCompact] = useState(false)
  const [toast, setToast] = useState(null)

  const mode = themeOf(selected).mode
  const flash = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2000) }

  const pickTheme = (id) => {
    const t = themeOf(id)
    setSelected(id)
    const newColors = { primary: t.primary, highlight: t.highlight, sidebar: t.sidebar, bg: t.bg }
    setColors(newColors)
    applyToApp(newColors, t.mode)
  }
  const setColor = (key) => (val) => {
    setColors((c) => {
      const next = { ...c, [key]: val }
      applyToApp(next, mode)
      return next
    })
  }

  const resetDefault = () => {
    pickTheme(DEFAULT_THEME)
    setCompact(false)
    restoreApp()
    flash('Reset to default')
  }
  const preview = () => { applyToApp(colors, mode); flash('Previewing on live CRM') }
  const save = () => {
    applyToApp(colors, mode)
    try { localStorage.setItem('first-owner-crm-appearance', JSON.stringify({ selected, colors, mode })) } catch {}
    flash('Appearance saved for your login ✅')
  }
  const setCompanyDefault = () => {
    applyToApp(colors, mode)
    try { localStorage.setItem('first-owner-crm-appearance', JSON.stringify({ selected, colors, mode })) } catch {}
    flash('Set as company default for all users ✅')
  }
  const clearCompany = () => { restoreApp(); flash('Company default cleared') }

  const dirtyBadge = useMemo(() => themeOf(selected).name, [selected])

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
        className="flex items-center gap-3 pt-1"
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
          <Palette size={23} strokeWidth={2.1} />
        </div>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
            Appearance <span className="text-gradient">Settings</span>
          </h1>
          <p className="text-[12.5px] font-medium text-slate-500">
            Choose CRM theme, colors and compact view for your own login
          </p>
        </div>
      </motion.div>

      {/* Main frame */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.05 }}
        className="glass-strong glass-sheen depth-2 rounded-3xl p-5 sm:p-6"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">CRM Appearance Settings</h3>
            <p className="mt-1 text-[12.5px] font-medium text-slate-500">
              Change CRM look for your own login. No data, fields, permissions or backend logic will change.
            </p>
          </div>
          <motion.button
            whileHover={{ y: -2, scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={resetDefault}
            className="glass flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
          >
            <RotateCcw size={15} /> Reset Default
          </motion.button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_minmax(320px,380px)]">
          {/* LEFT: controls */}
          <div className="space-y-6">
            {/* Theme selection */}
            <div>
              <h4 className="mb-3 text-[13px] font-extrabold uppercase tracking-wide text-slate-700">Normal Theme Selection</h4>
              <div className="scene grid grid-cols-1 gap-3 sm:grid-cols-2">
                {THEMES.map((t, i) => {
                  const active = selected === t.id
                  return (
                    <motion.button
                      key={t.id}
                      onClick={() => pickTheme(t.id)}
                      initial={{ opacity: 0, y: 16, rotateX: -12 }}
                      animate={{ opacity: 1, y: 0, rotateX: 0 }}
                      transition={{ delay: 0.04 + i * 0.04, duration: 0.4 }}
                      whileHover={{ y: -3, z: 18 }}
                      whileTap={{ scale: 0.98 }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className={`group relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors ${
                        active
                          ? 'border-brand-500 bg-brand-500/[0.06] shadow-[0_14px_34px_rgba(44,98,65,0.16)]'
                          : 'border-transparent bg-white/50 hover:bg-white/80'
                      }`}
                    >
                      <ThemeIcon sidebar={t.sidebar} primary={t.primary} active={active} />
                      <div className="min-w-0">
                        <p className="text-[14px] font-extrabold text-slate-800">{t.name}</p>
                        <p className="mt-1 text-[11.5px] font-semibold leading-snug text-slate-500">{t.desc}</p>
                      </div>
                      {active && (
                        <motion.span
                          layoutId="theme-selected"
                          className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-accent-500 text-white shadow"
                          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        >
                          <Check size={12} strokeWidth={3} />
                        </motion.span>
                      )}
                    </motion.button>
                  )
                })}
              </div>
            </div>

            {/* Custom colors */}
            <div>
              <h4 className="mb-3 text-[13px] font-extrabold uppercase tracking-wide text-slate-700">Custom Colors</h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ColorRow label="Primary Button" value={colors.primary}   onChange={setColor('primary')} />
                <ColorRow label="Highlight Color" value={colors.highlight} onChange={setColor('highlight')} />
                <ColorRow label="Sidebar Color"  value={colors.sidebar}   onChange={setColor('sidebar')} />
                <ColorRow label="CRM Background"  value={colors.bg}        onChange={setColor('bg')} />
              </div>
            </div>

            {/* Compact toggle */}
            <button
              onClick={() => setCompact((v) => !v)}
              className="flex w-full items-center gap-3 rounded-2xl border border-sky-200/70 bg-sky-50/60 px-4 py-3.5 text-left transition-colors hover:bg-sky-50"
            >
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition-colors ${
                  compact ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-white'
                }`}
              >
                {compact && <Check size={13} strokeWidth={3} />}
              </span>
              <span className="text-[13px] font-bold text-slate-700">Compact CRM spacing for more data on screen</span>
            </button>

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.96 }}
                onClick={save}
                className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13.5px] font-bold text-white shadow-lg"
                style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
              >
                <Save size={16} /> Save Appearance
              </motion.button>
              <motion.button
                whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                onClick={preview}
                className="glass flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
              >
                <Eye size={16} /> Preview Now
              </motion.button>
              <motion.button
                whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                onClick={setCompanyDefault}
                className="glass flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13.5px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
              >
                <Users size={16} /> Set As Default For All Users
              </motion.button>
              <motion.button
                whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }}
                onClick={clearCompany}
                className="glass flex items-center gap-2 rounded-2xl px-5 py-2.5 text-[13.5px] font-bold text-slate-600 hover:text-rose-500 transition-colors"
              >
                <Trash2 size={16} /> Clear Company Default
              </motion.button>
            </div>
          </div>

          {/* RIGHT: live preview */}
          <div className="xl:sticky xl:top-4 xl:self-start">
            <Tilt3D max={5} lift={10} className="scene rounded-3xl">
              <div className="glass glass-sheen depth-1 rounded-3xl p-3">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selected + compact}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <ThemePreview colors={colors} mode={mode} compact={compact} />
                  </motion.div>
                </AnimatePresence>
                <div className="flex items-center justify-between px-2 pb-1 pt-3">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    <Sparkles size={13} className="text-brand-500" /> Live Preview
                  </span>
                  <span className="rounded-full bg-brand-500/12 px-2.5 py-1 text-[11px] font-bold text-brand-700">{dirtyBadge}</span>
                </div>
              </div>
            </Tilt3D>
          </div>
        </div>
      </motion.div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2"
          >
            <div className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-3 text-[13.5px] font-bold text-white shadow-2xl">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-white/25"><Check size={14} strokeWidth={3} /></span>
              {toast}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
