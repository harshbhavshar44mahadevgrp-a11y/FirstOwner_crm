import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react'
import { ROLES, roleCanAccess, roleCanAccessTab, filterTabsForRole } from '../data/roles'
import { clearOnceFlags } from '../lib/oncePerLogin'
import {
  apiLogin, apiLogout, apiListUsers, apiSeedUsers, apiCreateUser, apiUpdateUser, apiDeleteUser,
} from '../lib/authApi'
// [NEW] Face / Fingerprint login — asli verify device ke security chip me hota hai.
import { loginWithPasskey } from '../lib/passkeyApi'
// [NEW] Office Network Login Restriction — saved session bhi office network se
// hi restore ho (warna employee ghar ja kar purani session use kar leta).
import { apiOfficeNetCheck, OFFICE_NETWORK_DENIED_MESSAGE } from '../lib/officeNetworkApi'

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
  // [NEW] Office-network se block hone par Login screen pe dikhane wala message
  const [networkNotice, setNetworkNotice] = useState('')

  // Load the user list from the server; first run seeds the built-in accounts.
  const refreshUsers = useCallback(async () => {
    try {
      let list = await apiListUsers()
      // First run: the SERVER creates the starter accounts (it owns the
      // passwords), so nothing sensitive is sent from the browser.
      if (!list.length) list = await apiSeedUsers()
      setUsers(list)
      setAuthError('')
      return list
    } catch (e) {
      setAuthError(e.message || 'Server se connect nahi ho paya.')
      return []
    }
  }, [])

  /* [NEW] Office-network gate for a RESTORED session.
   * Server se poochta hai ki ye role abhi allowed hai ya nahi.
   * Fail-open: server tak baat na ho paye to session chhedta nahi (offline /
   * dev me CRM band nahi hona chahiye). Asli block server pe login ke waqt hai. */
  const sessionAllowedOnNetwork = useCallback(async (role) => {
    try {
      const r = await apiOfficeNetCheck(role)
      return r?.allowed !== false
    } catch {
      return true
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
          if (u && u.status === 'Active') {
            // [NEW] office network verify — baaki sab pehle jaisa
            const allowed = await sessionAllowedOnNetwork(u.role)
            if (cancelled) return
            if (allowed) setCurrentUser(u)
            else {
              localStorage.removeItem(SESSION_KEY)
              setNetworkNotice(OFFICE_NETWORK_DENIED_MESSAGE)
            }
          } else localStorage.removeItem(SESSION_KEY)
        }
      } catch { /* ignore */ }
      setReady(true)
    })()
    return () => { cancelled = true }
  }, [refreshUsers, sessionAllowedOnNetwork])

  const login = useCallback(async (username, password) => {
    try {
      // Office-network check SERVER pe hota hai (apiLogin ke andar) — galat
      // network se 403 + exact message aata hai, jo neeche catch me chala jaata.
      const u = await apiLogin(username, password)
      setNetworkNotice('')
      setCurrentUser(u)
      try { localStorage.setItem(SESSION_KEY, String(u.id)) } catch { /* ignore */ }
      refreshUsers()
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e.message || 'Login nahi ho paya' }
    }
  }, [refreshUsers])

  /* [NEW] Face / Fingerprint se login — username-password kuch nahi.
   * Device Windows Hello / Face ID se employee ko pehchanta hai aur server ka
   * bheja challenge sign karta hai; server signature verify karke session deta
   * hai. Office-network rule yahan bhi utna hi lagta hai. */
  const loginPasskey = useCallback(async () => {
    try {
      const u = await loginWithPasskey()
      setNetworkNotice('')
      setCurrentUser(u)
      try { localStorage.setItem(SESSION_KEY, String(u.id)) } catch { /* ignore */ }
      refreshUsers()
      return { ok: true }
    } catch (e) {
      return { ok: false, error: e.message || 'Face login nahi ho paya' }
    }
  }, [refreshUsers])

  const logout = useCallback(() => {
    setCurrentUser(null)
    try { localStorage.removeItem(SESSION_KEY) } catch { /* ignore */ }
    // Server par bhi session khatam ho — warna chura hua token 12 ghante chalta.
    apiLogout()
    // "Ek login me ek baar" wale popups agli login me phir dikh sakein
    clearOnceFlags()
  }, [])

  /* ------------------------------------------------------------
   * 1-Minute Away Auto-Logout:
   * Jab user CRM tab se kisi aur jagah / tab par jaye (hidden / blur),
   * toh 1 minute (60 seconds) ka timer start hota hai.
   * Agar 1 minute ke andar user wapas CRM tab par aa jaye, toh timer
   * cancel ho jata hai. Agar 1 min tak wapas na aaye, toh account logout.
   * ------------------------------------------------------------ */
  useEffect(() => {
    if (!currentUser) return

    // User requirement: 1-minute away auto logout applies ONLY to 'employee' role (NOT admin or super-admin)
    const userRole = String(currentUser?.role || '').trim().toLowerCase()
    if (userRole !== 'employee') return

    const startAwayTimer = () => {
      if (!awayTimer) {
        awayTimer = setTimeout(() => {
          logout()
        }, 60 * 1000) // 60 seconds = 1 minute
      }
    }

    const clearAwayTimer = () => {
      if (awayTimer) {
        clearTimeout(awayTimer)
        awayTimer = null
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        startAwayTimer()
      } else if (document.visibilityState === 'visible') {
        clearAwayTimer()
      }
    }

    const handleBlur = () => {
      startAwayTimer()
    }

    const handleFocus = () => {
      clearAwayTimer()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('blur', handleBlur)
    window.addEventListener('focus', handleFocus)

    return () => {
      clearAwayTimer()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('blur', handleBlur)
      window.removeEventListener('focus', handleFocus)
    }
  }, [currentUser, logout])

  /* ---- Super-Admin user management (server-backed) ---- */
  const addUser = useCallback(async (data) => {
    const u = await apiCreateUser({ role: 'employee', status: 'Active', ...data })
    setUsers((l) => [u, ...l])
    return u
  }, [])

  const updateUser = useCallback(async (id, data) => {
    const u = await apiUpdateUser(id, data)
    setUsers((l) => l.map((x) => (String(x.id) === String(id) ? u : x)))
    // Keep the logged-in user's own view fresh (e.g. their name changed).
    setCurrentUser((cu) => (cu && String(cu.id) === String(id) ? u : cu))
    return u
  }, [])

  const deleteUser = useCallback(async (id) => {
    await apiDeleteUser(id)
    setUsers((l) => l.filter((x) => String(x.id) !== String(id)))
  }, [])

  const roleId = currentUser?.role || null

  const value = useMemo(() => ({
    users,
    currentUser,
    role: roleId ? ROLES[roleId] : null,
    roleId,
    isAuthed: !!currentUser,
    ready,
    authError,
    networkNotice,          // [NEW] office-network block message (Login screen)
    clearNetworkNotice: () => setNetworkNotice(''),
    login,
    loginPasskey,           // [NEW] Face / Fingerprint login
    logout,
    addUser,
    updateUser,
    deleteUser,
    refreshUsers,
    canAccess: (navId) => roleCanAccess(roleId, navId),
    // Page ke andar ke tabs bhi role se guard hote hain (Order Master ke
    // step, Staff Management ke tab, Special Group ke tab).
    canAccessTab: (pageId, tabId) => roleCanAccessTab(roleId, pageId, tabId),
    filterTabs: (pageId, tabs) => filterTabsForRole(roleId, pageId, tabs),
  }), [users, currentUser, roleId, ready, authError, networkNotice, login, loginPasskey, logout, addUser, updateUser, deleteUser, refreshUsers])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
