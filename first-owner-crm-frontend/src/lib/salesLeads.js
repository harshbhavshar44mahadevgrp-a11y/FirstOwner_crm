import { useMemo } from 'react'
import { useCrmCollection } from './useCrmCollection'

/*
 * Sales Portal leads (`bde_leads`) are the only live leads now. The old
 * "Leads & Inquiries" store is archived. Screens built for the old store
 * (dashboards, follow-up alerts, search, client timeline) read the Sales
 * Portal leads through this mapping, in the old field names.
 * Meta leads still waiting in the pool (metaPool) are not anyone's yet: skipped.
 */
const TZ = 'Asia/Kolkata'
const dayOf = (v) => {
  if (!v) return ''
  const s = String(v)
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
}

export const asOldLead = (r) => ({
  ...r,
  name: r.clientName || '',
  service: r.requirement || r.industry || '',
  followUp: r.nextFollowUp || '',
  // Sales Portal follow-ups have a date only; the reminder pops up at 11:00.
  followUpTime: r.nextFollowUp ? '11:00' : '',
  leadDate: dayOf(r.createdAt) || r.talkedOn || '',
  leadBy: r.bdeName || '',
  assignedTo: r.bdeName || '',
  // "Not Interested" must read as closed for the old open/closed checks.
  status: r.status === 'Not Interested' ? 'Lost · Not Interested' : r.status || '',
  stage: r.status === 'Converted' ? 'converted' : r.status === 'Not Interested' ? 'lost' : 'open',
})

export const salesLeads = (rows) => (rows || []).filter((r) => !r.metaPool).map(asOldLead)

/** useCrmCollection('bde_leads') with rows in the old lead shape. */
export function useSalesLeads() {
  const c = useCrmCollection('bde_leads')
  const rows = useMemo(() => salesLeads(c.rows), [c.rows])
  return { ...c, rows }
}
