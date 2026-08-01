/* Shareable public service page (client inquiry form).
   CRM aur public page ek hi server pe chalte hain, isliye link CRM ke apne
   origin se banta hai — dev, staging aur production sab me sahi rehta hai. */
export const SERVICE_PAGE_LINK =
  `${import.meta.env.VITE_PUBLIC_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')}/services`

/* Registration status → label + badge classes */
export const REG_STATUS_META = {
  'Registration':      { label: 'Client Registration',                badge: 'bg-sky-500/12 text-sky-600 ring-sky-500/30',       dot: 'bg-sky-500' },
  'Verify Payment':    { label: 'Verify Payment',                     badge: 'bg-amber-500/12 text-amber-600 ring-amber-500/30', dot: 'bg-amber-500' },
  'Sent For Approval': { label: 'Payment Confirmed — Sent For Approval', badge: 'bg-violet-500/12 text-violet-600 ring-violet-500/30', dot: 'bg-violet-500' },
  'Pending Approval':  { label: 'Pending Approval',                   badge: 'bg-indigo-500/12 text-indigo-600 ring-indigo-500/30', dot: 'bg-indigo-500' },
  'Approved':          { label: 'Order Approved',                     badge: 'bg-emerald-500/12 text-emerald-600 ring-emerald-500/30', dot: 'bg-emerald-500' },
  'Rejected':          { label: 'Order Rejected',                     badge: 'bg-rose-500/12 text-rose-600 ring-rose-500/30',    dot: 'bg-rose-500' },
  'Deleted':           { label: 'Deleted',                            badge: 'bg-slate-400/15 text-slate-500 ring-slate-400/30', dot: 'bg-slate-400' },
}

/* Anjaan / khali status (jaise website se aayi nayi entry) pe bhi badge dikhe,
   crash ya blank pill na ho. */
export const regMeta = (status) =>
  REG_STATUS_META[status] || {
    label: status || 'Status nahi',
    badge: 'bg-slate-400/15 text-slate-500 ring-slate-400/30',
    dot: 'bg-slate-400',
  }

// CRM live hai — demo registrations hata di. Asli entries website ke
// /services registration form se aati hain (stage: "registration").
export const customerRegistrations = []

/* Stat tiles derived from the current rows */
export function computeRegStats(rows) {
  const by = (s) => rows.filter((r) => r.status === s).length
  return {
    total: rows.length,
    registration: by('Registration'),
    verifyPayment: by('Verify Payment'),
    approvalMaster: by('Sent For Approval') + by('Pending Approval'),
    approved: by('Approved'),
    rejected: by('Rejected'),
    deleted: by('Deleted'),
    sentForApproval: by('Sent For Approval'),
    pendingApproval: by('Pending Approval'),
  }
}
