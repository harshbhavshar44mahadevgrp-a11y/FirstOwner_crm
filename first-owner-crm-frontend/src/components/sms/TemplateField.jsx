import { motion } from 'motion/react'
import { Sparkles } from 'lucide-react'
import { Field, TextArea } from './fields'
import { fillTemplate, sampleValues } from '../../data/paidSms'

export default function TemplateField({ label, value, onChange, id, icon, accent }) {
  const preview = fillTemplate(value, sampleValues)
  return (
    <Field label={label} htmlFor={id} icon={icon} accent={accent}>
      <TextArea id={id} value={value} onChange={onChange} rows={2} placeholder="Message template…" />
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-2 flex items-start gap-2 rounded-xl bg-brand-500/8 px-3 py-2"
      >
        <Sparkles size={14} className="mt-0.5 shrink-0 text-brand-500" />
        <p className="text-[12px] font-medium text-slate-600">
          <span className="font-bold text-brand-600">Preview: </span>
          {preview || <span className="text-slate-400">—</span>}
        </p>
      </motion.div>
    </Field>
  )
}
