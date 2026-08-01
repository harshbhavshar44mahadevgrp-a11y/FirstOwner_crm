import { useMemo } from 'react'
import { useCrmCollection } from './useCrmCollection'

/* ============================================================
   Follow-up pending — har staff member ka baaki kaam.
   Leads collection se nikalta hai: koi bhi open lead jiska
   follow-up date aaj ya usse pehle ka hai = pending kaam.
   ============================================================ */

const localISO = (d) => {
  const t = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return t.toISOString().slice(0, 10)
}

// Kisi bhi date-ish value ko YYYY-MM-DD me badalta hai (khaali ho to '')
const toISO = (v) => {
  if (!v) return ''
  const s = String(v)
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : localISO(d)
}

// Lead kis staff ka hai — CRM me alag-alag jagah alag field bhara jaata hai
const OWNER_KEYS = ['leadBy', 'assignedTo', 'employee', 'owner', 'staff', 'updatedBy']
const ownerOf = (lead) => {
  for (const k of OWNER_KEYS) {
    const v = String(lead?.[k] || '').trim()
    if (v) return v
  }
  return ''
}

const CLOSED = /won|lost|closed|converted|cancel/i
const isOpen = (l) => !CLOSED.test(`${l?.status || ''} ${l?.stage || ''}`)

const norm = (s) => String(s || '').trim().toLowerCase()

/**
 * useFollowUpPending(people)
 *  people: [{ id, name, ... }] — employees
 *
 * Returns:
 *  { loading, today, totals:{ dueNow, overdue, dueToday, upcoming, noDate },
 *    rows: [{ id, name, dueNow, overdue, dueToday, upcoming, leads:[…] }],
 *    unassigned, newLeadsToday }
 */
export function useFollowUpPending(people = []) {
  // Leads yahin ek baar load hoti hain — caller ko bhi wahi list/update milta hai,
  // taaki ek page do baar server se leads na mangwaye.
  const { rows: leads, loading, update: updateLead } = useCrmCollection('leads')

  return useMemo(() => {
    const today = localISO(new Date())
    const openLeads = (leads || []).filter(isOpen)

    const bucketOf = (lead) => {
      const f = toISO(lead.followUp)
      if (!f) return 'noDate'      // follow-up date set hi nahi — ye bhi baaki kaam hai
      if (f < today) return 'overdue'
      if (f === today) return 'dueToday'
      return 'upcoming'
    }

    const blank = () => ({ dueNow: 0, overdue: 0, dueToday: 0, upcoming: 0, noDate: 0, leads: [] })
    const acc = new Map()
    people.forEach((p) => acc.set(norm(p.name), { person: p, ...blank() }))

    const unassigned = blank()
    const totals = { dueNow: 0, overdue: 0, dueToday: 0, upcoming: 0, noDate: 0 }

    openLeads.forEach((lead) => {
      const b = bucketOf(lead)
      const owner = ownerOf(lead)
      // Jiska naam is list me nahi (ya lead pe owner hi nahi) — wo "unassigned" me
      const target = acc.get(norm(owner)) || unassigned

      target[b] += 1
      totals[b] += 1
      // "Due Now" = jo abhi call karna hai (overdue + aaj ka + bina date wale)
      if (b !== 'upcoming') { target.dueNow += 1; totals.dueNow += 1 }
      target.leads.push({ ...lead, bucket: b, followUpISO: toISO(lead.followUp), owner })
    })

    const order = { overdue: 0, dueToday: 1, noDate: 2, upcoming: 3 }
    const sortLeads = (list) =>
      [...list].sort((a, b) =>
        (order[a.bucket] - order[b.bucket]) || String(a.followUpISO).localeCompare(String(b.followUpISO)))

    const rows = [...acc.values()]
      .map((r) => ({ id: r.person.id, name: r.person.name, role: r.person.role || r.person.area || '', ...r, leads: sortLeads(r.leads) }))
      .filter((r) => r.dueNow > 0 || r.upcoming > 0)
      .sort((a, b) => b.dueNow - a.dueNow || b.overdue - a.overdue)

    const newLeadsToday = (leads || []).filter((l) => toISO(l.leadDate || l.createdAt) === today).length

    return {
      loading,
      today,
      totals,
      rows,
      unassigned: { ...unassigned, leads: sortLeads(unassigned.leads) },
      newLeadsToday,
      openTotal: openLeads.length,
      allLeads: leads || [],
      updateLead,
    }
  }, [leads, loading, people, updateLead])
}

export { toISO as followUpISO }
