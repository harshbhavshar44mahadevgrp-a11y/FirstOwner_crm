/* Invoice Master ka self-check — paise ka hisaab galat hua to yahin pakda jaye.
 *   node src/lib/invoiceMasterTemplate.selfcheck.mjs
 * Pass hone par ek sample invoice bhi likhta hai jise browser me khol kar dekh sako.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { invoiceTotals, amountInWords, invoiceHTML } from './invoiceMasterTemplate.js'

/* ---- totals ---- */
const t = invoiceTotals({
  items: [{ qty: 2, rate: 15000 }, { qty: 1, rate: 7500.5 }],
  cgstRate: 9, sgstRate: 9, igstRate: 0,
})
assert.equal(t.subtotal, 37500.5)
assert.equal(t.cgst, 3375.045)
assert.equal(t.sgst, 3375.045)
assert.equal(t.igst, 0)
assert.equal(t.grandTotal, 44250.59)

// khaali invoice se crash nahi hona chahiye
assert.equal(invoiceTotals({}).grandTotal, 0)
// qty/rate khaali string ho to 0, NaN nahi
assert.equal(invoiceTotals({ items: [{ qty: '', rate: '' }] }).subtotal, 0)

/* ---- amount in words ---- */
assert.equal(amountInWords(0), 'Zero Rupees Only')
assert.equal(amountInWords(1), 'One Rupees Only')
assert.equal(amountInWords(44250.59), 'Forty Four Thousand Two Hundred Fifty Rupees and Fifty Nine Paise Only')
assert.equal(amountInWords(100000), 'One Lakh Rupees Only')
assert.equal(amountInWords(12345678), 'One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Rupees Only')
// paise round hone ke baad rupee badhna chahiye
assert.equal(amountInWords(0.999), 'One Rupees Only')

/* ---- HTML ---- */
const sample = {
  invoiceNo: 'FO/2026-27/001',
  invoiceDate: '2026-08-29',
  company: {
    name: 'FIRST OWNER MEDIA LLP', address1: '204, Shivalik Business Hub', address2: 'Shivranjani Cross Road, Satellite',
    city: 'Ahmedabad', pincode: '380015', state: 'Gujarat', country: 'India', gstin: '24ABCDE1234F1Z5',
    phone: '+91 90000 12345', email: 'accounts@firstowner.com', website: 'www.firstowner.com',
  },
  client: {
    name: 'Bright Retail Ventures Private Limited', address1: 'B-1204, Titanium Business Park',
    city: 'Ahmedabad', pincode: '380054', state: 'Gujarat', country: 'India', gstin: '24AAACB1234M1Z2',
  },
  items: [
    { description: 'Social media management — retainer (Aug 2026)', qty: 1, rate: 35000 },
    { description: 'Meta Ads campaign setup & optimisation', qty: 2, rate: 12500 },
    { description: 'Product shoot — half day', qty: 1, rate: 18000 },
  ],
  cgstRate: 9, sgstRate: 9, igstRate: 0,
  paymentTerms: 'Payment due within 15 days of invoice date.',
  paymentOptions: 'Bank Transfer / UPI / Cheque',
  terms: 'Goods once sold will not be taken back.\nInterest @18% p.a. on overdue payments.\nSubject to Ahmedabad jurisdiction.',
}

const html = invoiceHTML(sample)
assert.ok(html.includes('FIRST OWNER MEDIA LLP'))
assert.ok(html.includes('Bright Retail Ventures Private Limited'))
assert.ok(html.includes('24AAACB1234M1Z2'))
assert.ok(html.includes('data:image/svg+xml'), 'logo embed nahi hua')
assert.ok(html.includes('Terms &amp; Conditions'))
assert.ok(html.includes('<li>'), 'multi-line terms numbered list banni chahiye')
// IGST 0 hai to invoice pe nahi aani chahiye
assert.ok(!html.includes('IGST'), 'IGST 0 hone par bhi chhap rahi hai')
// QR: sirf asli image data-URI chhape, koi random string nahi
assert.ok(invoiceHTML(sample).includes('class="qr"'), 'built-in QR har invoice pe aana chahiye')
assert.ok(invoiceHTML({ ...sample, paymentQr: 'data:image/png;base64,iVBORw0KGgo=' }).includes('class="qr"'))
assert.ok(!invoiceHTML({ ...sample, paymentQr: 'javascript:alert(1)' }).includes('javascript:'), 'non-image URI reject honi chahiye')
// XSS: client ka naam markup ban kar na nikle
assert.ok(invoiceHTML({ ...sample, client: { name: '<script>x</script>' } }).includes('&lt;script&gt;'))

fs.writeFileSync(new URL('../../invoice-sample.html', import.meta.url), html)
console.log('✅ invoice master self-check pass — sample: first-owner-crm-frontend/invoice-sample.html')
