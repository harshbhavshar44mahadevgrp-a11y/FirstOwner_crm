import { useState, useEffect, useCallback, useRef } from 'react'
import { apiList, apiCreate, apiUpdate, apiDelete, apiSeed } from './crmApi'

/*
 * useCrmCollection — server-backed replacement for `useState(seedRows)`.
 *
 * Before:  const [rows, setRows] = useState(seedLeads)
 * After:   const { rows, add, update, remove, loading, error, reload }
 *            = useCrmCollection('leads')
 *
 * DEMO DATA IS OFF. The `seed` argument is ignored unless SEED_DEMO_DATA is
 * turned on below. This CRM now holds real business data only — an empty
 * section stays empty until real rows are added or imported.
 */
const SEED_DEMO_DATA = false

/* Ex-employees (flagged from Employee List) are hidden from every staff / user
 * list. Only the Ex-Employees page asks for them with { includeEx: true }. */
export const isEx = (r) => r?.exEmployee === true || r?.exEmployee === 'true'
const PEOPLE = new Set(['staff', 'users'])

/*
 * `opts.seedIfEmpty` alag cheez hai. Kuch collections business data nahi,
 * CRM ka DHAANCHA hoti hain — jaise Master Data ki dropdown lists. Wo khaali
 * hon to page hi kaam nahi karta. Aise collection ke liye seed hamesha
 * chalta hai (SEED_DEMO_DATA se bilkul alag). Business data pe kabhi mat
 * lagana.
 */
export function useCrmCollection(collection, seed = [], filter, opts = {}) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const seededRef = useRef(false)
  const filterKey = JSON.stringify(filter || {})

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try {
      let list = await apiList(collection, filter)
      // Demo seeding is disabled — real data only. (Flip SEED_DEMO_DATA to
      // re-enable sample rows for a fresh demo environment.) seedIfEmpty
      // wale structural collections isse alag hain — upar wala note dekho.
      if ((SEED_DEMO_DATA || opts.seedIfEmpty) && !list.length && seed.length && !seededRef.current) {
        seededRef.current = true
        list = await apiSeed(collection, seed)
      }
      setRows(PEOPLE.has(collection) && !opts.includeEx ? list.filter((r) => !isEx(r)) : list)
    } catch (e) {
      setError(e.message || 'Could not load data.')
    }
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, filterKey])

  useEffect(() => { reload() }, [reload])

  const add = useCallback(async (data) => {
    setSaving(true)
    try {
      const row = await apiCreate(collection, data)
      setRows((r) => [row, ...r])
      return row
    } finally { setSaving(false) }
  }, [collection])

  const update = useCallback(async (id, data) => {
    setSaving(true)
    try {
      const row = await apiUpdate(collection, id, data)
      setRows((r) => r.map((x) => (String(x.id) === String(id) ? row : x)))
      return row
    } finally { setSaving(false) }
  }, [collection])

  const remove = useCallback(async (id) => {
    setSaving(true)
    try {
      await apiDelete(collection, id)
      setRows((r) => r.filter((x) => String(x.id) !== String(id)))
    } finally { setSaving(false) }
  }, [collection])

  return { rows, setRows, loading, error, saving, reload, add, update, remove }
}
