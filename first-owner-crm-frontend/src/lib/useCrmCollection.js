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

export function useCrmCollection(collection, seed = [], filter) {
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
      // re-enable sample rows for a fresh demo environment.)
      if (SEED_DEMO_DATA && !list.length && seed.length && !seededRef.current) {
        seededRef.current = true
        list = await apiSeed(collection, seed)
      }
      setRows(list)
    } catch (e) {
      setError(e.message || 'Data load nahi ho paya.')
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
