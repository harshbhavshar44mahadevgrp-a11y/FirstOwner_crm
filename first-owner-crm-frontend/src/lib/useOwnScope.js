// ─────────────────────────────────────────────────────────────────────────────
// useOwnScope — "sirf mera data" wala filter.
//
// Purane First Owner CRM me employee ko Daily Reporting, Attendance, Leave aur
// Advance Salary me SIRF apni rows dikhti thi — dusron ki salary, leave ya
// attendance kabhi nahi. Naye CRM me ye tabs employee ke liye khule to wahi
// rule dohrana zaroori hai, warna ek employee poori team ka payroll dekh leta.
//
// Admin / super-admin ko poori list milti hai (unka kaam hi wahi hai).
//
//   const scope = useOwnScope()
//   const rows  = scope(allRows)          // employee → sirf apni rows
//   scope.isOwnOnly                       // true ho to UI "My ..." dikhaye
//   scope.name                            // logged-in user ka naam
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo } from 'react'
import { useAuth } from '../context/Auth'

/* Jin fields me employee ka naam aata hai */
const NAME_KEYS = ['emp', 'employee', 'staff', 'name', 'appliedBy', 'assignedTo', 'requestedBy']

/* Jin roles ko poori team ka data dikhta hai */
const FULL_ACCESS = new Set(['super-admin', 'admin'])

const norm = (v) => String(v || '').trim().toLowerCase()

export function useOwnScope(nameKeys = NAME_KEYS) {
  const { currentUser, roleId, inMyTeam } = useAuth()

  return useMemo(() => {
    const isOwnOnly = !FULL_ACCESS.has(roleId)
    const who = [currentUser?.name, currentUser?.username, currentUser?.email]
      .filter(Boolean).map(norm)

    const scope = (rows) => {
      // CTO / BDM → sirf apni team ki rows (super-admin ke liye inMyTeam hamesha true)
      if (!isOwnOnly) return (rows || []).filter((r) => {
        const names = nameKeys.map((k) => r?.[k]).filter(Boolean)
        return !names.length || names.some((n) => inMyTeam(String(n)))
      })
      if (!who.length) return rows || []
      return (rows || []).filter((r) =>
        nameKeys.some((k) => {
          const v = norm(r?.[k])
          if (!v) return false
          return who.some((w) => v === w || v.includes(w) || w.includes(v))
        }))
    }

    scope.isOwnOnly = isOwnOnly
    // NOTE: har function ki apni `name` property read-only hoti hai, aur module
    // code strict mode me chalta hai — seedha `scope.name = ...` karne se
    // "Cannot assign to read only property 'name'" TypeError aata tha aur poora
    // Staff page crash ho jata tha. defineProperty se ye safely set hota hai.
    Object.defineProperty(scope, 'name', {
      value: currentUser?.name || '',
      writable: true, configurable: true, enumerable: true,
    })
    // Naya row banate waqt employee ka naam khud bhar diya jaaye
    scope.lockedEmp = isOwnOnly ? currentUser?.name || '' : ''
    return scope
  }, [currentUser, roleId, nameKeys, inMyTeam])
}
