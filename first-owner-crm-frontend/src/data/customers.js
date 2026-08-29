import { Users2, Send } from 'lucide-react'

/* ---- Customer tabs ---- */
export const CUSTOMER_TABS = [
  { id: 'master',          label: 'Customer Master', icon: Users2 },
  { id: 'payment-master',  label: 'Payment Master',  icon: Send, navigate: true },
]

export const CUSTOMER_STATUS = ['Active', 'Repeat Customer', 'New', 'Inactive']
export const CUSTOMER_TYPES = [
  'Telecaller',
  'Reference',
  'HR',
  'Sales',
  'Meta',
  'BDE',
  'Coordinator',
  'Closer',
  'Lead Hunter',
  'Developer - Website',
  'Developer - Saas Model',
]
export const COLLECTION_STATUS = ['Cleared', 'Partial', 'Pending']

/* Derive collection status from paid/pending */
const collOf = (paid, pending) =>
  pending === 0 ? 'Cleared' : paid === 0 ? 'Pending' : 'Partial'

/* ---- Customer records ----
   Note: a few duplicate rows (same mobile) exist on purpose so the
   Duplicate Merge tool has real data to detect and merge. */
export const customers = [].map((c) => {
  const pending = c.business - c.paid
  return {
    ...c,
    pending,
    collection: collOf(c.paid, pending),
    whatsapp: c.whatsapp || c.mobile,
    email: c.email || '',
    created: c.created || `${c.lastOrderDate} 10:00:00`,
  }
})
