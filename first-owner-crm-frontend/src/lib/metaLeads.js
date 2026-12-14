import { fetchMetaResource, fetchCampaignLeads, getMetaError } from '../data/metaConfig'

/*
 * Meta (Facebook / Instagram) lead-form leads → the Sales Portal "Meta Leads"
 * pool. Pool rows live in `bde_leads` with metaPool: true and no BDE; the super
 * admin assigns each one, and then it lands on that BDE's board.
 */

// Form answers that are not name/phone/email go into the notes, so the client's
// reply is not lost.
const MAPPED = new Set([
  'full_name', 'name', 'first_name', 'last_name',
  'phone_number', 'phone', 'mobile_number', 'email', 'city', 'town',
])
const tidy = (s) => String(s || '').replace(/_/g, ' ').trim()
const answersOf = (fields) => Object.entries(fields || {})
  .filter(([k, v]) => !MAPPED.has(k) && String(v || '').trim())
  .map(([k, v]) => `${tidy(k)}: ${tidy(v)}`)
  .join('\n')
const digits = (m) => String(m || '').replace(/\D/g, '').slice(-10)

/** New lead-form submissions from every Meta campaign, as pool rows. Skips leads already in `existing`. */
export async function fetchNewMetaLeads(existing = []) {
  const campaigns = await fetchMetaResource('campaigns')
  if (!campaigns) throw new Error(getMetaError() || 'Meta account not connected. Connect it in Meta Ads Center → Settings.')
  const seenIds = new Set(existing.map((r) => r.metaLeadId).filter(Boolean).map(String))
  const seenMob = new Set(existing.map((r) => digits(r.mobile)).filter(Boolean))
  const rows = []
  let failed = 0
  for (const c of campaigns) {
    let leads = []
    try { ({ leads } = await fetchCampaignLeads(c.id)) } catch { failed++; continue }
    for (const r of leads) {
      const id = String(r.id || '')
      const m = digits(r.mobile)
      if (!id || seenIds.has(id) || (m && seenMob.has(m))) continue
      seenIds.add(id)
      if (m) seenMob.add(m)
      rows.push({
        metaPool: true, metaVia: 'fetch', metaLeadId: id,
        clientName: r.name || 'Meta lead', mobile: r.mobile || '', email: r.email || '',
        source: 'Meta Ads', campaign: c.name || '', metaAt: r.createdAt || '',
        notes: answersOf(r.fields), status: 'Connection Sent', bdeId: '', bdeName: '',
      })
    }
  }
  return { rows, campaigns: campaigns.length, failed }
}
