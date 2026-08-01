/* ---- Lead pipeline stages (with colors) ---- */
export const STAGES = [
  { id: 'new',        label: 'New Lead',       accent: 'sky' },
  { id: 'contacted',  label: 'Contacted',      accent: 'indigo' },
  { id: 'followup',   label: 'Follow-up',      accent: 'amber' },
  { id: 'quotation',  label: 'Quotation Sent', accent: 'violet' },
  { id: 'negotiation',label: 'Negotiation',    accent: 'orange' },
  { id: 'confirmed',  label: 'Confirmed',      accent: 'emerald' },
  { id: 'lost',       label: 'Lost',           accent: 'rose' },
]

/* Single source of truth — data/services.js */
export { SERVICE_OPTIONS as SERVICES } from './services'

// Tech Team / Project Leads
export const EMPLOYEES = [
  'Super Admin',
]

export const STATUS_OPTIONS = ['Hot', 'Warm', 'Cold']

export const SOURCES = [
  'Website Inquiry',
  'LinkedIn Lead',
  'Upwork / Fiverr',
  'Cold Email',
  'Client Referral',
  'WhatsApp Business',
  'Direct Call',
]

/* Richer per-lead detail (used by the Lead Details modal) */
// Demo leads ke saath inka DETAILS bhi hata diya.
const DETAILS = {}

/* ---- Lead records ---- */
// CRM live hai — demo leads hata di. Asli leads registration form se
// aur manually Lead Master se aati hain.
const raw = []

/* Enrich each lead with detail fields + sensible defaults */
export const leads = raw.map((l) => ({
  registrationNo: '',
  startDate: '',
  deliveryMode: '',
  persons: '',
  packageTotal: 0,
  amount: 0,
  source: 'WhatsApp',
  followUpTime: '12:00:00',
  notes: '',
  customerId: 420 + l.id,
  assignedTo: l.leadBy,
  updatedBy: l.leadBy,
  ...l,
  ...(DETAILS[l.id] || {}),
}))
