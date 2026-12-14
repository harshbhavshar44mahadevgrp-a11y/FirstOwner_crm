/* Generate and open a full, printable First Owner GST TAX INVOICE for an order.
   Works with Clients & Accounts rows (no amount) and My Orders rows (total/received).
   Missing amounts are derived from the service package preset + payment status. */
import { formatINR } from './format'
import { presetFor } from '../data/quotation'
import { logoDataUri } from './brand'

const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

/* ---- First Owner company / seller details (shown on every invoice) ---- */
export const COMPANY = {
  name: 'First Owner Media',
  legal: 'First Owner Media Pvt. Ltd.',
  tagline: 'AI · IT Solutions · Digital Marketing',
  address: '204, Shivalik Business Hub, Shivranjani Cross Road, Satellite, Ahmedabad, Gujarat — 380015',
  gstin: '24ABCDE1234F1Z5',
  pan: 'ABCDE1234F',
  state: 'Gujarat', stateCode: '24',
  phone: '+91 90000 12345',
  email: 'accounts@firstowner.com',
  website: 'www.firstowner.com',
  sac: '998314', // Information technology (IT) design and development services
  gstRate: 18,
  bank: { name: 'HDFC Bank', branch: 'Satellite, Ahmedabad', account: '50100 123 456 789', ifsc: 'HDFC0001234', upi: 'info.firstowner@okaxis' },
}

/* ---- Amount in words (Indian numbering) ---- */
export function amountInWords(num) {
  let n = Math.round(Number(num) || 0)
  if (n === 0) return 'Zero Rupees Only'
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''))
  const three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x))
  let out = ''
  const cr = Math.floor(n / 10000000); n %= 10000000
  const la = Math.floor(n / 100000); n %= 100000
  const th = Math.floor(n / 1000); n %= 1000
  if (cr) out += three(cr) + ' Crore '
  if (la) out += two(la) + ' Lakh '
  if (th) out += two(th) + ' Thousand '
  if (n) out += three(n)
  return out.trim() + ' Rupees Only'
}

/* ---- Financial year like 2526 for 2025-26 ---- */
function fyShort(d) {
  const y = d.getFullYear(), m = d.getMonth()
  const start = m >= 3 ? y : y - 1
  return `${String(start).slice(2)}${String(start + 1).slice(2)}`
}

export function buildInvoiceData(b = {}) {
  const preset = presetFor(b.service)
  const pax = Number(b.pax ?? b.persons ?? 1) || 1
  const explicitTotal = Number(b.total ?? b.amount)
  const hasTotal = Number.isFinite(explicitTotal)
  const rate = hasTotal && pax ? Math.round(explicitTotal / pax) : (Number(b.rate) || preset.perPerson || 0)
  const taxable = hasTotal ? explicitTotal : rate * pax

  const gstRate = COMPANY.gstRate
  const gst = Math.round((taxable * gstRate) / 100)
  const cgst = Math.round(gst / 2)
  const sgst = gst - cgst
  const grandRaw = taxable + gst
  const grand = Math.round(grandRaw)
  const roundOff = +(grand - grandRaw).toFixed(2)

  let received = b.received ?? b.paid
  if (received == null) {
    const pay = String(b.payment || b.status || '').toLowerCase()
    received = pay.includes('paid') && !pay.includes('un') ? grand
      : pay.includes('partial') ? Math.round(grand * 0.5)
      : 0
  }
  received = Number(received) || 0
  const balance = Math.max(0, grand - received)

  const now = new Date()
  const seq = String(b.id ?? Math.floor(1000 + Math.random() * 9000)).padStart(4, '0')

  return {
    invoiceNo: `FO/${fyShort(now)}/${seq}`,
    invoiceDate: now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    regNo: b.regNo || `FO-${b.id ?? ''}`,
    customer: b.customer || b.name || 'Customer',
    mobile: b.mobile || '',
    email: b.email || '',
    address: b.address || '',
    service: b.service || 'Service Package',
    duration: preset.duration || '1 Day',
    serviceDate: b.serviceDate || b.startDate || b.date || '',
    paymentBy: b.paymentBy || 'First Owner Team',
    inclusions: preset.inclusions || [],
    pax, rate, taxable, gstRate, gst, cgst, sgst, roundOff, grand, received, balance,
    inWords: amountInWords(grand),
  }
}

export function openInvoice(b = {}) {
  const d = buildInvoiceData(b)
  const C = COMPANY
  const paid = d.balance <= 0
  const incl = (d.inclusions || []).slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join('')

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tax Invoice ${esc(d.invoiceNo)} — ${esc(d.customer)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--ink:#1a1a15;--muted:#6e6d62;--faint:#a5a294;--line:#e8edf5;--indigo:#2c6241;--cyan:#52a892;--due:#e11d48;--ok:#27794f}
  body{font-family:'Segoe UI',system-ui,-apple-system,sans-serif;color:var(--ink);background:#eef2fb;padding:24px}
  .toolbar{max-width:820px;margin:0 auto 16px;display:flex;justify-content:flex-end;gap:10px}
  .toolbar button{border:0;cursor:pointer;font-weight:700;font-size:13px;padding:10px 18px;border-radius:12px;color:#fff;box-shadow:0 8px 20px rgba(44,98,65,.3)}
  .btn-print{background:linear-gradient(120deg,#2c6241,#52a892)}
  .btn-close{background:#6e6d62;box-shadow:0 8px 20px rgba(110,109,98,.25)}
  .sheet{max-width:820px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 24px 70px rgba(46,54,36,.2)}
  .head{position:relative;background:linear-gradient(120deg,#214c33,#2c6241 45%,#52a892);color:#fff;padding:30px 36px}
  .head::after{content:"";position:absolute;right:-40px;top:-60px;width:220px;height:220px;border-radius:50%;background:rgba(255,255,255,.08)}
  .htop{position:relative;display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
  .logo{display:flex;align-items:center;gap:14px}
  .mark{width:52px;height:52px;border-radius:16px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;backdrop-filter:blur(6px)}
  .mark img{width:32px;display:block}
  .co-name{font-size:23px;font-weight:800;letter-spacing:-.4px;line-height:1}
  .co-tag{font-size:11.5px;font-weight:600;opacity:.85;margin-top:5px;letter-spacing:.3px}
  .tag{text-align:right}
  .tag h2{font-size:20px;font-weight:800;letter-spacing:2px}
  .tag .no{font-size:12.5px;opacity:.95;margin-top:6px;font-weight:600}
  .tag .dt{font-size:11.5px;opacity:.8;margin-top:2px}
  .pill{display:inline-block;margin-top:10px;padding:5px 14px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.4px}
  .pill.due{background:#fff;color:var(--due)}
  .pill.ok{background:rgba(255,255,255,.22);color:#fff}
  .co-info{position:relative;margin-top:18px;display:flex;flex-wrap:wrap;gap:6px 22px;font-size:11.5px;opacity:.92;line-height:1.5}
  .co-info b{opacity:1;font-weight:700}
  .parties{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--line)}
  .party{background:#fff;padding:20px 36px}
  .party h4{font-size:10px;text-transform:uppercase;letter-spacing:1.2px;color:var(--faint);margin-bottom:8px}
  .party .nm{font-size:15px;font-weight:800;color:var(--ink)}
  .party .rows{margin-top:6px;font-size:12.5px;font-weight:600;color:var(--muted);line-height:1.7}
  .party .rows span{color:var(--ink)}
  table{width:100%;border-collapse:collapse}
  .items thead th{background:#f5f7fb;text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);padding:12px 36px;border-top:1px solid var(--line)}
  .items th.r,.items td.r{text-align:right}
  .items th.c,.items td.c{text-align:center}
  .items tbody td{padding:16px 36px;font-size:13.5px;font-weight:600;color:var(--ink);border-bottom:1px solid var(--line);vertical-align:top}
  .items .desc{font-weight:800}
  .items .sub{font-size:11.5px;font-weight:600;color:var(--faint);margin-top:3px}
  .split{display:grid;grid-template-columns:1fr 320px;gap:24px;padding:22px 36px 8px}
  .words{background:linear-gradient(120deg,#f0f6f1,#e7f6fb);border:1px solid #e3e9fb;border-radius:14px;padding:14px 18px}
  .words h4{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--faint);margin-bottom:5px}
  .words p{font-size:13.5px;font-weight:800;color:var(--indigo)}
  .totes{width:100%}
  .totes td{padding:7px 0;font-size:13px;font-weight:600;color:var(--muted)}
  .totes td.r{text-align:right;color:var(--ink);font-weight:700}
  .totes tr.grand td{font-size:16.5px;font-weight:800;color:var(--ink);border-top:2px solid #e4e1d6;padding-top:12px}
  .totes tr.recv td{color:var(--ok);font-weight:700}
  .totes tr.due td{color:var(--due);font-weight:800;font-size:15px;border-top:1px dashed #f1c9d3;padding-top:10px}
  .lower{display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:14px 36px 8px}
  .box h4{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--faint);margin-bottom:8px}
  .bank{font-size:12.5px;font-weight:600;color:var(--muted);line-height:1.85}
  .bank span{color:var(--ink);font-weight:800}
  .incl{list-style:none;font-size:12px;color:var(--muted);font-weight:600;line-height:1.5}
  .incl li{position:relative;padding-left:18px;margin-bottom:5px}
  .incl li::before{content:"✓";position:absolute;left:0;color:var(--ok);font-weight:900}
  .terms{padding:16px 36px;border-top:1px solid var(--line);margin-top:12px}
  .terms h4{font-size:10px;text-transform:uppercase;letter-spacing:1px;color:var(--faint);margin-bottom:6px}
  .terms ol{margin-left:16px;font-size:10.8px;color:var(--muted);line-height:1.65}
  .sign{display:flex;justify-content:space-between;align-items:flex-end;padding:18px 36px 30px;gap:20px}
  .sign .note{font-size:11px;color:var(--faint);max-width:60%;line-height:1.6}
  .sign .auth{text-align:center}
  .sign .auth .line{width:170px;border-top:1.5px solid #cfcdc0;margin-bottom:6px;padding-top:36px}
  .sign .auth b{font-size:12px;color:var(--ink)}
  .sign .auth span{display:block;font-size:10.5px;color:var(--faint);margin-top:2px}
  @media print{body{background:#fff;padding:0}.sheet{box-shadow:none;border-radius:0}.toolbar{display:none}}
</style></head><body>
  <div class="toolbar">
    <button class="btn-print" onclick="window.print()">🖨 Print / Save PDF</button>
    <button class="btn-close" onclick="window.close()">Close</button>
  </div>
  <div class="sheet">
    <div class="head">
      <div class="htop">
        <div class="logo">
          <div class="mark"><img src="${logoDataUri({ variant: 'light', id: 'inv' })}" alt="First Owner"></div>
          <div><div class="co-name">${esc(C.name)}</div><div class="co-tag">${esc(C.tagline)}</div></div>
        </div>
        <div class="tag">
          <h2>TAX INVOICE</h2>
          <div class="no">${esc(d.invoiceNo)}</div>
          <div class="dt">Date: ${esc(d.invoiceDate)}</div>
          <span class="pill ${paid ? 'ok' : 'due'}">${paid ? 'PAID' : 'BALANCE DUE'}</span>
        </div>
      </div>
      <div class="co-info">
        <div>${esc(C.address)}</div>
        <div><b>GSTIN:</b> ${esc(C.gstin)}</div>
        <div><b>PAN:</b> ${esc(C.pan)}</div>
        <div><b>Ph:</b> ${esc(C.phone)}</div>
        <div><b>Email:</b> ${esc(C.email)}</div>
        <div><b>State:</b> ${esc(C.state)} (${esc(C.stateCode)})</div>
      </div>
    </div>

    <div class="parties">
      <div class="party">
        <h4>Billed To</h4>
        <div class="nm">${esc(d.customer)}</div>
        <div class="rows">
          ${d.mobile ? `Mobile: <span>${esc(d.mobile)}</span><br>` : ''}
          ${d.email ? `Email: <span>${esc(d.email)}</span><br>` : ''}
          ${d.address ? `${esc(d.address)}<br>` : ''}
          Place of Supply: <span>${esc(C.state)} (${esc(C.stateCode)})</span>
        </div>
      </div>
      <div class="party">
        <h4>Order Details</h4>
        <div class="rows">
          Order Ref: <span>${esc(d.regNo)}</span><br>
          Service: <span>${esc(d.service)}</span><br>
          Duration: <span>${esc(d.duration)}</span> &nbsp;·&nbsp; Start Date: <span>${esc(d.serviceDate || '—')}</span><br>
          Handled / Payment By: <span>${esc(d.paymentBy)}</span>
        </div>
      </div>
    </div>

    <table class="items">
      <thead><tr>
        <th>#</th><th>Description</th><th class="c">SAC</th><th class="c">Qty</th><th class="r">Rate</th><th class="r">Taxable Value</th>
      </tr></thead>
      <tbody><tr>
        <td>1</td>
        <td><div class="desc">${esc(d.service)}</div><div class="sub">Service package · ${esc(d.duration)} · per unit ₹${formatINR(d.rate)}</div></td>
        <td class="c">${esc(C.sac)}</td>
        <td class="c">${d.pax}</td>
        <td class="r">₹${formatINR(d.rate)}</td>
        <td class="r">₹${formatINR(d.taxable)}</td>
      </tr></tbody>
    </table>

    <div class="split">
      <div class="words">
        <h4>Amount in Words</h4>
        <p>${esc(d.inWords)}</p>
      </div>
      <table class="totes">
        <tr><td>Taxable Value</td><td class="r">₹${formatINR(d.taxable)}</td></tr>
        <tr><td>CGST @ ${d.gstRate / 2}%</td><td class="r">₹${formatINR(d.cgst)}</td></tr>
        <tr><td>SGST @ ${d.gstRate / 2}%</td><td class="r">₹${formatINR(d.sgst)}</td></tr>
        ${d.roundOff ? `<tr><td>Round Off</td><td class="r">₹${formatINR(d.roundOff)}</td></tr>` : ''}
        <tr class="grand"><td>Grand Total</td><td class="r">₹${formatINR(d.grand)}</td></tr>
        <tr class="recv"><td>Advance Received</td><td class="r">− ₹${formatINR(d.received)}</td></tr>
        <tr class="due"><td>${paid ? 'Balance' : 'Balance Due'}</td><td class="r">₹${formatINR(d.balance)}</td></tr>
      </table>
    </div>

    <div class="lower">
      <div class="box">
        <h4>Bank &amp; Payment Details</h4>
        <div class="bank">
          A/c Name: <span>${esc(C.legal)}</span><br>
          Bank: <span>${esc(C.bank.name)}</span>, ${esc(C.bank.branch)}<br>
          A/c No: <span>${esc(C.bank.account)}</span> &nbsp;·&nbsp; IFSC: <span>${esc(C.bank.ifsc)}</span><br>
          UPI: <span>${esc(C.bank.upi)}</span>
        </div>
      </div>
      <div class="box">
        <h4>Scope Includes</h4>
        <ul class="incl">${incl}</ul>
      </div>
    </div>

    <div class="terms">
      <h4>Terms &amp; Cancellation Policy</h4>
      <ol>
        <li>Advance payment confirms the project; the balance must be cleared before final delivery / handover.</li>
        <li>Scope is fixed as per this invoice — any addition is billed separately as a change request.</li>
        <li>Cancellation charges apply as per company policy. Work already completed is non-refundable.</li>
        <li>GST @ ${d.gstRate}% (CGST + SGST) charged under SAC ${esc(C.sac)}. Subject to Ahmedabad jurisdiction.</li>
      </ol>
    </div>

    <div class="sign">
      <div class="note"><b>Thank you for working with ${esc(C.name)}!</b><br>This is a computer-generated tax invoice and does not require a physical signature.</div>
      <div class="auth"><div class="line"></div><b>For ${esc(C.name)}</b><span>Authorised Signatory</span></div>
    </div>
  </div>
</body></html>`

  const w = window.open('', '_blank', 'width=900,height=1000')
  if (!w) return false
  w.document.open()
  w.document.write(html)
  w.document.close()
  w.focus()
  return true
}
