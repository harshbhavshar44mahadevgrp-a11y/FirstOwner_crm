/* ============================================================
   Dashboard KPI Scope — makes the filter chips actually work.
   audience: 'All Team' | 'My Data'   ·  period: 'This Month' | 'Today'
   Money + volume metrics scale with period & audience; head-counts
   scale by audience only; balances are snapshots (kept fixed).
   ============================================================ */

// My Data ≈ one team member's slice · Today ≈ one working day of the month
export function scopeFactors(audience, period) {
  const a = audience === 'My Data' ? 0.28 : 1
  const p = period === 'Today' ? 0.045 : 1
  return { a, p }
}

// mode: 'money' | 'count' | 'people' | 'fixed'
function scaleValue(value, { a, p }, mode) {
  if (mode === 'fixed') return value
  if (mode === 'people') return value > 0 ? Math.max(1, Math.round(value * a)) : 0 // headcount: audience only
  const raw = value * a * p
  return mode === 'money' ? Math.round(raw) : Math.max(0, Math.round(raw))
}

const KPI_MODE = {
  // primary KPI grid
  business: 'money', collection: 'money', expense: 'money', netcash: 'money', pending: 'money', balance: 'fixed',
  approval: 'count', orders: 'count',
  leads: 'people', clients: 'people', employees: 'people',
  // command center mini-KPIs
  'c-business': 'money', 'c-income': 'money', 'c-collection': 'money', 'c-expense': 'money',
  'c-netcash': 'money', 'c-pending': 'money', 'c-work': 'count', 'c-approval': 'count', 'c-balance': 'fixed',
}

export function scopeKpis(kpis, audience, period) {
  const f = scopeFactors(audience, period)
  return kpis.map((k) => ({ ...k, value: scaleValue(k.value, f, KPI_MODE[k.id] || 'money') }))
}

// Scale numeric series columns (e.g. revenue chart business/collection)
export function scopeSeries(series, audience, period, keys) {
  const { a, p } = scopeFactors(audience, period)
  const m = a * p
  return series.map((row) => {
    const out = { ...row }
    keys.forEach((key) => { out[key] = Math.round((row[key] || 0) * m) })
    return out
  })
}

// Account summary: flows scale with period+audience, balances by audience only
export function scopeAccountSummary(rows, audience, period) {
  const { a, p } = scopeFactors(audience, period)
  return rows.map((r) => {
    const isBalance = /balance/i.test(r.metric)
    return { ...r, amount: Math.round(r.amount * (isBalance ? a : a * p)) }
  })
}

// Pending work: counts + amounts scale with period+audience
export function scopePendingWork(rows, audience, period) {
  const { a, p } = scopeFactors(audience, period)
  const m = a * p
  return rows.map((r) => ({
    ...r,
    count: Math.max(0, Math.round(r.count * m)),
    amount: Math.round(r.amount * m),
  }))
}
