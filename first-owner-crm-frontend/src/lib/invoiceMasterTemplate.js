/* ---------------------------------------------------------------------------
 * invoiceMasterTemplate.js — FIRST OWNER MEDIA LLP ka Invoice Master.
 *
 * Ek hi fixed A4 layout. Data chhota ho ya lamba, spacing / hierarchy /
 * alignment kabhi nahi badalte — sirf rows badhte-ghat te hain.
 *
 * Logo lib/brand.js se aata hai (pure SVG, data-URI) — print window bina
 * internet ke bhi logo dikhata hai.
 * ------------------------------------------------------------------------- */
import { logoDataUri } from './brand.js'
// First Owner Media LLP ka UPI "Scan & Pay" QR (data-URI) — har invoice pe.
import PAYMENT_QR from '../assets/paymentQr.js'

/* Logo ka muted teal — accent yahin se aata hai, kahin aur hardcode mat karo */
export const TEAL = '#279B77'
const INK = '#16181A'
const MUTED = '#6B7280'
const LINE = '#E5E7EB'

const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

/* Multi-line text ko safe HTML lines me todta hai */
const lines = (v) =>
  String(v ?? '')
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => esc(l))

const money = (n) =>
  (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* ---- Amount in words (Indian numbering, paise ke saath) ---- */
export function amountInWords(value) {
  const total = Math.round((Number(value) || 0) * 100)
  const rupees = Math.floor(total / 100)
  const paise = total % 100
  if (!rupees && !paise) return 'Zero Rupees Only'

  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''))
  const three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x))

  const say = (n) => {
    let out = ''
    const cr = Math.floor(n / 10000000); n %= 10000000
    const la = Math.floor(n / 100000); n %= 100000
    const th = Math.floor(n / 1000); n %= 1000
    if (cr) out += say(cr) + ' Crore '
    if (la) out += three(la) + ' Lakh '
    if (th) out += three(th) + ' Thousand '
    if (n) out += three(n)
    return out.trim()
  }

  let out = rupees ? `${say(rupees)} Rupees` : ''
  if (paise) out += `${out ? ' and ' : ''}${two(paise)} Paise`
  return `${out} Only`.replace(/\s+/g, ' ')
}

/* ---- Har amount ek hi jagah se — UI aur print dono isi ko use karte hain ---- */
export function invoiceTotals(inv = {}) {
  const items = (inv.items || []).map((it) => ({
    ...it,
    amount: (Number(it.qty) || 0) * (Number(it.rate) || 0),
  }))
  const subtotal = items.reduce((s, it) => s + it.amount, 0)
  const pct = (r) => (subtotal * (Number(r) || 0)) / 100
  const cgst = pct(inv.cgstRate)
  const sgst = pct(inv.sgstRate)
  const igst = pct(inv.igstRate)
  return { items, subtotal, cgst, sgst, igst, grandTotal: subtotal + cgst + sgst + igst }
}

/* Address block — jo lines khaali hain wo chhod deta hai, layout nahi hilta */
function addressBlock(p = {}) {
  const cityLine = [p.city, p.pincode].filter(Boolean).join(' - ')
  const stateLine = [p.state, p.country].filter(Boolean).join(', ')
  return [p.address1, p.address2, cityLine, stateLine]
    .filter((l) => String(l || '').trim())
    .map((l) => `<div>${esc(l)}</div>`)
    .join('')
}

const STYLE = `
  @page { size: A4 portrait; margin: 14mm 14mm 12mm; }
  *{box-sizing:border-box;margin:0;padding:0}
  body{
    font-family:'Inter','Segoe UI',system-ui,-apple-system,Helvetica,Arial,sans-serif;
    color:${INK};background:#F3F4F6;padding:24px;
    -webkit-font-smoothing:antialiased;
  }
  .sheet{
    width:210mm;min-height:297mm;margin:0 auto;background:#fff;
    padding:16mm 14mm 12mm;box-shadow:0 18px 50px rgba(0,0,0,.10);
    display:flex;flex-direction:column;
  }

  /* ---- header ---- */
  .head{display:flex;justify-content:space-between;align-items:flex-start;gap:24px}
  .head .brand{display:flex;align-items:center;gap:11px}
  .head .brand img{width:38px;height:38px;display:block}
  .head .brand h1{font-size:13.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
  .head .title{text-align:right}
  .head .title h2{font-size:26px;font-weight:300;letter-spacing:.22em;text-transform:uppercase;color:${INK}}
  .head .title .rule{width:52px;height:2px;background:${TEAL};margin-left:auto;margin-top:7px}

  /* ---- meta + parties ---- */
  .meta{display:flex;justify-content:flex-end;gap:34px;margin-top:22px}
  .meta div{text-align:right}
  .parties{display:flex;gap:34px;margin-top:26px;padding-top:20px;border-top:1px solid ${LINE}}
  .parties section{flex:1;min-width:0}
  h4{font-size:8.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};margin-bottom:7px}
  .party .who{font-size:12.5px;font-weight:700;margin-bottom:3px;word-wrap:break-word}
  .party div{font-size:10.5px;line-height:1.65;color:#374151;word-wrap:break-word}
  .party .gst{margin-top:5px;font-weight:600;color:${INK}}
  .meta .k{font-size:8.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${MUTED}}
  .meta .v{font-size:11.5px;font-weight:600;margin-top:4px}

  /* ---- items ---- */
  table.items{width:100%;border-collapse:collapse;margin-top:26px}
  table.items thead th{
    background:rgba(39,155,119,.07);color:${INK};
    font-size:8.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;
    padding:9px 10px;text-align:left;border-bottom:1px solid ${LINE};
  }
  table.items tbody td{
    padding:11px 10px;font-size:10.5px;color:#374151;
    border-bottom:1px solid #F3F4F6;vertical-align:top;
  }
  table.items tbody td.desc{color:${INK};font-weight:500}
  .r{text-align:right}
  th.c,td.c{text-align:center}
  col.w-qty{width:52px}col.w-rate{width:104px}col.w-amt{width:118px}

  /* ---- totals ---- */
  .totals{display:flex;justify-content:flex-end;margin-top:18px}
  .totals table{width:266px;border-collapse:collapse}
  .totals td{padding:6px 0;font-size:10.5px;color:#4B5563}
  .totals td.r{color:${INK};font-weight:600}
  .grand{margin-top:10px;background:rgba(39,155,119,.10);border-radius:3px;
    padding:12px 14px;display:flex;justify-content:space-between;align-items:baseline;gap:16px}
  .grand span{font-size:9.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:${INK}}
  .grand strong{font-size:16px;font-weight:700;color:${INK};white-space:nowrap}

  .words{margin-top:20px;padding-top:14px;border-top:1px solid ${LINE}}
  .words p{font-size:11px;font-weight:600;margin-top:4px;color:${INK}}

  /* ---- footer ---- */
  .foot{margin-top:auto;padding-top:24px}
  .cols{display:flex;gap:28px;padding-top:18px;border-top:1px solid ${LINE}}
  .cols section{flex:1;min-width:0}
  .cols p{font-size:10px;line-height:1.7;color:#4B5563;word-wrap:break-word}
  .cols .thanks{font-size:12.5px;font-weight:700;color:${TEAL}}
  .qr{margin-top:10px;display:flex;align-items:center;gap:9px}
  .qr img{width:74px;height:74px;display:block;border:1px solid ${LINE};border-radius:3px;padding:3px;background:#fff}
  .qr span{font-size:8.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${MUTED}}
  .terms{margin-top:18px;padding-top:16px;border-top:1px solid ${LINE}}
  .terms ol{margin:0;padding-left:15px}
  .terms li{font-size:9.5px;line-height:1.75;color:#4B5563}
  .terms p{font-size:9.5px;line-height:1.75;color:#4B5563}
  .contact{margin-top:20px;padding-top:12px;border-top:1px solid ${LINE};
    display:flex;gap:26px;flex-wrap:wrap;font-size:9.5px;color:${MUTED}}

  @media print{
    body{background:#fff;padding:0}
    .sheet{width:auto;min-height:auto;margin:0;padding:0;box-shadow:none}
    table.items{page-break-inside:auto}
    table.items tr{page-break-inside:avoid}
    thead{display:table-header-group}
    .foot{page-break-inside:avoid}
  }
`

export function invoiceHTML(inv = {}) {
  const c = inv.company || {}
  const cl = inv.client || {}
  const t = invoiceTotals(inv)
  const logo = logoDataUri({ f: INK, o: TEAL, padding: 0.04 })
  // Har invoice pe company ka apna QR. Koi doosra QR chahiye to invoice/company
  // me paymentQr (data-URI) rakh do, warna built-in wala chhapta hai.
  const override = String(inv.paymentQr || c.paymentQr || '')
  const qr = override.startsWith('data:image') ? override : PAYMENT_QR

  const rows = t.items.length
    ? t.items.map((it) => `<tr>
        <td class="desc">${lines(it.description).join('<br>') || '&mdash;'}</td>
        <td class="c">${esc(it.qty ?? '')}</td>
        <td class="r">${money(it.rate)}</td>
        <td class="r">${money(it.amount)}</td>
      </tr>`).join('')
    : `<tr><td class="desc" colspan="4" style="color:${MUTED}">No items added.</td></tr>`

  // IGST sirf tab jab lagti ho — inter-state invoice.
  const taxRow = (label, rate, amount) =>
    `<tr><td>${esc(label)} (${Number(rate) || 0}%)</td><td class="r">${money(amount)}</td></tr>`

  const taxRows = [
    Number(inv.cgstRate) ? taxRow('CGST', inv.cgstRate, t.cgst) : '',
    Number(inv.sgstRate) ? taxRow('SGST', inv.sgstRate, t.sgst) : '',
    Number(inv.igstRate) ? taxRow('IGST', inv.igstRate, t.igst) : '',
  ].join('')

  const termsList = lines(inv.terms)
  const termsBlock = termsList.length
    ? `<div class="terms">
         <h4>Terms &amp; Conditions</h4>
         ${termsList.length > 1
           ? `<ol>${termsList.map((l) => `<li>${l}</li>`).join('')}</ol>`
           : `<p>${termsList[0]}</p>`}
       </div>`
    : ''

  const contact = [inv.phone || c.phone, inv.email || c.email, inv.website || c.website]
    .filter(Boolean)
    .map((v) => `<span>${esc(v)}</span>`)
    .join('')

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Invoice ${esc(inv.invoiceNo || '')} — ${esc(c.name || 'First Owner Media LLP')}</title>
<style>${STYLE}</style></head>
<body><div class="sheet">

  <div class="head">
    <div class="brand">
      <img src="${logo}" alt="">
      <h1>${esc(c.name || 'First Owner Media LLP')}</h1>
    </div>
    <div class="title">
      <h2>Invoice</h2>
      <div class="rule"></div>
    </div>
  </div>

  <div class="meta">
    <div><div class="k">Invoice No.</div><div class="v">${esc(inv.invoiceNo || '—')}</div></div>
    <div><div class="k">Invoice Date</div><div class="v">${esc(inv.invoiceDate || '—')}</div></div>
  </div>

  <div class="parties">
    <section class="party">
      <h4>Bill To</h4>
      <div class="who">${esc(cl.name || '—')}</div>
      ${addressBlock(cl)}
      ${cl.gstin ? `<div class="gst">GSTIN: ${esc(cl.gstin)}</div>` : ''}
    </section>
    <section class="party">
      <h4>From</h4>
      <div class="who">${esc(c.name || 'First Owner Media LLP')}</div>
      ${addressBlock(c)}
      ${c.gstin ? `<div class="gst">GSTIN: ${esc(c.gstin)}</div>` : ''}
    </section>
  </div>

  <table class="items">
    <colgroup><col><col class="w-qty"><col class="w-rate"><col class="w-amt"></colgroup>
    <thead><tr>
      <th>Description</th><th class="c">Qty</th><th class="r">Rate (INR)</th><th class="r">Amount (INR)</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals"><table>
    <tr><td>Subtotal</td><td class="r">${money(t.subtotal)}</td></tr>
    ${taxRows}
  </table></div>

  <div class="totals" style="margin-top:0">
    <div class="grand" style="width:266px">
      <span>Total (INR)</span><strong>&#8377; ${money(t.grandTotal)}</strong>
    </div>
  </div>

  <div class="words">
    <h4>Amount in Words</h4>
    <p>${esc(amountInWords(t.grandTotal))}</p>
  </div>

  <div class="foot">
    <div class="cols">
      <section>
        <h4>Payment Terms</h4>
        <p>${lines(inv.paymentTerms).join('<br>') || '&mdash;'}</p>
      </section>
      <section>
        <h4>Payment Options</h4>
        <p>${lines(inv.paymentOptions).join('<br>') || '&mdash;'}</p>
        ${qr ? `<div class="qr"><img src="${qr}" alt="Scan &amp; pay"><span>Scan &amp; Pay</span></div>` : ''}
      </section>
      <section>
        <h4>Thank You!</h4>
        <p class="thanks">Thank You!</p>
        <p>For your business.</p>
      </section>
    </div>
    ${termsBlock}
    ${contact ? `<div class="contact">${contact}</div>` : ''}
  </div>

</div></body></html>`
}

/* Naya window me kholta hai aur print dialog laata hai (PDF bhi yahin se). */
export function openInvoicePrint(inv) {
  const w = window.open('', '_blank', 'width=900,height=1000')
  if (!w) return false
  w.document.write(invoiceHTML(inv))
  w.document.close()
  w.focus()
  // Logo data-URI turant ready hota hai, phir bhi ek frame de dete hain.
  setTimeout(() => w.print(), 350)
  return true
}
