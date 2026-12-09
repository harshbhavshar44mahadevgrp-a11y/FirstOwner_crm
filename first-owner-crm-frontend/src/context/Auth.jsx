import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react'
import { isEx } from '../lib/useCrmCollection'
import { ROLES, ADMIN_TEAMS, roleCanAccess, roleCanAccessTab, filterTabsForRole } from '../data/roles'
import { clearOnceFlags } from '../lib/oncePerLogin'
import { apiList, setApiRole } from '../lib/crmApi'
import {
  apiLogin, apiVerifyOtp, apiLogout, apiListUsers, apiCreateUser, apiUpdateUser, apiDeleteUser,
} from '../lib/authApi'
// [NEW] Face / Fingerprint login — asli verify device ke security chip me hota hai.
import { loginWithPasskey } from '../lib/passkeyApi'

/*
 * Auth — SERVER-BACKED.
 * Users and password checks live on the website's server, so a role can no
 * longer be changed by editing localStorage. Only the "who is logged in"
 * session id is kept locally (that is just a convenience, not a permission).
 * The public shape of this context is unchanged, so every page keeps working.
 */
const AuthCtx = createContext(null)
const SESSION_KEY = 'first-owner-crm-session'

export function AuthProvider({ children }) {
  const [users, setUsers] = useState([])
  const [currentUser, setCurrentUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [authError, setAuthError] = useState('')

  // Load the user list from the server; first run seeds the built-in accounts.
  const refreshUsers = useCallback(async () => {
    try {
      const list = await apiListUsers()
      setUsers(list)
      setAuthError('')
      return list
    } catch (e) {
      setAuthError(e.message || 'Could not connect to the server.')
      return []
    }
  }, [])

  // Restore the previous session (id only — the server owns the role).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const list = await refreshUsers()
      if (cancelled) return
      try {
        const savedId = localStorage.getItem(SESSION_KEY)
        if (savedId) {
          const u = list.find((x) => String(x.id) === String(savedId))
          if (u && u.status === 'Active') setCurrentUser(u)
          else localStorage.removeItem(SESSION_KEY)
        }
      } catch { /* ignore */ }
      setReady(true)
    })()
    return () => { cancelled = true }
  }, [refreshUsers])

  // Andar le jaane ka ek hi rasta — dono step isi se guzarte hain.
  const enter = useCallback((u) => {
    setCurrentUser(u)
    setAuthError('')
    try { localStorage.setItem(SESSION_KEY, String(u.id)) } catch { /* ignore */ }
    refreshUsers()
    try { window.dispatchEvent(new Event('crm:login')) } catch { /* ignore */ }
  }, [refreshUsers])

  /* Step 1 — password. Sahi hua to server mobile par code bhejta hai aur yahan
   * sirf `needsOtp` aata hai; CRM abhi bhi band hai. */
  const login = useCallback(async (username, password) => {
    try {
      const r = await apiLogin(username, password)
      if (r?.needsOtp) return { ok: true, needsOtp: true, challengeId: r.challengeId, masked: r.masked }
      enter(r.user)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e.message || 'Login failed' }
    }
  }, [enter])

  /* Step 2 — mobile par aaya code. Yahi session banata hai. */
  const verifyLoginOtp = useCallback(async (challengeId, code) => {
    try {
      enter(await apiVerifyOtp(challengeId, code))
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e.message || 'Code verification failed' }
    }
  }, [enter])

  /* [NEW] Face / Fingerprint se login — username-password kuch nahi.
   * Device Windows Hello / Face ID se employee ko pehchanta hai aur server ka
   * bheja challenge sign karta hai; server signature verify karke session deta
   * hai. Kisi bhi network se chalta hai. */
  const loginPasskey = useCallback(async () => {
    try {
      const u = await loginWithPasskey()
      enter(u)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e.message || 'Face login failed' }
    }
  }, [enter])

  const logout = useCallback(() => {
    setCurrentUser(null)
    try { localStorage.removeItem(SESSION_KEY) } catch { /* ignore */ }
    // Server par bhi session khatam ho — warna chura hua token 12 ghante chalta.
    apiLogout()
    // "Ek login me ek baar" wale popups agli login me phir dikh sakein
    clearOnceFlags()
  }, [])

  // The server answered 401 (session expired / user deactivated): show the login screen.
  useEffect(() => {
    const onUnauthorized = () => {
      setCurrentUser((cu) => {
        if (cu) { try { localStorage.removeItem(SESSION_KEY) } catch { /* ignore */ } setAuthError('Your session has ended. Please log in again.') }
        return null
      })
    }
    window.addEventListener('crm:unauthorized', onUnauthorized)
    return () => window.removeEventListener('crm:unauthorized', onUnauthorized)
  }, [])


  /* ---- Super-Admin user management (server-backed) ---- */
  const addUser = useCallback(async (data) => {
    const u = await apiCreateUser({ role: 'employee', status: 'Active', ...data })
    setUsers((l) => [u, ...l])
    return u
  }, [])

  const updateUser = useCallback(async (id, data) => {
    const u = await apiUpdateUser(id, data)
    // Server ne kuch na lautaya to state ko haath hi nahi lagate.
    if (!u || typeof u !== 'object') return u
    setUsers((l) => l.map((x) => (String(x.id) === String(id) ? { ...x, ...u } : x)))
    // Keep the logged-in user's own view fresh (e.g. their name changed).
    // MERGE karte hain, replace nahi: server sirf badle hue fields lauta de
    // (bina `role` ke) to poora app blank ho jaata tha — role null hote hi
    // koi bhi page render nahi hota.
    setCurrentUser((cu) => (cu && String(cu.id) === String(id) ? { ...cu, ...u } : cu))
    return u
  }, [])

  const deleteUser = useCallback(async (id) => {
    await apiDeleteUser(id)
    setUsers((l) => l.filter((x) => String(x.id) !== String(id)))
  }, [])

  const roleId = currentUser?.role || null
  setApiRole(roleId)

  /* Sub-role (Telecaller / BDE / Developer …) staff row me rehta hai, login
   * account me nahi. Kuch section sirf ek sub-role ke liye khulte hain
   * (jaise BDE Desk), isliye login ke baad apna staff row match karke
   * sub-role yahan rakh lete hain. */
  const [subRole, setSubRole] = useState('')
  useEffect(() => {
    if (!currentUser) { setSubRole(''); return }
    let cancelled = false
    apiList('staff').then((list) => {
      if (cancelled) return
      const me = (list || []).find(
        (s) =>
          (s.id && String(s.id) === String(currentUser.id)) ||
          (s.username && currentUser.username &&
            String(s.username).toLowerCase() === String(currentUser.username).toLowerCase()) ||
          (s.name && currentUser.name &&
            String(s.name).toLowerCase() === String(currentUser.name).toLowerCase())
      )
      // Admin row me `adminType` (CTO / BDM) hota hai — wahi uska sub-role
      setSubRole(String(me?.adminType || me?.role || ''))
      setStaffList(list || [])
    })
    return () => { cancelled = true }
  }, [currentUser])

  /* CTO / BDM ko sirf apni team dikhti hai. `null` = koi filter nahi. */
  const [staffList, setStaffList] = useState([])
  // id / username / naam → 'CTO' | 'BDM' (team head khud bhi apni team me)
  const teamMap = useMemo(() => {
    const map = new Map()
    staffList.forEach((s) => {
      const t = ADMIN_TEAMS[s.adminType] ? s.adminType
        : Object.keys(ADMIN_TEAMS).find((k) => ADMIN_TEAMS[k].includes(s.role))
      if (t) [s.id, s.username, s.name].forEach((k) => k && map.set(String(k).toLowerCase(), t))
    })
    return map
  }, [staffList])
  // person = user / staff row / naam string
  const teamOf = useCallback((person) => {
    const p = typeof person === 'string' ? { name: person } : person || {}
    for (const k of [p.id, p.username, p.name]) {
      const t = k && teamMap.get(String(k).toLowerCase())
      if (t) return t
    }
    return null
  }, [teamMap])
  const myTeam = roleId === 'admin' && ADMIN_TEAMS[subRole] ? subRole : null
  const inMyTeam = useCallback((person) => !myTeam || teamOf(person) === myTeam, [myTeam, teamOf])

  // Ex-employees stay in the DB (history) but never appear in people lists.
  const currentUsers = useMemo(() => users.filter((u) => !isEx(u)), [users])

  const value = useMemo(() => ({
    users: currentUsers,
    allUsers: users,
    currentUser,
    role: roleId ? ROLES[roleId] : null,
    roleId,
    isAuthed: !!currentUser,
    ready,
    authError,
    login,
    verifyLoginOtp,         // [NEW] login ka doosra step — mobile ka code
    loginPasskey,           // [NEW] Face / Fingerprint login
    logout,
    addUser,
    updateUser,
    deleteUser,
    refreshUsers,
    subRole,
    inMyTeam,
    teamOf,
    canAccess: (navId) => roleCanAccess(roleId, navId, subRole),
    // Page ke andar ke tabs bhi role se guard hote hain (Order Master ke
    // step, Staff Management ke tab, Special Group ke tab).
    canAccessTab: (pageId, tabId) => roleCanAccessTab(roleId, pageId, tabId),
    filterTabs: (pageId, tabs) => filterTabsForRole(roleId, pageId, tabs),
  }), [users, currentUsers, currentUser, roleId, subRole, inMyTeam, teamOf, ready, authError, login, verifyLoginOtp, loginPasskey, logout, addUser, updateUser, deleteUser, refreshUsers])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
