import { useState } from 'react'
import { AuthProvider, useAuth } from './context/Auth'
import Login from './pages/Login'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import CleanIntroVideo from './components/CleanIntroVideo'

function Gate() {
  const { isAuthed, ready, authError } = useAuth()
  const [introDone, setIntroDone] = useState(false)

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
          <div className="text-[13px] font-semibold text-slate-500">CRM load ho raha hai…</div>
          {authError && (
            <div className="mt-3 max-w-xs rounded-xl bg-rose-500/10 px-4 py-2 text-[12.5px] font-medium text-rose-600">
              {authError}
            </div>
          )}
        </div>
      </div>
    )
  }

  // 1. First play pure Intro Video (no stop buttons fitted on top)
  if (!introDone) {
    return <CleanIntroVideo onComplete={() => setIntroDone(true)} />
  }

  // 2. Afterwards show Login screen
  if (!isAuthed) return <Login />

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
    </AuthProvider>
  )
}
