import { useMemo } from 'react'
import { motion } from 'motion/react'
import { Cake, MessageCircle, Gift, PartyPopper } from 'lucide-react'
import { useCrmCollection } from '../../lib/useCrmCollection'
import { openWhatsApp } from '../../lib/exportCSV'

/*
 * BirthdayPanel — dashboard card jo "aaj/is hafte kiska birthday hai" dikhata hai.
 * Registration form DOB leta hi hai (customer_registrations me people[].dob),
 * customers me bhi dob/birthday ho sakta hai. Ek click me WhatsApp wish.
 */

const COMPANY = 'First Owner'
const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10)

// Kisi bhi DOB format se {month, day} nikaalo (year ignore)
const monthDay = (v) => {
  const s = String(v || '').trim()
  if (!s) return null
  // YYYY-MM-DD ya DD/MM/YYYY ya DD-MM-YYYY
  let m, d
  let mt = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (mt) { m = +mt[2]; d = +mt[3] }
  else {
    mt = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/)
    if (mt) { d = +mt[1]; m = +mt[2] }
    else {
      const dt = new Date(s)
      if (Number.isNaN(dt.getTime())) return null
      m = dt.getMonth() + 1; d = dt.getDate()
    }
  }
  if (!m || !d || m > 12 || d > 31) return null
  return { m, d }
}

// Aaj se kitne din door (0 = aaj, 1 = kal…), agle 7 din me hai to number, warna null
const daysAway = (md) => {
  if (!md) return null
  const now = new Date(); now.setHours(0, 0, 0, 0)
  for (let i = 0; i <= 7; i++) {
    const dt = new Date(now); dt.setDate(now.getDate() + i)
    if (dt.getMonth() + 1 === md.m && dt.getDate() === md.d) return i
  }
  return null
}

export default function BirthdayPanel() {
  const { rows: registrations } = useCrmCollection('customer_registrations')
  const { rows: customers } = useCrmCollection('customers')

  const people = useMemo(() => {
    const seen = new Set()
    const out = []
    const push = (name, mobile, dob) => {
      const md = monthDay(dob)
      const away = daysAway(md)
      if (away === null) return
      const key = `${last10(mobile) || name}`
      if (seen.has(key)) return
      seen.add(key)
      out.push({ name: name || 'Customer', mobile, away })
    }
    // Registration forms — har person ka dob
    registrations.forEach((r) => {
      const list = Array.isArray(r.people) ? r.people : []
      list.forEach((p) => push(p.name, p.mobile, p.dob))
      if (!list.length) push(r.name || r.customer, r.mobile, r.dob || r.birthday)
    })
    // Customers master
    customers.forEach((c) => push(c.name, c.mobile, c.dob || c.birthday || c.dateOfBirth))
    return out.sort((a, b) => a.away - b.away)
  }, [registrations, customers])

  const wish = (p) => {
    const msg = `Happy Birthday ${p.name}! 🎉🎂\n\n${COMPANY} parivaar ki taraf se aapko janamdin ki dher saari shubhkamnaayein! Aapka saal khushiyon aur nayi growth se bhara rahe. 🚀✨\n\nKabhi naya project plan karein to hum yaad rakhenge — special birthday discount aapka intezaar kar raha hai! 🎁`
    openWhatsApp(p.mobile || '', msg)
  }

  if (people.length === 0) return null // koi birthday nahi to card hi na dikhe

  const label = (away) => away === 0 ? 'Aaj! 🎂' : away === 1 ? 'Kal' : `${away} din me`

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
      className="glass-strong glass-sheen depth-2 overflow-hidden rounded-3xl"
    >
      <div className="flex items-center gap-2.5 border-b border-white/50 bg-gradient-to-r from-fuchsia-500/10 to-pink-500/10 px-5 py-3.5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white shadow-sm">
          <Cake size={17} />
        </div>
        <div>
          <h3 className="text-[15px] font-extrabold tracking-tight text-slate-800">Birthdays</h3>
          <p className="text-[11.5px] font-medium text-slate-500">Aaj aur agle 7 din — ek click me wish bhejo 🎁</p>
        </div>
        <span className="ml-auto flex items-center gap-1 rounded-full bg-fuchsia-500/12 px-2.5 py-1 text-[11px] font-bold text-fuchsia-600">
          <PartyPopper size={12} /> {people.length}
        </span>
      </div>
      <div className="scroll-area max-h-72 space-y-1.5 overflow-y-auto p-2.5">
        {people.map((p, i) => (
          <div key={i} className="flex items-center justify-between gap-3 rounded-2xl bg-white/45 px-4 py-2.5 hover:bg-white/70 transition-colors">
            <div className="flex min-w-0 items-center gap-3">
              <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-extrabold ${
                p.away === 0 ? 'bg-fuchsia-500 text-white' : 'bg-fuchsia-500/12 text-fuchsia-600'
              }`}>
                {p.away === 0 ? <Gift size={16} /> : (p.name[0] || '?').toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold text-slate-800">{p.name}</p>
                <p className="text-[11px] font-semibold text-fuchsia-600">{label(p.away)}{p.mobile ? ` · ${p.mobile}` : ''}</p>
              </div>
            </div>
            <button onClick={() => wish(p)}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500/12 px-3 py-2 text-[12px] font-bold text-emerald-700 hover:bg-emerald-500/20 transition-colors">
              <MessageCircle size={13} /> Wish
            </button>
          </div>
        ))}
      </div>
    </motion.div>
  )
}
