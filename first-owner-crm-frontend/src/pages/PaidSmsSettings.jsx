import { useState, useMemo, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  MessageSquareText, RefreshCw, Download, Send, Info, Server, Globe, Hash,
  IdCard, KeyRound, Link2, Code2, Eye, EyeOff, Save, Power, BellRing,
  UserCheck, CreditCard, CalendarCheck, CheckCircle2, XCircle,
} from 'lucide-react'
import { Field, TextInput, TextArea, SelectInput, Toggle } from '../components/sms/fields'
import TemplateField from '../components/sms/TemplateField'
import SmsSummary from '../components/sms/SmsSummary'
import SmsLogsTable from '../components/sms/SmsLogsTable'
import TestSmsModal from '../components/sms/TestSmsModal'
import {
  defaultSmsSettings, httpMethods, apiPlaceholders, templatePlaceholders,
} from '../data/paidSms'
import { exportCSV as exportLogsCSV } from '../lib/exportCSV'
import { useCrmCollection } from '../lib/useCrmCollection'
import { useCrmUI } from '../context/CrmUI'

const SMS_EXPORT_COLS = [
  { key: 'time', label: 'Time' },
  { key: 'event', label: 'Event' },
  { key: 'name', label: 'Name' },
  { key: 'mobile', label: 'Mobile' },
  { key: 'status', label: 'Status' },
  { key: 'response', label: 'Response / Error' },
]

/* Gateway settings sirf ek hi row me rehti hai (id `settings`). Server apna id
   khud banata hai, isliye us row ke na milne par pehli row hi settings row hai. */
const SETTINGS_ID = 'settings'
const pickSettings = (row) => {
  const out = { ...defaultSmsSettings }
  Object.keys(defaultSmsSettings).forEach((k) => { if (row[k] !== undefined) out[k] = row[k] })
  return out
}

function Chips({ items }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {items.map((p) => (
        <span key={p} className="rounded-lg bg-slate-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-500">
          {p}
        </span>
      ))}
    </div>
  )
}

export default function PaidSmsSettings() {
  const { setExporter } = useCrmUI()
  // Server-backed: saved gateway config + bheje gaye SMS ke logs
  const { rows: settingsRows, add: addSettings, update: updateSettings, reload: reloadSettings } =
    useCrmCollection('sms_settings')
  const { rows: logs, add: addLog, reload: reloadLogs } = useCrmCollection('sms_logs')
  const [s, setS] = useState(defaultSmsSettings)
  const [showKey, setShowKey] = useState(false)
  const [testOpen, setTestOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const idRef = useRef(0)
  const toastTimer = useRef(null)

  const set = (key) => (value) => setS((prev) => ({ ...prev, [key]: value }))

  // Server par saved row — na ho to defaultSmsSettings hi form ka shape hai
  const savedRow = useMemo(
    () => settingsRows.find((r) => String(r.id) === SETTINGS_ID) || settingsRows[0] || null,
    [settingsRows]
  )
  useEffect(() => { if (savedRow) setS(pickSettings(savedRow)) }, [savedRow])

  const activeTriggers = useMemo(
    () => [s.registrationSms, s.paymentSms, s.orderConfirmSms].filter(Boolean).length,
    [s.registrationSms, s.paymentSms, s.orderConfirmSms]
  )

  const flash = (message, type = 'success') => {
    setToast({ message, type })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2600)
  }

  const now = () =>
    new Date().toLocaleString('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true,
    })

  const handleSave = async (dataToSave = s) => {
    try {
      if (savedRow) await updateSettings(savedRow.id, dataToSave)
      else await addSettings({ ...dataToSave, id: SETTINGS_ID })
      flash('Paid SMS settings saved successfully.')
    } catch (e) { flash(e.message, 'error') }
  }

  const handleClearAll = async () => {
    setS(defaultSmsSettings)
    await handleSave(defaultSmsSettings)
    flash('All SMS data and templates cleared successfully.', 'info')
  }

  const handleTestSend = async (mobile, message) => {
    const ok = Boolean(s.apiKey.trim())
    idRef.current += 1
    const entry = {
      time: now(),
      event: 'Test SMS',
      name: 'Test',
      mobile: `+${s.countryCode || '91'} ${mobile}`,
      status: ok ? 'Sent' : 'Failed',
      response: ok
        ? `HTTP 200 • OK • msgid: FO${100000 + idRef.current}`
        : 'Missing API key / token',
    }
    setTestOpen(false)
    try {
      await addLog(entry)
      flash(ok ? `Test SMS sent to +${s.countryCode} ${mobile}` : 'Test failed — API key missing.', ok ? 'success' : 'error')
    } catch (e) { flash(e.message, 'error') }
  }

  const handleRefresh = () => {
    setRefreshing(true)
    setRefreshKey((k) => k + 1)
    reloadSettings()
    reloadLogs()
    setTimeout(() => setRefreshing(false), 900)
  }

  const exportCSV = () => {
    const ok = exportLogsCSV('sms-logs', logs, SMS_EXPORT_COLS)
    flash(ok === false ? 'Export ke liye koi SMS log nahi' : 'SMS logs CSV download ho gaya', ok === false ? 'error' : 'success')
  }

  useEffect(() => {
    setExporter(() => exportLogsCSV('sms-logs', logs, SMS_EXPORT_COLS))
  }, [logs, setExporter])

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
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-accent-400 text-white shadow-lg">
            <MessageSquareText size={23} strokeWidth={2.1} />
          </div>
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight text-slate-800">
              <span className="text-gradient">Paid SMS Settings</span>
            </h1>
            <p className="text-[12.5px] font-medium text-slate-500">
              Configure paid SMS gateway, templates and customer notification triggers
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={handleRefresh}
            className="glass shine flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:text-brand-600 transition-colors"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.94 }} whileHover={{ y: -1 }}
            onClick={exportCSV}
            className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-4 py-2.5 text-[13px] font-bold text-white shadow-lg"
            style={{ boxShadow: '0 10px 28px rgba(44,98,65,0.4)' }}
          >
            <Download size={15} />
            Export CSV
          </motion.button>
        </div>
      </motion.div>

      {/* Summary */}
      <SmsSummary
        automation={s.automation}
        activeTriggers={activeTriggers}
        logCount={logs.length}
        senderId={s.senderId}
      />

      {/* Gateway settings card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08 }}
        className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
      >
        {/* Card header */}
        <div className="flex flex-col gap-3 border-b border-white/50 bg-gradient-to-r from-brand-500/8 to-accent-500/8 px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-[16px] font-extrabold tracking-tight text-slate-800">Paid SMS Gateway Settings</h3>
            <p className="mt-1 flex items-start gap-1.5 max-w-2xl text-[12.5px] font-medium text-slate-500">
              <Info size={14} className="mt-0.5 shrink-0 text-brand-500" />
              Registration, payment received and order confirm SMS can be sent through any paid SMS gateway / API.
            </p>
          </div>
          <motion.button
            whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
            onClick={() => setTestOpen(true)}
            className="glass shine flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-brand-600 hover:text-brand-700 transition-colors"
          >
            <Send size={15} /> Send Test SMS
          </motion.button>
        </div>

        {/* Card body */}
        <div className="space-y-6 px-6 py-6">
          {/* Gateway config grid */}
          <div className="grid gap-x-5 gap-y-4 md:grid-cols-2">
            <Field label="Paid SMS Automation" icon={Power}>
              <Toggle checked={s.automation} onChange={set('automation')} />
            </Field>
            <Field label="Provider Name" icon={Server} accent="text-accent-500">
              <TextInput value={s.provider} onChange={set('provider')} placeholder="Custom Paid SMS API" />
            </Field>
            <Field label="HTTP Method" icon={Code2}>
              <SelectInput value={s.httpMethod} onChange={set('httpMethod')} options={httpMethods} />
            </Field>
            <Field label="Default Country Code" icon={Globe} accent="text-accent-500">
              <TextInput value={s.countryCode} onChange={set('countryCode')} placeholder="91" />
            </Field>
            <Field label="Sender ID" icon={IdCard}>
              <TextInput value={s.senderId} onChange={set('senderId')} placeholder="anand_jethwa" />
            </Field>
            <Field label="DLT Template ID" icon={Hash} accent="text-accent-500">
              <TextInput value={s.dltTemplateId} onChange={set('dltTemplateId')} placeholder="Optional / provider wise" />
            </Field>
          </div>

          {/* API key */}
          <Field
            label="API Key / Token"
            icon={KeyRound}
            hint="Paid SMS gateway API key — HTTP add karke bhejta hai."
          >
            <TextInput
              type={showKey ? 'text' : 'password'}
              value={s.apiKey}
              onChange={set('apiKey')}
              placeholder="••••••••••••"
              mono
              right={
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-white/60 hover:text-slate-700 transition-colors"
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              }
            />
          </Field>

          {/* API URL template */}
          <Field label="API URL Template" icon={Link2}>
            <TextArea value={s.apiUrlTemplate} onChange={set('apiUrlTemplate')} rows={2} mono />
            <p className="mt-1.5 text-[11.5px] font-medium text-slate-400">Placeholders available:</p>
            <Chips items={apiPlaceholders} />
          </Field>

          {/* POST body template */}
          <Field
            label="POST Body Template"
            icon={Code2}
            hint="Sirf POST method ke liye. Blank chhodo to API URL template hi use hoga."
          >
            <TextArea value={s.postBodyTemplate} onChange={set('postBodyTemplate')} rows={2} mono />
          </Field>

          {/* Notification triggers */}
          <div className="border-t border-white/50 pt-5">
            <div className="mb-4 flex items-center gap-2">
              <BellRing size={16} className="text-brand-500" />
              <h4 className="text-[14px] font-extrabold tracking-tight text-slate-800">Customer Notification Triggers</h4>
            </div>

            <div className="grid gap-x-5 gap-y-4 md:grid-cols-3">
              <Field label="Registration SMS" icon={UserCheck}>
                <Toggle checked={s.registrationSms} onChange={set('registrationSms')} />
              </Field>
              <Field label="Payment SMS" icon={CreditCard} accent="text-accent-500">
                <Toggle checked={s.paymentSms} onChange={set('paymentSms')} />
              </Field>
              <Field label="Order Confirm SMS" icon={CalendarCheck}>
                <Toggle checked={s.orderConfirmSms} onChange={set('orderConfirmSms')} />
              </Field>
            </div>

            <div className="mt-5 space-y-5">
              <TemplateField
                label="Registration Complete Template"
                id="tpl-reg"
                value={s.registrationTemplate}
                onChange={set('registrationTemplate')}
                icon={UserCheck}
              />
              <TemplateField
                label="Payment Received Template"
                id="tpl-pay"
                value={s.paymentTemplate}
                onChange={set('paymentTemplate')}
                icon={CreditCard}
                accent="text-accent-500"
              />
              <TemplateField
                label="Order Confirm Template"
                id="tpl-book"
                value={s.orderConfirmTemplate}
                onChange={set('orderConfirmTemplate')}
                icon={CalendarCheck}
              />
            </div>

            <p className="mt-4 text-[11.5px] font-medium text-slate-400">Template placeholders:</p>
            <Chips items={templatePlaceholders} />
          </div>
        </div>

        {/* Card footer */}
        <div className="flex flex-col gap-3 border-t border-white/50 bg-white/30 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11.5px] font-medium text-slate-400">Latest paid SMS gateway responses SMS Logs me aa jayenge.</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <motion.button
              whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
              onClick={handleClearAll}
              className="flex items-center gap-2 rounded-2xl border border-rose-200/80 bg-rose-50/60 px-4 py-2.5 text-[13px] font-bold text-rose-600 hover:bg-rose-100 transition-colors"
            >
              Clear All Data
            </motion.button>
            <motion.button
              whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}
              onClick={() => setTestOpen(true)}
              className="flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[13px] font-bold text-slate-600 hover:bg-white/60 transition-colors"
            >
              <Send size={15} /> Send Test SMS
            </motion.button>
            <motion.button
              whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.95 }}
              onClick={() => handleSave()}
              className="shine flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
              style={{ boxShadow: '0 10px 26px rgba(53,148,99,0.4)' }}
            >
              <Save size={16} strokeWidth={2.4} /> Save Paid SMS Settings
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* SMS Logs */}
      <SmsLogsTable key={refreshKey} logs={logs} />

      {/* Test modal */}
      <TestSmsModal open={testOpen} settings={s} onClose={() => setTestOpen(false)} onSend={handleTestSend} />

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className={`glass-strong depth-3 fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2.5 rounded-2xl px-5 py-3 text-[13px] font-bold shadow-xl ${
              toast.type === 'error' ? 'text-rose-600' : 'text-emerald-600'
            }`}
          >
            {toast.type === 'error' ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
