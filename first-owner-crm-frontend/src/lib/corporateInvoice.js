/* Generate printable corporate / group tax invoices.
   mode 'individual' → one invoice per employee (page-break between).
   mode 'group'      → one combined invoice for the whole group. */
import { formatINR } from './format'

const esc = (v) =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const STYLE = `
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:'Segoe UI',system-ui,sans-serif;color:#1a1a15;background:#eef2fb;padding:24px}
  .sheet{max-width:760px;margin:0 auto 24px;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 16px 44px rgba(46,54,36,.16);page-break-after:always}
  .sheet:last-child{page-break-after:auto}
  .head{background:linear-gradient(120deg,#2c6241,#52a892);color:#fff;padding:24px 30px;display:flex;justify-content:space-between;align-items:flex-start}
  .brand{font-size:20px;font-weight:800}
  .brand span{opacity:.85;font-weight:600;font-size:11px;display:block;letter-spacing:2px;text-transform:uppercase;margin-top:4px}
  .tag{text-align:right}.tag h2{font-size:16px;font-weight:800;letter-spacing:1px}.tag p{font-size:11px;opacity:.9;margin-top:3px}
  .meta{display:flex;justify-content:space-between;gap:20px;padding:20px 30px;border-bottom:1px solid #eef2f7}
  .meta h4{font-size:9px;text-transform:uppercase;letter-spacing:1px;color:#a5a294;margin-bottom:5px}
  .meta p{font-size:13px;font-weight:700;color:#403f36;line-height:1.5}
  table{width:100%;border-collapse:collapse}
  thead th{background:#faf8f2;text-align:left;font-size:9px;text-transform:uppercase;letter-spacing:.5px;color:#6e6d62;padding:10px 30px}
  th.r,td.r{text-align:right}
  tbody td{padding:12px 30px;font-size:13px;font-weight:600;color:#403f36;border-bottom:1px solid #f2f0e8}
  .totals{padding:14px 30px;display:flex;justify-content:flex-end}
  .totals table{width:280px}
  .totals td{padding:6px 0;font-size:13px;font-weight:600;color:#545348}
  .totals td.r{text-align:right;color:#1a1a15;font-weight:700}
  .totals tr.grand td{font-size:15px;font-weight:800;color:#1a1a15;border-top:2px solid #e4e1d6;padding-top:10px}
  .plist{padding:6px 30px 18px}.plist h4{font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:#a5a294;margin:10px 0 6px}
  .plist table td{padding:7px 0;font-size:12px;border-bottom:1px solid #f2f0e8;color:#545348;font-weight:600}
  .foot{padding:16px 30px 22px;background:#faf8f2;color:#6e6d62;font-size:11px;line-height:1.6}
  @media print{body{background:#fff;padding:0}.sheet{box-shadow:none;border-radius:0;margin:0}}
`

function header(invNo, tag) {
  return `<div class="head">
    <div class="brand">First Owner<span>First Owner CRM · Tax Invoice</span></div>
    <div class="tag"><h2>${esc(tag)}</h2><p>${esc(invNo)}</p></div>
  </div>`
}

function totalsBlock(net, gst, discount, payable) {
  return `<div class="totals"><table>
    <tr><td>Net Package</td><td class="r">₹${formatINR(net)}</td></tr>
    <tr><td>GST</td><td class="r">₹${formatINR(gst)}</td></tr>
    <tr><td>Discount</td><td class="r">− ₹${formatINR(discount)}</td></tr>
    <tr class="grand"><td>Final Payable</td><td class="r">₹${formatINR(payable)}</td></tr>
  </table></div>`
}

export function openCorporateInvoice({ org, service, serviceDate, participants = [], mode = 'individual', perPerson = 0, gstPercent = 18, discount = 0 }) {
  const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  const slug = String(org || 'GRP').toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, 6)
  let body = ''

  if (mode === 'group') {
    const count = participants.length
    const net = perPerson * count
    const gst = Math.round((net * gstPercent) / 100)
    const payable = Math.max(0, net + gst - discount)
    const rows = participants
      .map((p, i) => `<tr><td>${i + 1}. ${esc(p.participant || p.name)}</td><td class="r">${esc(p.mobile || '')}</td></tr>`)
      .join('')
    body = `<div class="sheet">
      ${header(`FO-INV-${slug}-GROUP`, 'GROUP INVOICE')}
      <div class="meta">
        <div><h4>Billed To (Group)</h4><p>${esc(org)}<br>${count} participants</p></div>
        <div><h4>Service</h4><p>${esc(service)}</p></div>
        <div><h4>Start / Invoice Date</h4><p>${esc(serviceDate || '—')}<br>${today}</p></div>
      </div>
      <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
      <tbody><tr><td>${esc(service)}</td><td class="r">${count}</td><td class="r">₹${formatINR(perPerson)}</td><td class="r">₹${formatINR(net)}</td></tr></tbody></table>
      ${totalsBlock(net, gst, discount, payable)}
      <div class="plist"><h4>Participants (${count})</h4><table>${rows}</table></div>
      <div class="foot"><b>Thank you, ${esc(org)}!</b><br>Single combined invoice for the entire group. Computer-generated — no signature required.</div>
    </div>`
  } else {
    const net = perPerson
    const gst = Math.round((net * gstPercent) / 100)
    const payable = Math.max(0, net + gst - discount)
    body = participants
      .map((p, i) => `<div class="sheet">
        ${header(`FO-INV-${slug}-${String(i + 1).padStart(3, '0')}`, 'INVOICE')}
        <div class="meta">
          <div><h4>Billed To</h4><p>${esc(p.participant || p.name)}<br>${esc(p.mobile || '')}</p></div>
          <div><h4>Organization</h4><p>${esc(org)}</p></div>
          <div><h4>Service · Date</h4><p>${esc(service)}<br>${esc(serviceDate || '—')}</p></div>
        </div>
        <table><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead>
        <tbody><tr><td>${esc(service)}</td><td class="r">1</td><td class="r">₹${formatINR(perPerson)}</td><td class="r">₹${formatINR(net)}</td></tr></tbody></table>
        ${totalsBlock(net, gst, discount, payable)}
        <div class="foot">Individual invoice for <b>${esc(p.participant || p.name)}</b> · ${esc(org)}. Computer-generated — no signature required.</div>
      </div>`)
      .join('')
  }

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(org)} — ${mode === 'group' ? 'Group' : 'Individual'} Invoice</title><style>${STYLE}</style></head><body>${body}<script>window.onload=function(){setTimeout(function(){window.print()},400)}</script></body></html>`

  const w = window.open('', '_blank', 'width=860,height=940')
  if (!w) return false
  w.document.open(); w.document.write(html); w.document.close(); w.focus()
  return true
}
