import { currentUser } from './mockData'

/* ----- Quotation status options ----- */
export const QUOTATION_STATUS = ['Draft', 'Sent', 'Approved', 'Rejected', 'Expired']

/* ----- Shared defaults ----- */
const DEFAULT_EXCLUSIONS = [
  'Third-party costs — domain, hosting, paid plugins, stock media and ad spend',
  'Content writing / product data entry unless specified',
  'Anything not mentioned in the inclusions / scope of work',
  'Post-warranty maintenance and new feature requests',
  'Taxes and payment-gateway charges (billed at actuals)',
]

const DEFAULT_TERMS = [
  'Client must share correct company details, brand assets and a single point of contact before kickoff.',
  'Scope of work is fixed as per this quotation; any addition will be quoted separately as a change request.',
  'Revisions are limited to the number mentioned in the inclusions.',
  'Delivery timeline starts from the date of advance payment and receipt of all required content.',
  'Advance payment is required to confirm the project; the balance must be cleared before final delivery / handover.',
  'Cancellation charges apply as per company policy. Work already completed is non-refundable.',
]

/* ----- Per-service package presets ----- */
export const SERVICE_PRESETS = {
  'Website Development (Static / AI / Elite)': {
    perPerson: 24999,
    duration: '3–4 Weeks',
    inclusions: [
      'Custom responsive design (mobile + desktop)',
      'Up to 8 pages with contact / inquiry form',
      'On-page SEO setup and Google Analytics integration',
      'WhatsApp + email lead notification',
      '1 year of basic bug-fix support',
      '2 rounds of design revisions',
    ],
    exclusions: DEFAULT_EXCLUSIONS,
    terms: DEFAULT_TERMS,
  },
  'Video Editing — Monthly Retainer': {
    perPerson: 14999,
    duration: 'Monthly',
    inclusions: [
      '20 short-form reels / shorts per month',
      '4 long-form YouTube edits per month',
      'Thumbnails, captions and motion graphics',
      'Licensed background music and sound design',
      '2 rounds of revisions per video',
    ],
    exclusions: DEFAULT_EXCLUSIONS,
    terms: DEFAULT_TERMS,
  },
  'Meta Ads Setup & Campaign Management': {
    perPerson: 17999,
    duration: 'Monthly',
    inclusions: [
      'Business Manager, pixel and conversion API setup',
      'Audience research and campaign structure',
      'Up to 6 ad creatives + copy per month',
      'Weekly optimisation and lead-quality review',
      'Monthly performance report',
    ],
    exclusions: DEFAULT_EXCLUSIONS,
    terms: DEFAULT_TERMS,
  },
  'Custom CRM System (Basic / Pro / Enterprise)': {
    perPerson: 74999,
    duration: '6–8 Weeks',
    inclusions: [
      'Requirement study and module planning',
      'Role-based login with admin / staff access control',
      'Lead, client, invoice and payment modules',
      'Reports, CSV export and dashboard',
      'Deployment + 3 months of post-launch support',
    ],
    exclusions: DEFAULT_EXCLUSIONS,
    terms: DEFAULT_TERMS,
  },
}

export const FALLBACK_PRESET = {
  perPerson: 19999,
  duration: '2–4 Weeks',
  inclusions: [
    'Requirement discussion and scope finalisation',
    'Dedicated project manager and progress updates',
    'Delivery of all source files / assets',
    '2 rounds of revisions',
  ],
  exclusions: DEFAULT_EXCLUSIONS,
  terms: DEFAULT_TERMS,
}

export const presetFor = (service) => SERVICE_PRESETS[service] || FALLBACK_PRESET

/* ----- Date helpers (browser runtime) ----- */
export const toISODate = (d) => d.toISOString().slice(0, 10)
export function addDays(iso, days) {
  const base = iso ? new Date(iso) : new Date()
  base.setDate(base.getDate() + days)
  return toISODate(base)
}

/* ----- Money helpers ----- */
export const num = (v) => {
  const n = Number(String(v).replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

export function computeAmounts({ packageAmount, gstPercent, discount }) {
  const subtotal = num(packageAmount)
  const gstAmount = Math.round((subtotal * num(gstPercent)) / 100)
  const finalAmount = Math.max(0, subtotal + gstAmount - num(discount))
  const advance = Math.round(finalAmount * 0.3)
  return { subtotal, gstAmount, finalAmount, advance }
}

/* ----- Build a fresh quotation form from a lead ----- */
export function buildQuotationFromLead(lead) {
  const today = toISODate(new Date())
  const preset = presetFor(lead?.service)
  const persons = 1
  const packageAmount = preset.perPerson * persons
  const { advance } = computeAmounts({ packageAmount, gstPercent: 5, discount: 0 })

  return {
    quotationNo: 'AUTO',
    quotationDate: today,
    validUntil: addDays(today, 7),

    customerName: lead?.name || '',
    mobile: lead?.mobile || '',
    email: '',

    service: lead?.service || 'Website Development (Static / AI / Elite)',
    startDate: lead?.followUp || addDays(today, 5),
    duration: preset.duration,
    persons: String(persons),
    deliveryMode: 'Remote',

    packageAmount: String(packageAmount),
    gstPercent: '5',
    discount: '0',
    advance: String(advance),

    inclusions: [...preset.inclusions],
    exclusions: [...preset.exclusions],
    terms: [...preset.terms],

    preparedBy: currentUser?.name || 'Anand Jethwa',
    status: 'Draft',
    notes: '',
  }
}

/* ----- The row saved in the `quotations` store (crm_quotations) -----
 * The form says quotationNo 'AUTO'; the saved row gets a real number. */
export function quotationRow(form, extra = {}) {
  const { id: _id, createdAt: _c, updatedAt: _u, ...clean } = form // the server owns these
  const { subtotal, gstAmount, finalAmount } = computeAmounts(clean)
  const d = new Date()
  const no = form.quotationNo && form.quotationNo !== 'AUTO'
    ? form.quotationNo
    : `QT-${toISODate(d).replace(/-/g, '')}-${d.getTime().toString(36).slice(-4).toUpperCase()}`
  return { ...clean, quotationNo: no, subtotal, gstAmount, finalAmount, ...extra }
}

/** The lead's quotation (one per lead; the newest if older duplicates exist). */
export const quoteForLead = (rows, leadId) => (rows || [])
  .filter((q) => leadId && String(q.leadId) === String(leadId))
  .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0] || null
