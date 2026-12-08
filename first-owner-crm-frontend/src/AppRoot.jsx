import { AuthProvider, useAuth } from './context/Auth'
import Login from './pages/Login'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import { useState } from 'react'
import AttendancePortal from './pages/AttendancePortal'
import { portalToken } from './lib/crmApi'
import UpdateBanner from './components/UpdateBanner'

function Gate() {
  const { isAuthed, ready, authError } = useAuth()
  const [portal, setPortal] = useState(() => !!portalToken())

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
          <div className="text-[13px] font-semibold text-slate-500">Loading CRM…</div>
          {authError && (
            <div className="mt-3 max-w-xs rounded-xl bg-rose-500/10 px-4 py-2 text-[12.5px] font-medium text-rose-600">
              {authError}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Attendance Portal — CRM login se alag, apne token pe chalta hai
  if (portal) return <AttendancePortal onExit={() => setPortal(false)} />
  if (!isAuthed) return <Login onPortal={() => setPortal(true)} />

  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  )
}

export default function AppRoot() {
  return (
    <AuthProvider>
      <Gate />
      <UpdateBanner />
    </AuthProvider>
  )
}
