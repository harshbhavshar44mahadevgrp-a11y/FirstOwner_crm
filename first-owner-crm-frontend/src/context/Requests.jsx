import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { leaveDays } from '../lib/employeeRules'
import { apiList, apiCreate, apiUpdate } from '../lib/crmApi'

/*
 * Shared store for employee → super-admin request flow.
 * Leave applications aur advance-salary requests yahan rehte hain, aur ab ye
 * SERVER-BACKED hain (crm_staff_leaves / crm_staff_advances) — pehle localStorage
 * me the, jisse har user ko apna alag data dikhta tha aur import kiya data yahan
 * nahi aata tha. Ab ek EMPLOYEE ka request har SUPER ADMIN ko dikhta hai, aur
 * purana First Owner data bhi yahin dikhta hai.
 */
const Ctx = createContext(null)
export const useRequests = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('useRequests must be used within RequestsProvider')
  return c
}

export function RequestsProvider({ children }) {
  const [leaves, setLeaves] = useState([])
  const [advances, setAdvances] = useState([])

  // Server se load — demo seed sirf tab jab dono jagah kuch bhi na ho.
  useEffect(() => {
    let alive = true
    Promise.all([apiList('staff_leaves'), apiList('staff_advances')])
      .then(([l, a]) => {
        if (!alive) return
        setLeaves(Array.isArray(l) ? l : [])
        setAdvances(Array.isArray(a) ? a : [])
      })
      .catch(() => { /* server na mile to khaali — CRM chalti rahe */ })
    return () => { alive = false }
  }, [])

  const addLeave = useCallback(async (data) => {
    // Days hamesha from/to se (sandwich Sunday ke saath) — My Profile aur Staff dono form isi se jaate hain
    const row = await apiCreate('staff_leaves', { status: 'Pending', ...data, days: leaveDays(data).days || Number(data.days) || 1 })
    setLeaves((l) => [row, ...l])
    return row
  }, [])
  const addAdvance = useCallback(async (data) => {
    const row = await apiCreate('staff_advances', { status: 'Pending', ...data, amount: Number(data.amount) || 0 })
    setAdvances((a) => [row, ...a])
    return row
  }, [])

  const setLeaveStatus = useCallback(async (id, status) => {
    await apiUpdate('staff_leaves', id, { status })
    setLeaves((l) => l.map((x) => (x.id === id ? { ...x, status } : x)))
  }, [])
  const setAdvanceStatus = useCallback(async (id, status) => {
    await apiUpdate('staff_advances', id, { status })
    setAdvances((a) => a.map((x) => (x.id === id ? { ...x, status } : x)))
  }, [])

  const value = useMemo(
    () => ({ leaves, advances, addLeave, addAdvance, setLeaveStatus, setAdvanceStatus }),
    [leaves, advances, addLeave, addAdvance, setLeaveStatus, setAdvanceStatus]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
