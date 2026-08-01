import { useMemo, useState } from 'react'
import { Gift, Copy, Check, MessageCircle, TicketPercent, BadgeCheck } from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { useCrmUI } from '../../context/CrmUI'
import { formatINR } from '../../lib/format'

/*
 * ReferralCreditSection — Customer Detail modal ka referral + credit note block.
 *
 * Referral code customer ki id se DERIVE hota hai (kahin store nahi karna
 * padta, har jagah same nikalta hai). Customer ko share karo — neeche uske
 * credit notes dikhte hain.
 */

// Deterministic code: same customer → hamesha same code (djb2 hash → base36)
export function referralCodeFor(customer) {
  const id = String(customer?.id || '')
  if (!id) return ''
  let h = 5381
  for (let i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0
  return 'FO-' + h.toString(36).toUpperCase().padStart(4, '0').slice(-4)
}

export default function ReferralCreditSection({ customer }) {
  const { toast } = useCrmUI()
  const { rows: creditNotes, update: updateNote } = useCrmCollection('credit_notes')
  const [copied, setCopied] = useState(false)

  const code = referralCodeFor(customer)

  // Is customer ke credit notes (mobile ya naam se match)
  const myNotes = useMemo(() => {
    const mob = String(customer?.mobile || '').trim()
    const name = String(customer?.name || '').trim().toLowerCase()
    return creditNotes.filter((cn) =>
      (mob && String(cn.mobile || '').trim() === mob) ||
      (name && String(cn.customer || '').trim().toLowerCase() === name)
    )
  }, [creditNotes, customer])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true); setTimeout(() => setCopied(false), 1500)
      toast('Referral code copy ho gaya', 'success')
    } catch { toast('Copy nahi ho paya', 'error') }
  }

  const shareWhatsApp = () => {
    const msg = `Namaste ${customer?.name || ''}! 🙏\n\nAapka First Owner referral code: *${code}*\n\nApne jaan-pehchaan walon ko humare paas bhejein — kaam shuru karte waqt ye code batayein. Aapko har referral ka credit milega! 🎁`
    const mob = String(customer?.mobile || '').replace(/\D/g, '')
    window.open(`https://wa.me/${mob.length === 10 ? '91' + mob : mob}?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const markUsed = async (cn) => {
    try {
      await updateNote(cn.id, { status: 'Used', usedAt: new Date().toISOString().slice(0, 10) })
      toast(`Credit note ₹${formatINR(cn.amount)} used mark ho gaya`, 'success')
    } catch (e) { toast(e.message, 'error') }
  }

  const activeNotes = myNotes.filter((cn) => cn.status === 'Active')
  const usedNotes = myNotes.filter((cn) => cn.status !== 'Active')

  return (
    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {/* Referral card */}
      <div className="rounded-xl border border-violet-200/70 bg-violet-500/[0.06] p-3.5">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-violet-600">
          <Gift size={12} /> Referral Program
        </p>
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-violet-600 px-3 py-1.5 font-mono text-[15px] font-extrabold tracking-wider text-white">
            {code || '—'}
          </span>
          <button onClick={copy}
            className="grid h-8 w-8 place-items-center rounded-lg bg-white/70 text-slate-500 hover:text-violet-600 transition-colors">
            {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
          </button>
          <button onClick={shareWhatsApp} title="Customer ko WhatsApp pe code bhejo"
            className="grid h-8 w-8 place-items-center rounded-lg bg-white/70 text-slate-500 hover:text-emerald-600 transition-colors">
            <MessageCircle size={14} />
          </button>
        </div>
        <p className="mt-2.5 text-[12px] font-semibold text-slate-600">
          Ye code customer ko share karo — naye client aane par credit yahan
          Credit Notes me dikhega.
        </p>
      </div>

      {/* Credit notes card */}
      <div className="rounded-xl border border-emerald-200/70 bg-emerald-500/[0.06] p-3.5">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-600">
          <TicketPercent size={12} /> Credit Notes
        </p>
        {myNotes.length === 0 ? (
          <p className="text-[12px] font-medium text-slate-500">
            Koi credit note nahi. (Cancellation pe "Credit Note" chuno to yahan dikhega.)
          </p>
        ) : (
          <div className="scroll-area max-h-36 space-y-1.5 overflow-y-auto">
            {activeNotes.map((cn) => (
              <div key={cn.id} className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-2">
                <div>
                  <p className="text-[13px] font-extrabold text-emerald-700">₹{formatINR(cn.amount)}</p>
                  <p className="text-[10.5px] font-medium text-slate-500">
                    {cn.service || cn.reason || 'Credit'}{cn.expiresAt ? ` · valid till ${cn.expiresAt}` : ''}
                  </p>
                </div>
                <button onClick={() => markUsed(cn)}
                  className="flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/20 transition-colors">
                  <BadgeCheck size={12} /> Use
                </button>
              </div>
            ))}
            {usedNotes.map((cn) => (
              <div key={cn.id} className="flex items-center justify-between rounded-lg bg-white/40 px-3 py-2 opacity-60">
                <div>
                  <p className="text-[13px] font-bold text-slate-500 line-through">₹{formatINR(cn.amount)}</p>
                  <p className="text-[10.5px] font-medium text-slate-400">{cn.status}{cn.usedAt ? ` · ${cn.usedAt}` : ''}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
