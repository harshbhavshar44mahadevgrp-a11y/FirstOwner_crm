import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

/**
 * Catches render errors in the page subtree so a single broken component
 * shows a readable error card instead of blanking the whole app (white screen).
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    // Surface it for debugging in the console too
    // eslint-disable-next-line no-console
    console.error('[First Owner CRM] Page crashed:', error, info)
  }

  componentDidUpdate(prevProps) {
    // Reset the boundary when navigating to a different page
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null })
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="mx-6 mt-2 grid place-items-center">
          <div className="glass-strong glass-sheen flex w-full max-w-lg flex-col items-center rounded-3xl px-8 py-14 text-center">
            <div className="mb-4 grid h-14 w-14 place-items-center rounded-3xl bg-gradient-to-br from-rose-500 to-red-500 text-white shadow-lg">
              <AlertTriangle size={26} />
            </div>
            <h2 className="text-[19px] font-extrabold tracking-tight text-slate-800">
              Is page me kuch gadbad ho gayi
            </h2>
            <p className="mt-2 max-w-md text-[13px] font-medium text-slate-500">
              Baaki CRM theek chal raha hai — sirf ye page load nahi ho paya. Neeche error detail
              hai.
            </p>
            <pre className="scroll-area mt-4 max-h-40 w-full overflow-auto rounded-xl bg-rose-500/8 px-3 py-2.5 text-left text-[11.5px] font-semibold leading-relaxed text-rose-600">
              {String(this.state.error?.message || this.state.error)}
            </pre>
            <button
              onClick={() => this.setState({ error: null })}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-600 to-accent-500 px-5 py-2.5 text-[13px] font-bold text-white shadow-lg"
            >
              <RotateCcw size={15} /> Retry
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
