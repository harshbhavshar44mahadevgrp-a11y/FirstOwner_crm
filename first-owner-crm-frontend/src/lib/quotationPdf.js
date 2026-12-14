/* Quotation PDF — opens a print-ready A4 quotation and the browser's
   "Save as PDF" dialog (same approach as the invoices; no PDF library needed).
   The page title becomes the suggested file name: "Quotation QT-… - Client".
   Internal notes are never printed. */
import { formatINR } from './format'
import { computeAmounts, num } from '../data/quotation'
import { logoDataUri } from './brand'
import { COMPANY, amountInWords } from './invoice'

const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const date = (iso) => {
  const d = new Date(String(iso || '').length === 10 ? `${iso}T00:00` : iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
const rupee = (n) => `₹${formatINR(n)}`
const list = (items, cls) => (items || []).filter((x) => String(x || '').trim())
  .map((x) => `<li class="${cls}">${esc(x)}</li>`).join('')

export function openQuotationPdf(q = {}) {
  const { subtotal, gstAmount, finalAmount } = computeAmounts(q)
  const discount = num(q.discount)
  const advance = num(q.advance)
  const balance = Math.max(0, finalAmount - advance)
  const qty = Math.max(1, num(q.persons) || 1)
  const no = q.quotationNo && q.quotationNo !== 'AUTO' ? q.quotationNo : 'Draft'
  const C = COMPANY
  const incl = list(q.inclusions, 'in')
  const excl = list(q.exclusions, 'ex')
  const terms = (q.terms || []).filter((x) => String(x || '').trim()).map((x) => `<li>${esc(x)}</li>`).join('')

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Quotation ${esc(no)} - ${esc(q.customerName || 'Client')}</title>
<style>
  @page{size:A4;margin:12mm}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',system-ui,-apple-system,sans-serif;color:#16181d;background:#eef0f3;padding:24px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .bar{max-width:794px;margin:0 auto 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12.5px;color:#5b6170}
  .bar button{border:0;cursor:pointer;font-weight:700;font-size:13px;padding:10px 18px;border-radius:10px;background:#16181d;color:#fff}
  .bar button.alt{background:#fff;color:#16181d;box-shadow:inset 0 0 0 1px #d5d8de}
  .sheet{max-width:794px;margin:0 auto;background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(20,24,32,.14);padding:40px 44px}
  .top{display:flex;justify-content:space-between;gap:24px;padding-bottom:22px;border-bottom:2px solid #16181d}
  .brand{display:flex;gap:14px;align-items:center}
  .mark{width:50px;height:50px;border-radius:12px;background:#16181d;display:flex;align-items:center;justify-content:center}
  .mark img{width:30px}
  .co{font-size:20px;font-weight:800;letter-spacing:-.3px}
  .co-sub{font-size:11px;color:#6b7180;margin-top:3px;line-height:1.5;max-width:330px}
  .doc{text-align:right}
  .doc h1{font-size:26px;font-weight:800;letter-spacing:3px}
  .doc .no{font-size:13px;font-weight:700;margin-top:6px}
  .meta{margin-top:8px;font-size:11.5px;color:#5b6170;line-height:1.7}
  .meta b{color:#16181d}
  .parties{display:grid;grid-template-columns:1fr 1fr;gap:28px;padding:22px 0}
  h4{font-size:9.5px;text-transform:uppercase;letter-spacing:1.4px;color:#8a909c;margin-bottom:7px}
  .nm{font-size:15px;font-weight:800}
  .rows{font-size:12px;color:#4b5160;margin-top:4px;line-height:1.7}
  table{width:100%;border-collapse:collapse}
  thead th{font-size:9.5px;text-transform:uppercase;letter-spacing:1px;color:#8a909c;text-align:left;padding:10px 12px;background:#f4f5f7}
  th.r,td.r{text-align:right} th.c,td.c{text-align:center}
  tbody td{padding:14px 12px;font-size:13px;border-bottom:1px solid #e7e9ed;vertical-align:top}
  .desc{font-weight:700}
  .sub{font-size:11.5px;color:#6b7180;margin-top:3px}
  .sum{display:grid;grid-template-columns:1fr 290px;gap:28px;padding-top:18px}
  .words{background:#f4f5f7;border-radius:10px;padding:13px 15px;align-self:start}
  .words p{font-size:12.5px;font-weight:700}
  .tot td{padding:6px 0;font-size:12.5px;color:#4b5160}
  .tot td.r{color:#16181d;font-weight:600}
  .tot .grand td{border-top:2px solid #16181d;padding-top:10px;font-size:16px;font-weight:800;color:#16181d}
  .pay{margin-top:10px;border:1px solid #e7e9ed;border-radius:10px;padding:8px 12px}
  .pay td{padding:4px 0;font-size:12px;color:#4b5160} .pay td.r{font-weight:700;color:#16181d}
  .scope{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:26px}
  ul{list-style:none} li{font-size:11.8px;color:#3b404c;line-height:1.5;margin-bottom:6px;padding-left:18px;position:relative}
  li.in::before{content:"✓";position:absolute;left:0;color:#1f8a52;font-weight:800}
  li.ex::before{content:"✕";position:absolute;left:0;color:#c2334d;font-weight:800}
  .terms{margin-top:22px;padding-top:18px;border-top:1px solid #e7e9ed}
  .terms ol{margin-left:16px} .terms li{padding-left:2px;font-size:11px;color:#5b6170}
  .foot{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-top:34px}
  .note{font-size:10.5px;color:#8a909c;line-height:1.6;max-width:58%}
  .sign{text-align:center;font-size:11.5px} .sign .line{width:180px;height:46px;border-bottom:1.5px solid #c9ccd3;margin:0 auto 6px}
  .sign span{display:block;font-size:10.5px;color:#8a909c;margin-top:2px}
  @media print{body{background:#fff;padding:0}.bar{display:none}.sheet{box-shadow:none;border-radius:0;padding:0;max-width:none}}
</style></head><body>
<div class="bar">
  <span>In the print window choose <b>Save as PDF</b> as the destination.</span>
  <span><button onclick="window.print()">Download PDF</button> <button class="alt" onclick="window.close()">Close</button></span>
</div>
<div class="sheet">
  <div class="top">
    <div class="brand">
      <div class="mark"><img src="${logoDataUri({ variant: 'light', id: 'qt' })}" alt=""></div>
      <div><div class="co">${esc(C.name)}</div>
        <div class="co-sub">${esc(C.address)}<br>${esc(C.phone)} · ${esc(C.email)} · ${esc(C.website)}</div></div>
    </div>
    <div class="doc">
      <h1>QUOTATION</h1>
      <div class="no">${esc(no)}</div>
      <div class="meta">Date: <b>${esc(date(q.quotationDate))}</b><br>Valid until: <b>${esc(date(q.validUntil))}</b></div>
    </div>
  </div>

  <div class="parties">
    <div><h4>Prepared for</h4>
      <div class="nm">${esc(q.customerName || 'Client')}</div>
      <div class="rows">${q.mobile ? `${esc(q.mobile)}<br>` : ''}${q.email ? esc(q.email) : ''}</div></div>
    <div><h4>Prepared by</h4>
      <div class="nm">${esc(q.preparedBy || q.bdeName || C.name)}</div>
      <div class="rows">${esc(C.name)}<br>${esc(C.email)}</div></div>
  </div>

  <table>
    <thead><tr><th>Description</th><th class="c">Qty</th><th class="r">Amount</th></tr></thead>
    <tbody><tr>
      <td><div class="desc">${esc(q.service || 'Service')}</div>
        <div class="sub">${[q.duration && `Duration: ${esc(q.duration)}`, q.deliveryMode && `Delivery: ${esc(q.deliveryMode)}`, q.startDate && `Start: ${esc(date(q.startDate))}`].filter(Boolean).join(' · ')}</div></td>
      <td class="c">${qty}</td>
      <td class="r">${rupee(subtotal)}</td>
    </tr></tbody>
  </table>

  <div class="sum">
    <div class="words"><h4>Amount in words</h4><p>${esc(amountInWords(finalAmount))}</p></div>
    <div>
      <table class="tot">
        <tr><td>Subtotal</td><td class="r">${rupee(subtotal)}</td></tr>
        <tr><td>GST (${num(q.gstPercent)}%)</td><td class="r">${rupee(gstAmount)}</td></tr>
        ${discount > 0 ? `<tr><td>Discount</td><td class="r">− ${rupee(discount)}</td></tr>` : ''}
        <tr class="grand"><td>Total</td><td class="r">${rupee(finalAmount)}</td></tr>
      </table>
      <table class="pay">
        <tr><td>Advance to start</td><td class="r">${rupee(advance)}</td></tr>
        <tr><td>Balance on delivery</td><td class="r">${rupee(balance)}</td></tr>
      </table>
    </div>
  </div>

  ${incl || excl ? `<div class="scope">
    <div><h4>Included</h4><ul>${incl || '<li>—</li>'}</ul></div>
    <div><h4>Not included</h4><ul>${excl || '<li>—</li>'}</ul></div>
  </div>` : ''}

  ${terms ? `<div class="terms"><h4>Terms &amp; conditions</h4><ol>${terms}</ol></div>` : ''}

  <div class="foot">
    <div class="note">This quotation is valid until ${esc(date(q.validUntil))}. Prices are in Indian Rupees. Work starts once the advance is received.</div>
    <div class="sign"><div class="line"></div><b>For ${esc(C.name)}</b><span>Authorised signatory</span></div>
  </div>
</div>
<script>window.addEventListener('load', function () { setTimeout(function () { window.print() }, 350) })</script>
</body></html>`

  const w = window.open('', '_blank')
  if (!w) return false // pop-up blocked
  w.document.open()
  w.document.write(html)
  w.document.close()
  return true
}
