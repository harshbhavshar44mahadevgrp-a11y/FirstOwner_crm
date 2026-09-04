/* ---------------------------------------------------------------------------
 * paymentReminderTemplate.js — client ko bhejne wala Payment Reminder (A4).
 *
 * Ye invoice nahi hai — invoice bill banata hai, ye sirf "itna baaki hai, is
 * din tak bhej dijiye" kehta hai. Isliye layout bhi alag: sabse upar due
 * amount ka bada block, uske neeche kitna chuka diya wo progress bar, phir
 * hisaab, bank details aur Scan & Pay QR ek saath.
 *
 * Logo lib/brand.js se (data-URI) — print me bina internet ke bhi aata hai.
 * ------------------------------------------------------------------------- */
import { logoDataUri } from './brand.js'
import PAYMENT_QR from '../assets/paymentQr.js'
import { amountInWords, TEAL } from './invoiceMasterTemplate.js'

const INK = '#16181A'
const MUTED = '#6B7280'
const LINE = '#E5E7EB'
const DUE = '#B4402F'          // baaki amount ka gehra laal — halka nahi, print me dabta hai

const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const money = (n) =>
  (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const lines = (v) =>
  String(v ?? '').split(/\r?\n/).filter((l) => l.trim()).map((l) => esc(l))

/* 2026-09-07 → 07 Sep 2026 (client ko ISO date padhna nahi padta) */
const niceDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/* Aaj se kitne din — reminder ka pura point yahi ek line hai */
const dayNote = (iso) => {
  if (!iso) return ''
  const diff = Math.round((new Date(iso) - new Date(new Date().toISOString().slice(0, 10))) / 86400000)
  if (Number.isNaN(diff)) return ''
  if (diff < 0) return `${Math.abs(diff)} days overdue`
  if (diff === 0) return 'Due today'
  if (diff === 1) return 'Due tomorrow'
  return `${diff} days remaining`
}

const STYLE = `
  @page { size: A4 portrait; margin: 14mm 14mm 12mm; }
  *{box-sizing:border-box;margin:0;padding:0}
  body{
    font-family:'Inter','Segoe UI',system-ui,-apple-system,Helvetica,Arial,sans-serif;
    color:${INK};background:#F3F4F6;padding:24px;-webkit-font-smoothing:antialiased;
  }
  .sheet{
    width:210mm;min-height:297mm;margin:0 auto;background:#fff;
    padding:16mm 14mm 12mm;box-shadow:0 18px 50px rgba(0,0,0,.10);
    display:flex;flex-direction:column;
  }
  h4{font-size:8.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};margin-bottom:7px}
  .r{text-align:right}

  /* ---- header ---- */
  .head{display:flex;justify-content:space-between;align-items:flex-start;gap:24px}
  .head .brand{display:flex;align-items:center;gap:11px}
  .head .brand img{width:38px;height:38px;display:block}
  .head .brand h1{font-size:13.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
  .head .brand p{font-size:9.5px;color:${MUTED};margin-top:2px;letter-spacing:.04em}
  .head .title{text-align:right}
  .head .title h2{font-size:19px;font-weight:300;letter-spacing:.2em;text-transform:uppercase}
  .head .title .rule{width:52px;height:2px;background:${TEAL};margin-left:auto;margin-top:7px}
  .head .title .ref{font-size:9.5px;color:${MUTED};margin-top:9px;letter-spacing:.04em}

  /* ---- due hero ---- */
  .hero{
    margin-top:24px;border:1px solid ${LINE};border-left:3px solid ${DUE};border-radius:3px;
    padding:18px 20px;display:flex;justify-content:space-between;align-items:flex-end;gap:20px;
    background:rgba(180,64,47,.045);
  }
  .hero .amt{font-size:31px;font-weight:700;color:${DUE};line-height:1;margin-top:6px;white-space:nowrap}
  .hero .words{font-size:9.5px;color:${MUTED};margin-top:7px}
  .hero .by{text-align:right}
  .hero .by .date{font-size:14px;font-weight:700;margin-top:5px;white-space:nowrap}
  .hero .by .tag{
    display:inline-block;margin-top:8px;padding:4px 9px;border-radius:999px;
    background:${DUE};color:#fff;font-size:8.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;
  }

  /* ---- progress ---- */
  .prog{margin-top:20px}
  .bar{height:7px;border-radius:999px;background:#EDEFF2;overflow:hidden;margin-top:8px}
  .bar i{display:block;height:100%;background:${TEAL}}
  .legend{display:flex;justify-content:space-between;margin-top:7px;font-size:9.5px;color:${MUTED}}
  .legend b{color:${INK}}

  /* ---- parties ---- */
  .parties{display:flex;gap:34px;margin-top:24px;padding-top:18px;border-top:1px solid ${LINE}}
  .parties section{flex:1;min-width:0}
  .party .who{font-size:12.5px;font-weight:700;margin-bottom:3px;word-wrap:break-word}
  .party div{font-size:10.5px;line-height:1.65;color:#374151;word-wrap:break-word}

  /* ---- breakdown ---- */
  table.br{width:100%;border-collapse:collapse;margin-top:24px}
  table.br thead th{
    background:rgba(39,155,119,.07);font-size:8.5px;font-weight:700;letter-spacing:.12em;
    text-transform:uppercase;padding:9px 10px;text-align:left;border-bottom:1px solid ${LINE};
  }
  table.br tbody td{padding:10px;font-size:10.5px;color:#374151;border-bottom:1px solid #F3F4F6}
  table.br tbody td.k{color:${INK};font-weight:500}
  table.br tbody tr.due td{font-weight:700;color:${DUE};font-size:11.5px;border-bottom:none}

  /* ---- pay block ---- */
  .pay{display:flex;gap:20px;margin-top:24px;padding-top:18px;border-top:1px solid ${LINE}}
  .pay .bank{flex:1;min-width:0}
  .pay .bank .row{display:flex;gap:8px;font-size:10.5px;line-height:1.8;color:#374151}
  .pay .bank .row span{min-width:74px;color:${MUTED}}
  .pay .bank .row b{font-weight:600;color:${INK};word-break:break-all}
  .pay .qr{width:150px;text-align:center;flex-shrink:0}
  .pay .qr img{width:118px;height:118px;border:1px solid ${LINE};border-radius:3px;padding:5px;background:#fff}
  .pay .qr p{font-size:8.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${MUTED};margin-top:7px}

  /* ---- note + footer ---- */
  .note{margin-top:20px;padding:12px 14px;border-radius:3px;background:#F8F9FA;border:1px solid ${LINE}}
  .note p{font-size:10px;line-height:1.75;color:#4B5563}
  .foot{margin-top:auto;padding-top:22px}
  .sign{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;
    padding-top:18px;border-top:1px solid ${LINE}}
  .sign .thanks{font-size:12.5px;font-weight:700;color:${TEAL}}
  .sign .thanks + p{font-size:10px;color:#4B5563;margin-top:3px}
  .sign .for{text-align:right;font-size:10px;color:${MUTED}}
  .sign .for b{display:block;font-size:11px;color:${INK};margin-bottom:26px;font-weight:700}
  .contact{margin-top:16px;padding-top:12px;border-top:1px solid ${LINE};
    display:flex;gap:26px;flex-wrap:wrap;font-size:9.5px;color:${MUTED}}

  @media print{
    body{background:#fff;padding:0}
    .sheet{width:auto;min-height:auto;margin:0;padding:0;box-shadow:none}
    .hero,.pay,.foot{page-break-inside:avoid}
  }
`

export function reminderHTML(d = {}) {
  const c = d.company || {}
  const logo = logoDataUri({ f: INK, o: TEAL, padding: 0.04 })
  const qrOverride = String(d.paymentQr || c.paymentQr || '')
  const qr = qrOverride.startsWith('data:image') ? qrOverride : PAYMENT_QR

  const total = Number(d.total) || 0
  const received = Number(d.received) || 0
  const due = Number(d.due) || 0
  const paidPct = total > 0 ? Math.max(0, Math.min(100, Math.round((received / total) * 100))) : 0
  const tag = dayNote(d.dueDate)

  const bankRows = [
    ['Bank', [c.bankName, c.branch && `(${c.branch})`].filter(Boolean).join(' ')],
    ['Account', c.holder],
    ['A/c No.', c.accountNo],
    ['IFSC', c.ifsc],
    ['UPI ID', c.upiId],
  ].filter(([, v]) => String(v || '').trim())
    .map(([k, v]) => `<div class="row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`)
    .join('')

  const address = [c.address1, c.address2, [c.city, c.pincode].filter(Boolean).join(' - '),
    [c.state, c.country].filter(Boolean).join(', ')]
    .filter((l) => String(l || '').trim())
    .map((l) => `<div>${esc(l)}</div>`).join('')

  const contact = [c.phone, c.email, c.website].filter(Boolean)
    .map((v) => `<span>${esc(v)}</span>`).join('')

  const noteLines = lines(d.note)

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Payment Reminder ${esc(d.ref || '')} — ${esc(d.client || '')}</title>
<style>${STYLE}</style></head>
<body><div class="sheet">

  <div class="head">
    <div class="brand">
      <img src="${logo}" alt="">
      <div>
        <h1>${esc(c.name || 'First Owner Media LLP')}</h1>
        ${c.gstin ? `<p>GSTIN: ${esc(c.gstin)}</p>` : ''}
      </div>
    </div>
    <div class="title">
      <h2>Payment Reminder</h2>
      <div class="rule"></div>
      <div class="ref">${esc(d.ref || '')}${d.issueDate ? ` &middot; ${esc(niceDate(d.issueDate))}` : ''}</div>
    </div>
  </div>

  <div class="hero">
    <div>
      <h4>Amount Payable Now</h4>
      <div class="amt">&#8377; ${money(due)}</div>
      <div class="words">${esc(amountInWords(due))}</div>
    </div>
    <div class="by">
      <h4>Pay On or Before</h4>
      <div class="date">${esc(niceDate(d.dueDate) || 'At the earliest')}</div>
      ${tag ? `<div class="tag">${esc(tag)}</div>` : ''}
    </div>
  </div>

  <div class="prog">
    <h4>Payment Progress</h4>
    <div class="bar"><i style="width:${paidPct}%"></i></div>
    <div class="legend">
      <span>Paid <b>&#8377; ${money(received)}</b> of &#8377; ${money(total)}</span>
      <span><b>${paidPct}%</b> complete</span>
    </div>
  </div>

  <div class="parties">
    <section class="party">
      <h4>Reminder For</h4>
      <div class="who">${esc(d.client || '—')}</div>
      ${d.regNo ? `<div>Order Ref: ${esc(d.regNo)}</div>` : ''}
      ${d.service ? `<div>${esc(d.service)}</div>` : ''}
    </section>
    <section class="party">
      <h4>From</h4>
      <div class="who">${esc(c.name || 'First Owner Media LLP')}</div>
      ${address}
    </section>
  </div>

  <table class="br">
    <thead><tr><th>Particulars</th><th class="r">Amount (INR)</th></tr></thead>
    <tbody>
      <tr><td class="k">Total agreed value${d.service ? ` — ${esc(d.service)}` : ''}</td><td class="r">${money(total)}</td></tr>
      <tr><td class="k">Received till date${d.installments ? ` (${esc(d.installments)} payment${Number(d.installments) > 1 ? 's' : ''})` : ''}</td><td class="r">${money(received)}</td></tr>
      <tr class="due"><td>Balance payable now</td><td class="r">&#8377; ${money(due)}</td></tr>
    </tbody>
  </table>

  <div class="pay">
    <div class="bank">
      <h4>Bank Transfer</h4>
      ${bankRows || `<div class="row"><span>Bank</span><b>Details on request</b></div>`}
    </div>
    <div class="qr">
      <img src="${qr}" alt="Scan and pay">
      <p>Scan &amp; Pay &middot; UPI</p>
    </div>
  </div>

  ${noteLines.length ? `<div class="note"><p>${noteLines.join('<br>')}</p></div>` : ''}

  <div class="foot">
    <div class="sign">
      <div>
        <p class="thanks">Thank you for your business.</p>
        <p>Payment ke baad screenshot bhej dijiye — receipt turant bhej denge.</p>
      </div>
      <div class="for">
        <b>For ${esc(c.name || 'First Owner Media LLP')}</b>
        Authorised Signatory
      </div>
    </div>
    ${contact ? `<div class="contact">${contact}</div>` : ''}
  </div>

</div></body></html>`
}

/* Naya window me kholta hai aur print dialog laata hai (PDF wahin se save). */
export function openReminderPrint(d) {
  const w = window.open('', '_blank', 'width=900,height=1000')
  if (!w) return false
  w.document.write(reminderHTML(d))
  w.document.close()
  w.focus()
  setTimeout(() => w.print(), 350)
  return true
}
