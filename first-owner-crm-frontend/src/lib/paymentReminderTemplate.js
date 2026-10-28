/* ---------------------------------------------------------------------------
 * paymentReminderTemplate.js — client ko bhejne wala Payment Reminder (A4).
 *
 * Ye invoice nahi hai — invoice bill banata hai, ye sirf "itna baaki hai, is
 * din tak bhej dijiye" kehta hai. Isliye layout bhi alag rakha:
 *
 *   1. brand band + header (logo, company, contact)
 *   2. hero — due amount bada, due date aur status pill saath me
 *   3. progress — kitna chuka, kitna baaki
 *   4. hisaab ki teen line
 *   5. "How to pay" — bank transfer / UPI QR / kuch aur, numbered
 *   6. note, thank-you, signature, contact strip
 *
 * Logo lib/brand.js se (data-URI) — print me bina internet ke bhi aata hai.
 * ------------------------------------------------------------------------- */
import { logoDataUri } from './brand.js'
import PAYMENT_QR from '../assets/paymentQr.js'
import { amountInWords, TEAL } from './invoiceMasterTemplate.js'

const INK = '#16181A'
const MUTED = '#6B7280'
const SOFT = '#4B5563'
const LINE = '#E5E7EB'
const DUE = '#B4402F'          // gehra laal — halka rang print me dab jaata hai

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
  if (!iso) return null
  const diff = Math.round((new Date(iso) - new Date(new Date().toISOString().slice(0, 10))) / 86400000)
  if (Number.isNaN(diff)) return null
  if (diff < 0) return { text: `${Math.abs(diff)} days overdue`, late: true }
  if (diff === 0) return { text: 'Due today', late: true }
  if (diff === 1) return { text: 'Due tomorrow', late: false }
  return { text: `${diff} days remaining`, late: false }
}

const STYLE = `
  @page { size: A4 portrait; margin: 0; }
  *{box-sizing:border-box;margin:0;padding:0}
  body{
    font-family:'Inter','Segoe UI',system-ui,-apple-system,Helvetica,Arial,sans-serif;
    color:${INK};background:#EEF0F3;padding:24px;-webkit-font-smoothing:antialiased;
  }
  .sheet{
    width:210mm;min-height:297mm;margin:0 auto;background:#fff;position:relative;
    padding:0 16mm 14mm;box-shadow:0 18px 50px rgba(0,0,0,.10);
    display:flex;flex-direction:column;
  }
  .band{height:5px;background:${TEAL};margin:0 -16mm 0}
  .band i{display:block;height:100%;width:34%;background:${DUE}}

  h4{font-size:8px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:${MUTED}}
  .r{text-align:right}

  /* ---- header ---- */
  .head{display:flex;justify-content:space-between;align-items:flex-start;gap:24px;padding-top:14mm}
  .head .brand{display:flex;align-items:flex-start;gap:11px}
  .head .brand img{width:40px;height:40px;display:block}
  .head .brand h1{font-size:13.5px;font-weight:700;letter-spacing:.055em;text-transform:uppercase;line-height:1.35}
  .head .brand p{font-size:9px;color:${MUTED};margin-top:3px;line-height:1.6}
  .head .title{text-align:right;flex-shrink:0}
  .head .title h2{font-size:17px;font-weight:300;letter-spacing:.2em;text-transform:uppercase;white-space:nowrap}
  .head .title .rule{width:46px;height:2px;background:${TEAL};margin:7px 0 9px auto}
  .head .title table{margin-left:auto;border-collapse:collapse}
  .head .title td{font-size:9px;padding:1px 0 1px 12px;color:${MUTED};text-align:right}
  .head .title td.v{color:${INK};font-weight:600}

  /* ---- hero ---- */
  .hero{
    margin-top:18px;display:flex;border:1px solid ${LINE};border-radius:4px;overflow:hidden;
  }
  .hero .due{flex:1.35;padding:17px 20px;background:rgba(180,64,47,.05);border-left:3px solid ${DUE}}
  .hero .due .amt{font-size:32px;font-weight:700;color:${DUE};line-height:1;margin-top:7px;white-space:nowrap}
  .hero .due .words{font-size:9px;color:${MUTED};margin-top:8px;line-height:1.5}
  .hero .by{flex:1;padding:17px 20px;border-left:1px solid ${LINE};display:flex;flex-direction:column}
  .hero .by .date{font-size:15px;font-weight:700;margin-top:7px;white-space:nowrap}
  .hero .by .pill{
    align-self:flex-start;margin-top:9px;padding:4px 10px;border-radius:999px;
    font-size:8px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;
  }
  .hero .by .pill.late{background:${DUE};color:#fff}
  .hero .by .pill.ok{background:rgba(39,155,119,.12);color:${TEAL}}
  .hero .by .for{margin-top:auto;padding-top:12px;font-size:9px;color:${MUTED};line-height:1.6}
  .hero .by .for b{display:block;color:${INK};font-size:10.5px;font-weight:700;margin-top:2px}

  /* ---- progress ---- */
  .prog{margin-top:18px}
  .bar{height:8px;border-radius:999px;background:#EDEFF2;overflow:hidden;margin-top:8px;display:flex}
  .bar i{display:block;height:100%;background:${TEAL}}
  .bar u{display:block;height:100%;flex:1;background:rgba(180,64,47,.22)}
  .legend{display:flex;justify-content:space-between;margin-top:7px;font-size:9px;color:${MUTED}}
  .legend b{color:${INK};font-weight:700}

  /* ---- hisaab ---- */
  table.br{width:100%;border-collapse:collapse;margin-top:22px}
  table.br thead th{
    background:rgba(39,155,119,.07);font-size:8px;font-weight:700;letter-spacing:.14em;
    text-transform:uppercase;color:${MUTED};padding:9px 12px;text-align:left;border-bottom:1px solid ${LINE};
  }
  table.br thead th.r{text-align:right}
  table.br tbody td{padding:10px 12px;font-size:10.5px;color:${SOFT};border-bottom:1px solid #F3F4F6}
  table.br tbody td.k{color:${INK};font-weight:500}
  table.br tbody td small{display:block;color:${MUTED};font-size:9px;margin-top:2px}
  table.br tbody tr.due td{
    font-weight:700;color:${DUE};font-size:12px;border-bottom:none;
    background:rgba(180,64,47,.05);
  }

  /* ---- how to pay ---- */
  .pay{margin-top:22px;padding-top:16px;border-top:1px solid ${LINE};display:flex;gap:22px}
  .pay .ways{flex:1;min-width:0}
  .way{display:flex;gap:10px;margin-top:11px}
  .way .n{
    width:17px;height:17px;border-radius:999px;background:${TEAL};color:#fff;flex-shrink:0;
    font-size:9px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:1px;
  }
  .way h5{font-size:10px;font-weight:700;letter-spacing:.03em;margin-bottom:3px}
  .way .row{display:flex;gap:8px;font-size:10px;line-height:1.75;color:${SOFT}}
  .way .row span{min-width:66px;color:${MUTED}}
  .way .row b{font-weight:600;color:${INK};word-break:break-all}
  .way p{font-size:10px;line-height:1.7;color:${SOFT}}
  .pay .qr{width:132px;flex-shrink:0;text-align:center;border:1px solid ${LINE};border-radius:4px;padding:11px 9px}
  .pay .qr img{width:104px;height:104px;display:block;margin:0 auto}
  .pay .qr p{font-size:8px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${MUTED};margin-top:8px}

  /* ---- note + footer ---- */
  .note{margin-top:18px;padding:11px 14px;border-radius:4px;background:#F8F9FA;border:1px solid ${LINE}}
  .note h4{margin-bottom:5px}
  .note p{font-size:9.5px;line-height:1.75;color:${SOFT}}
  .foot{margin-top:auto;padding-top:22px}
  .sign{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;
    padding-top:16px;border-top:1px solid ${LINE}}
  .sign .thanks{font-size:12px;font-weight:700;color:${TEAL}}
  .sign .thanks + p{font-size:9.5px;color:${SOFT};margin-top:3px;line-height:1.7}
  .sign .for{text-align:right;font-size:9px;color:${MUTED};flex-shrink:0}
  .sign .for b{display:block;font-size:10.5px;color:${INK};margin-bottom:24px;font-weight:700}
  .contact{margin-top:14px;padding-top:11px;border-top:1px solid ${LINE};
    display:flex;gap:22px;flex-wrap:wrap;font-size:9px;color:${MUTED}}
  .contact b{color:${INK};font-weight:600}

  @media print{
    body{background:#fff;padding:0}
    .sheet{width:auto;min-height:auto;margin:0;box-shadow:none;padding:0 16mm 14mm}
    .hero,.pay,.foot,table.br{page-break-inside:avoid}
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
  const firm = c.name || 'First Owner Media LLP'

  const bankRows = [
    ['Account', c.holder],
    ['Bank', [c.bankName, c.branch && `(${c.branch})`].filter(Boolean).join(' ')],
    ['A/c No.', c.accountNo],
    ['IFSC', c.ifsc],
  ].filter(([, v]) => String(v || '').trim())
    .map(([k, v]) => `<div class="row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`)
    .join('')

  const address = [c.address1, c.address2, [c.city, c.pincode].filter(Boolean).join(' - '),
    [c.state, c.country].filter(Boolean).join(', ')]
    .filter((l) => String(l || '').trim()).map(esc).join(' &middot; ')

  const contact = [
    c.phone && `<span><b>Phone</b> ${esc(c.phone)}</span>`,
    c.email && `<span><b>Email</b> ${esc(c.email)}</span>`,
    c.website && `<span><b>Web</b> ${esc(c.website)}</span>`,
  ].filter(Boolean).join('')

  const noteLines = lines(d.note)
  const paidRows = Number(d.installments) || 0

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Payment Reminder — ${esc(d.client || '')}</title>
<style>${STYLE}</style></head>
<body><div class="sheet">

  <div class="band"><i></i></div>

  <div class="head">
    <div class="brand">
      <img src="${logo}" alt="">
      <div>
        <h1>${esc(firm)}</h1>
        ${address ? `<p>${address}</p>` : ''}
        ${c.gstin ? `<p>GSTIN: ${esc(c.gstin)}</p>` : ''}
      </div>
    </div>
    <div class="title">
      <h2>Payment Reminder</h2>
      <div class="rule"></div>
      <table>
        ${d.ref ? `<tr><td>Reference</td><td class="v">${esc(String(d.ref).replace(/^Ref:\s*/i, ''))}</td></tr>` : ''}
        <tr><td>Issued on</td><td class="v">${esc(niceDate(d.issueDate) || '—')}</td></tr>
        ${d.regNo ? `<tr><td>Order No.</td><td class="v">${esc(d.regNo)}</td></tr>` : ''}
      </table>
    </div>
  </div>

  <div class="hero">
    <div class="due">
      <h4>Amount Payable Now</h4>
      <div class="amt">&#8377; ${money(due)}</div>
      <div class="words">${esc(amountInWords(due))}</div>
    </div>
    <div class="by">
      <h4>Pay On or Before</h4>
      <div class="date">${esc(niceDate(d.dueDate) || 'At the earliest')}</div>
      ${tag ? `<div class="pill ${tag.late ? 'late' : 'ok'}">${esc(tag.text)}</div>` : ''}
      <div class="for">
        Reminder for
        <b>${esc(d.client || '—')}</b>
        ${d.service ? esc(d.service) : ''}
      </div>
    </div>
  </div>

  <div class="prog">
    <h4>Payment Progress</h4>
    <div class="bar"><i style="width:${paidPct}%"></i><u></u></div>
    <div class="legend">
      <span>Paid <b>&#8377; ${money(received)}</b> of &#8377; ${money(total)}</span>
      <span><b>${paidPct}%</b> complete &middot; balance &#8377; ${money(total - received)}</span>
    </div>
  </div>

  <table class="br">
    <thead><tr><th>Particulars</th><th class="r">Amount (INR)</th></tr></thead>
    <tbody>
      <tr>
        <td class="k">Total agreed value${d.service ? `<small>${esc(d.service)}</small>` : ''}</td>
        <td class="r">${money(total)}</td>
      </tr>
      <tr>
        <td class="k">Received till date${paidRows ? `<small>${paidRows} payment${paidRows > 1 ? 's' : ''} received</small>` : ''}</td>
        <td class="r">${money(received)}</td>
      </tr>
      <tr class="due"><td>Balance payable now</td><td class="r">&#8377; ${money(due)}</td></tr>
    </tbody>
  </table>

  <div class="pay">
    <div class="ways">
      <h4>How to Pay</h4>
      <div class="way">
        <div class="n">1</div>
        <div>
          <h5>Bank Transfer (NEFT / IMPS / RTGS)</h5>
          ${bankRows || `<div class="row"><span>Bank</span><b>Details on request</b></div>`}
        </div>
      </div>
      <div class="way">
        <div class="n">2</div>
        <div>
          <h5>UPI</h5>
          ${c.upiId ? `<div class="row"><span>UPI ID</span><b>${esc(c.upiId)}</b></div>` : ''}
          <p>Saath me diya QR scan karke kisi bhi UPI app se pay kar sakte hain.</p>
        </div>
      </div>
      <div class="way">
        <div class="n">3</div>
        <div>
          <h5>Payment ke baad</h5>
          <p>Screenshot ya UTR bhej dijiye — receipt turant bhej denge.</p>
        </div>
      </div>
    </div>
    <div class="qr">
      <img src="${qr}" alt="Scan and pay">
      <p>Scan &amp; Pay</p>
    </div>
  </div>

  ${noteLines.length ? `<div class="note"><h4>Note</h4><p>${noteLines.join('<br>')}</p></div>` : ''}

  <div class="foot">
    <div class="sign">
      <div>
        <p class="thanks">Thank you for your business.</p>
        <p>This is a reminder, not a tax invoice. If payment has already been made, please ignore this message.</p>
      </div>
      <div class="for">
        <b>For ${esc(firm)}</b>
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
