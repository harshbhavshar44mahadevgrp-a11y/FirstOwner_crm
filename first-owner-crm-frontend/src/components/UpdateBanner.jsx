import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'

/*
 * A tab left open across a deploy keeps running the old code (that is how an
 * old "end shift" button closed a shift with no wrap-up). Every few minutes,
 * and when the tab comes back into view, compare the live bundle name with the
 * one this tab loaded; if they differ, ask the person to refresh.
 */
const BUNDLE = /assets\/index-[\w-]+\.js/
const mine = () => (document.querySelector('script[src*="/assets/index-"]')?.getAttribute('src') || '').match(BUNDLE)?.[0]

export default function UpdateBanner() {
  const [stale, setStale] = useState(false)

  useEffect(() => {
    if (!import.meta.env.PROD || !mine()) return
    const check = async () => {
      try {
        const html = await (await fetch('/', { cache: 'no-store' })).text()
        const live = html.match(BUNDLE)?.[0]
        if (live && live !== mine()) setStale(true)
      } catch { /* offline — try again later */ }
    }
    const id = setInterval(check, 5 * 60 * 1000)
    const onShow = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onShow)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onShow) }
  }, [])

  if (!stale) return null
  return (
    <div role="status" className="fixed bottom-5 left-1/2 z-[95] flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#1a0b12] py-2 pl-5 pr-2 text-[13.5px] font-semibold text-[#fff6ea] shadow-[0_18px_40px_rgba(26,11,18,0.35)]">
      A new version of the CRM is available.
      <button type="button" onClick={() => window.location.reload()}
        className="inline-flex items-center gap-1.5 rounded-full bg-[#ff6b1a] px-4 py-2 text-[13px] font-bold text-[#1a0b12] hover:brightness-110">
        <RefreshCw size={14} /> Refresh
      </button>
    </div>
  )
}
