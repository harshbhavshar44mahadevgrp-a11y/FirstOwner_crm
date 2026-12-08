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
    const load = () => Promise.all([apiList('staff_leaves'), apiList('staff_advances')])
      .then(([l, a]) => {
        if (!alive) return
        setLeaves(Array.isArray(l) ? l : [])
        setAdvances(Array.isArray(a) ? a : [])
      })
      .catch(() => { /* server na mile to khaali — CRM chalti rahe */ })
    load()
    // The first load runs before anyone is logged in (the server answers with
    // nothing) — load again as soon as a login happens.
    window.addEventListener('crm:login', load)
    return () => { alive = false; window.removeEventListener('crm:login', load) }
  }, [])

  const addLeave = useCallback(async (data) => {
    // Days hamesha from/to se (sandwich Sunday ke saath) — My Profile aur Staff dono form isi se jaate hain
    const row = await apiCreate('staff_leaves', { status: 'Pending', ...data })
    setLeaves((l) => [row, ...l])
    return row
  }, [])
  const addAdvance = useCallback(async (data) => {
    const row = await apiCreate('staff_advances', { status: 'Pending', ...data, amount: Number(data.amount) || 0 })
    setAdvances((a) => [row, ...a])
    return row
  }, [])

  const setLeaveStatus = useCallback(async (id, status) => {
    const row = await apiUpdate('staff_leaves', id, { status })
    setLeaves((l) => l.map((x) => (x.id === id ? { ...x, ...(row || {}), status } : x)))
    return row
  }, [])
  const setAdvanceStatus = useCallback(async (id, status) => {
    const row = await apiUpdate('staff_advances', id, { status })
    setAdvances((a) => a.map((x) => (x.id === id ? { ...x, ...(row || {}), status } : x)))
    return row
  }, [])

  const value = useMemo(
    () => ({ leaves, advances, addLeave, addAdvance, setLeaveStatus, setAdvanceStatus }),
    [leaves, advances, addLeave, addAdvance, setLeaveStatus, setAdvanceStatus]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
