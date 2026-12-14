/* Global command-palette search across every dataset in the CRM.
   Each hit carries the `page` id that App.jsx uses to navigate.

   Rows ab server se aate hain — Topbar apni collections load karke yahan
   `datasets` me pass karta hai (pehle ye file khud static arrays import karti
   thi, jo khaali ho chuke the aur search kuch bhi nahi dhoondhti thi). */

const join = (...parts) => parts.filter(Boolean).join(' · ')

/* Har source ka data `datasets[key]` se aata hai. */
const SOURCES = [
  { key: 'leads', type: 'Lead', page: 'bde-desk', accent: 'brand',
    title: (r) => r.name, subtitle: (r) => join(r.mobile, r.company, r.bdeName) },
  { key: 'customers', type: 'Customer', page: 'customer', accent: 'sky',
    title: (r) => r.name, subtitle: (r) => join(r.mobile, r.lastService) },
  { key: 'registrations', type: 'Registration', page: 'customer', accent: 'cyan',
    title: (r) => r.name, subtitle: (r) => join(`#${r.formNo}`, r.service, r.status) },
  { key: 'specialForms', type: 'Special Form', page: 'special-group', accent: 'emerald',
    title: (r) => r.org, subtitle: (r) => join(r.formType, r.service) },
  { key: 'employees', type: 'Employee', page: 'staff', accent: 'amber',
    title: (r) => r.name, subtitle: (r) => join(r.role, r.mobile) },
  { key: 'expenseCategories', type: 'Expense', page: 'expense-categories', accent: 'fuchsia',
    title: (r) => r.sub, subtitle: (r) => r.main },
]

// Server rows ke meta fields se match na ho (warna har row "2026" pe hit karta hai).
const META_KEYS = new Set(['createdAt', 'updatedAt', 'legacyId', 'legacyUserId', 'sourceId'])

const haystack = (r) =>
  Object.entries(r)
    .filter(([k, v]) => !META_KEYS.has(k) && (typeof v === 'string' || typeof v === 'number'))
    .map(([, v]) => v)
    .join(' ')
    .toLowerCase()

const rank = (title, q) => {
  const t = String(title).toLowerCase()
  if (t === q) return 0
  if (t.startsWith(q)) return 1
  if (t.includes(q)) return 2
  return 3
}

export function searchAll(query, datasets = {}, limit = 9) {
  const q = query.trim().toLowerCase()
  if (q.length < 1) return []

  const hits = []
  for (const src of SOURCES) {
    const data = datasets[src.key]
    if (!Array.isArray(data)) continue
    for (const r of data) {
      if (!haystack(r).includes(q)) continue
      const title = String(src.title(r) ?? '—')
      hits.push({
        id: `${src.type}-${r.id}`,
        type: src.type,
        page: src.page,
        accent: src.accent,
        title,
        subtitle: String(src.subtitle(r) ?? ''),
        _rank: rank(title, q),
      })
    }
  }

  hits.sort((a, b) => a._rank - b._rank)
  return hits.slice(0, limit)
}
