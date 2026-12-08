// ─────────────────────────────────────────────────────────────────────────────
// payroll.js — MAHINE-WISE SALARY ka hisaab (pure functions, koi React nahi).
//
// Ek hi jagah ye tay hota hai ki kisi mahine me kiski kitni salary bani:
//
//     net = base + incentive − salary cuts − approved advance
//
// Sab kuch ROW ki DATE se chhanta hai, kisi "current total" field se nahi.
// Pehle salary cut ka total sab mahino ka jod kar employee ki row me
// `netSalary` likh diya jaata tha — isliye do-teen mahine baad net 0 ho jaata
// tha aur naya mahina shuru hone par bhi wahi 0 dikhta rehta tha. Ab har
// mahina apne aap me ginnta hai: October ka cut October me, November saaf.
//
// Purana data kahin nahi jaata — rows jaisi hain waisi padi rehti hain, ye
// file unhe sirf mahine ke hisaab se jodti hai. Isliye kisi bhi purane mahine
// ka payroll jab chaaho wapas dekha ja sakta hai.
// ─────────────────────────────────────────────────────────────────────────────

const norm = (v) => String(v ?? '').trim().toLowerCase()

/** "2026-10-12" ya ISO timestamp → "2026-10" */
export const monthOf = (d) => String(d ?? '').slice(0, 7)

/** Aaj ka mahina, local timezone me (UTC shift ke bina) */
export function currentMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** "2026-10" → "Oct 2026" */
export function monthLabel(m) {
  const [y, mm] = String(m || '').split('-')
  const i = Number(mm) - 1
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return names[i] ? `${names[i]} ${y}` : String(m || '—')
}

/** Row kis mahine ki hai — pehle uski apni date, warna jab bani thi. */
export const rowMonth = (r) => monthOf(r?.month || r?.date || r?.createdAt)

/**
 * Ye row isi bande ki hai?
 *
 * EXACT milaan (case chhod kar). Pehle substring se milta tha, jisse
 * "Ravi" aur "Ravi Patel" ek hi maan liye jaate the aur ek ka cut doosre ki
 * salary me kat jaata tha.
 */
export const samePerson = (row, person) => {
  const keys = [norm(row?.emp), norm(row?.employee), norm(row?.name), norm(row?.username)].filter(Boolean)
  const want = [norm(person?.name), norm(person?.username)].filter(Boolean)
  return keys.some((k) => want.includes(k))
}

/* Super admin / owner payroll me nahi aate */
const isPayrollPerson = (p) =>
  p && norm(p.role) !== 'super-admin' && norm(p.role) !== 'owner' && (p.name || p.username)
  && norm(p.status) !== 'inactive' && !p.exEmployee

/**
 * staff + users ko mila kar ek employee list — ek bande ki ek hi row,
 * aur base salary jahan se mile wahan se (users me khaali ho to staff se).
 */
export function peopleFrom(staffRows = [], userRows = []) {
  const out = []
  const byKey = new Map()

  for (const r of [...(staffRows || []), ...(userRows || [])]) {
    if (!isPayrollPerson(r)) continue
    const key = norm(r.name || r.username)
    const salary = Number(r.salary) || 0
    const existing = byKey.get(key)
    if (existing) {
      // Dono jagah ho to jo salary set hai wahi rakho
      if (salary > (Number(existing.salary) || 0)) existing.salary = salary
      existing.role = existing.role || r.role
      existing.username = existing.username || r.username
      continue
    }
    const person = {
      id: r.id,
      name: r.name || r.username,
      username: r.username || '',
      role: r.role || 'Employee',
      salary,
    }
    byKey.set(key, person)
    out.push(person)
  }
  return out
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** "2026" + 10 → "2026-10" */
export const makeMonth = (year, monthNo) =>
  `${year}-${String(monthNo).padStart(2, '0')}`

/**
 * Jin saalo ka koi data hai + aaj ka saal, naye se purane.
 * Purane mahine ki salary dekhne ke liye year aur month alag chunte hain.
 */
export function yearsPresent(...rowSets) {
  const set = new Set([currentMonth().slice(0, 4)])
  for (const rows of rowSets) {
    for (const r of rows || []) {
      const y = rowMonth(r).slice(0, 4)
      if (/^\d{4}$/.test(y)) set.add(y)
    }
  }
  return [...set].sort().reverse()
}

/** Jin mahino ka koi bhi data hai + aaj ka mahina, naye se purane. */
export function monthsPresent(...rowSets) {
  const set = new Set([currentMonth()])
  for (const rows of rowSets) {
    for (const r of rows || []) {
      const m = rowMonth(r)
      if (/^\d{4}-\d{2}$/.test(m)) set.add(m)
    }
  }
  return [...set].sort().reverse()
}

const sumFor = (rows, person, month, field = 'amount') =>
  (rows || [])
    .filter((r) => samePerson(r, person) && rowMonth(r) === month)
    .reduce((s, r) => s + (Number(r[field]) || 0), 0)

/**
 * Ek mahine ka poora payroll — har employee ki ek line.
 *
 *   payrollFor('2026-10', { staffRows, userRows, cuts, advances, incentives })
 *
 * advance sirf Approved wala kat'ta hai (Pending/Rejected ka paisa gaya hi
 * nahi). incentive salary me JUD'ta hai.
 */
export function payrollFor(month, { staffRows, userRows, cuts, advances, incentives } = {}) {
  const people = peopleFrom(staffRows, userRows)
  const approved = (advances || []).filter((a) => norm(a.status) === 'approved')

  return people
    .map((p) => {
      const base = Number(p.salary) || 0
      const cut = sumFor(cuts, p, month)
      const advance = sumFor(approved, p, month)
      const incentive = sumFor(incentives, p, month, 'earned')
      return {
        ...p,
        month,
        base,
        cut,
        advance,
        incentive,
        net: Math.max(0, base + incentive - cut - advance),
      }
    })
    .sort((a, b) => b.net - a.net)
}

/** Payroll lines ka total — stat cards ke liye. */
export function payrollTotals(lines = []) {
  const t = { people: lines.length, base: 0, cut: 0, advance: 0, incentive: 0, net: 0 }
  for (const l of lines) {
    t.base += l.base
    t.cut += l.cut
    t.advance += l.advance
    t.incentive += l.incentive
    t.net += l.net
  }
  return t
}
