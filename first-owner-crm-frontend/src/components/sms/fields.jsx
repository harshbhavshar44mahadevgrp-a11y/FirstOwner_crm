import { motion } from 'motion/react'
import Select from '../ui/Select'

/* Labeled field wrapper: label on top, optional hint below */
export function Field({ label, hint, htmlFor, children, className = '', accent = 'text-brand-500', icon: Icon }) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wide text-slate-500"
      >
        {Icon && <Icon size={13} className={accent} />}
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[11.5px] font-medium text-slate-400">{hint}</p>}
    </div>
  )
}

/* Glass text / password input */
export function TextInput({ value, onChange, placeholder, id, type = 'text', mono = false, right = null, disabled = false, inputMode }) {
  return (
    <div className={`field flex items-center gap-2 rounded-2xl px-3.5 py-2.5 ${disabled ? 'opacity-70' : ''}`}>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className={`w-full bg-transparent text-[13.5px] font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:text-slate-500 ${mono ? 'font-mono text-[12.5px]' : ''}`}
      />
      {right}
    </div>
  )
}

/* Glass textarea */
export function TextArea({ value, onChange, placeholder, id, rows = 2, mono = false, disabled = false }) {
  return (
    <div className={`field rounded-2xl px-3.5 py-2.5 ${disabled ? 'opacity-70' : ''}`}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className={`w-full resize-none bg-transparent text-[13px] font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:text-slate-500 ${mono ? 'font-mono text-[12px] leading-relaxed' : ''}`}
      />
    </div>
  )
}

/* Glass select — shared custom dropdown (native <select> ki jagah) */
export function SelectInput({ value, onChange, options, id, disabled = false }) {
  return (
    <Select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.value)}
      options={(options || []).map((o) => ({ value: o.value ?? o, label: o.label ?? o }))}
      ariaLabel={id}
      className={`field rounded-2xl px-3.5 py-2.5 text-[13.5px] font-semibold text-slate-700 ${disabled ? 'opacity-70' : ''}`}
    />
  )
}

/* Animated on/off toggle with status label */
export function Toggle({ checked, onChange, onLabel = 'Enabled', offLabel = 'Disabled' }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 transition-colors ${
        checked ? 'border-emerald-400/50 bg-emerald-500/10' : 'border-slate-300/60 bg-white/40'
      }`}
    >
      <span className={`flex items-center gap-2 text-[13px] font-bold ${checked ? 'text-emerald-600' : 'text-slate-500'}`}>
        <span className={`h-2 w-2 rounded-full ${checked ? 'bg-emerald-500' : 'bg-slate-400'}`} />
        {checked ? onLabel : offLabel}
      </span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-slate-300'}`}>
        <motion.span
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md"
          animate={{ left: checked ? 22 : 2 }}
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        />
      </span>
    </motion.button>
  )
}
