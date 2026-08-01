/* ---------------------------------------------------------------------------
 * brochure.js — client ko bhejne wala customized service brochure banata hai.
 *
 * Ek hi jagah se teen jagah ka output nikalta hai, isliye teeno HAMESHA same
 * dikhte hain:
 *   1. CRM ka live preview          (Brochure Studio ke andar iframe)
 *   2. Employee ka Print / Save PDF (naya window)
 *   3. Client ka public link        (/b/<id> — server yahi HTML serve karta hai)
 *
 * Document standalone hai — logo inline SVG data-URI hai, styles inline hain,
 * koi script nahi. Isliye offline bhi khulta hai aur public page pe strict CSP
 * ke neeche safely serve hota hai.
 *
 * <!--FO_TOOLBAR--> marker <body> ke turant baad chhoda jata hai. Public route
 * wahan apna "Download PDF" bar inject karta hai; local print window apna.
 * ------------------------------------------------------------------------- */
import { logoDataUri, COMPANY_BRAND, BRAND } from './brand'
import { formatINR } from './format'

export const TOOLBAR_MARKER = '<!--FO_TOOLBAR-->'

/* Theme = brochure ka accent colour. Logo ke saath jaane wala "Ocean" default. */
export const BROCHURE_THEMES = {
  ocean: { label: 'Ocean (Brand)', deep: '#1F3D5C', mid: '#2E6491', light: '#7EB2DB', soft: '#EAF2F9' },
  emerald: { label: 'Emerald', deep: '#0F3D33', mid: '#12715C', light: '#5FC5A6', soft: '#E7F5F0' },
  violet: { label: 'Violet', deep: '#2E1B54', mid: '#5B3BB8', light: '#A78BFA', soft: '#F1EDFC' },
  charcoal: { label: 'Charcoal', deep: '#1A1A1F', mid: '#3F3F49', light: '#9CA3AF', soft: '#F1F2F4' },
}
export const THEME_KEYS = Object.keys(BROCHURE_THEMES)

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ))

/* Client ka likha hua text — newline ko <br> banao, baaki sab escape. */
const escLines = (v) => esc(v).replace(/\r?\n/g, '<br>')

const money = (n) => `₹${formatINR(Math.round(Number(n) || 0))}`

const prettyDate = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/* Package option ka naam aksar "Gold (Popular ₹40,000/mo)" hota hai — brochure
   me price alag column me dikhti hai, isliye bracket wala hissa hata dete hain.
   "Popular" wapas badge ban jata hai. */
function splitOptionName(raw) {
  const name = String(raw || '')
  const popular = /popular/i.test(name)
  const clean = name.replace(/\s*\([^)]*\)\s*$/, '').trim() || name
  return { clean, popular }
}

/* Discount lagne ke baad ki price. 0% pe original hi wapas. */
const afterDiscount = (price, pct) => {
  const p = Number(price) || 0
  const d = Math.min(100, Math.max(0, Number(pct) || 0))
  return d ? Math.round(p - (p * d) / 100) : p
}

/* ── Sections ─────────────────────────────────────────────────────────────── */

function coverSection(f, T) {
  const client = esc(f.clientName || '')
  const company = esc(f.clientCompany || '')
  const forLine = client
    ? `${client}${company ? ` — ${company}` : ''}`
    : company || 'Valued Client'

  return `<section class="cover">
  <div class="cover-top">
    <img class="cover-logo" src="${logoDataUri({ variant: 'light', id: 'cv' })}" alt="First Owner Tech">
    <div class="cover-co">
      <div class="cover-co-name">${esc(COMPANY_BRAND.name)}</div>
      <div class="cover-co-tag">${esc(COMPANY_BRAND.tagline)}</div>
    </div>
  </div>

  <div class="cover-mid">
    <p class="cover-kicker">Service Brochure &amp; Proposal</p>
    <h1 class="cover-title">${escLines(f.title || 'Our Services & Packages')}</h1>
    <div class="cover-for">
      <span class="cover-for-lbl">Prepared exclusively for</span>
      <span class="cover-for-name">${forLine}</span>
    </div>
  </div>

  <div class="cover-meta">
    <div class="cm"><span>Date</span><b>${esc(prettyDate(new Date().toISOString()))}</b></div>
    ${f.validUntil ? `<div class="cm"><span>Valid Until</span><b>${esc(prettyDate(f.validUntil))}</b></div>` : ''}
    ${f.preparedBy ? `<div class="cm"><span>Prepared By</span><b>${esc(f.preparedBy)}</b></div>` : ''}
  </div>
</section>`
}

function introSection(f) {
  if (!f.intro) return ''
  return `<section class="block intro-block">
  <p class="intro">${escLines(f.intro)}</p>
</section>`
}

function serviceCard(item, f, idx) {
  const { hidePrices, discountPercent, showGst } = f
  const disc = Number(discountPercent) || 0

  const rows = (item.options || []).map((o) => {
    const { clean, popular } = splitOptionName(o.name)
    const badge = popular || o.highlight ? '<span class="pop">Popular</span>' : ''
    let priceCell
    if (hidePrices) {
      priceCell = '<span class="on-req">On Request</span>'
    } else if (disc > 0) {
      priceCell = `<span class="was">${money(o.price)}</span><span class="now">${money(afterDiscount(o.price, disc))}</span>`
    } else {
      priceCell = `<span class="now">${money(o.price)}</span>`
    }
    return `<tr${popular || o.highlight ? ' class="hl"' : ''}>
      <td class="opt">${esc(clean)}${badge}</td>
      <td class="price">${priceCell}</td>
    </tr>`
  }).join('')

  return `<article class="card">
  <div class="card-head">
    <span class="card-num">${String(idx + 1).padStart(2, '0')}</span>
    <div class="card-head-txt">
      <h3>${esc(item.name)}</h3>
      <div class="card-tags">
        ${item.loc ? `<span class="tag">${esc(item.loc)}</span>` : ''}
        ${item.duration ? `<span class="tag alt">${esc(item.duration)}</span>` : ''}
      </div>
    </div>
  </div>
  ${item.desc ? `<p class="card-desc">${escLines(item.desc)}</p>` : ''}
  ${rows ? `<table class="opts">
    <thead><tr><th>Package</th><th class="r">${hidePrices ? 'Investment' : 'Price'}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>` : ''}
  ${!hidePrices && showGst ? '<p class="gst-note">* GST @ 18% extra as applicable.</p>' : ''}
</article>`
}

function summarySection(f) {
  if (f.hidePrices) return ''
  const items = f.items || []
  const baseSubtotal = items.reduce((sum, item) => {
    return sum + (item.options || []).reduce((s, o) => s + (Number(o.price) || 0), 0)
  }, 0)

  if (baseSubtotal <= 0) return ''

  const disc = Number(f.discountPercent) || 0
  const discountAmount = disc > 0 ? Math.round((baseSubtotal * disc) / 100) : 0
  const netSubtotal = baseSubtotal - discountAmount
  const showGst = f.showGst !== false
  const gstAmount = showGst ? Math.round(netSubtotal * 0.18) : 0
  const grandTotal = netSubtotal + gstAmount

  return `<div class="summary-box">
  <div class="summary-head">
    <div class="summary-title-wrap">
      <h3>Investment Summary</h3>
      <p>Total estimated investment for selected packages</p>
    </div>
    <span class="summary-badge">${items.length} Service${items.length > 1 ? 's' : ''}</span>
  </div>
  <div class="summary-table">
    <div class="s-row">
      <span>Subtotal (Base Price)</span>
      <b>${money(baseSubtotal)}</b>
    </div>
    ${disc > 0 ? `<div class="s-row disc">
      <span>Special Discount (${disc}% OFF)</span>
      <b class="disc-val">-${money(discountAmount)}</b>
    </div>
    <div class="s-row">
      <span>Net Subtotal</span>
      <b>${money(netSubtotal)}</b>
    </div>` : ''}
    ${showGst ? `<div class="s-row">
      <span>Estimated GST (18%)</span>
      <b>${money(gstAmount)}</b>
    </div>` : ''}
    <div class="s-row grand-total">
      <div>
        <span class="gt-lbl">Grand Total</span>
        <span class="gt-sub">${showGst ? '(Inclusive of 18% GST)' : '(GST @ 18% extra as applicable)'}</span>
      </div>
      <b class="gt-val">${money(grandTotal)}</b>
    </div>
  </div>
</div>`
}

function servicesSection(f) {
  const items = f.items || []
  if (!items.length) return ''
  const disc = Number(f.discountPercent) || 0

  return `<section class="block">
  <div class="sec-head">
    <h2>Services &amp; Packages</h2>
    <p>Aapke requirement ke hisaab se select ki gayi services aur unke packages.</p>
  </div>
  ${disc > 0 && !f.hidePrices ? `<div class="offer">
    <span class="offer-pct">${disc}% OFF</span>
    <span class="offer-txt">Special pricing applied on this proposal${f.validUntil ? ` — valid till <b>${esc(prettyDate(f.validUntil))}</b>` : ''}.</span>
  </div>` : ''}
  <div class="cards">${items.map((it, i) => serviceCard(it, f, i)).join('')}</div>
  ${summarySection(f)}
</section>`
}

/* Company credibility — har brochure me same rehta hai. */
const WHY = [
  { t: 'End-to-End Delivery', d: 'Strategy, design, development aur post-launch support — sab ek hi team se.' },
  { t: 'Dedicated Manager', d: 'Har project pe ek single point of contact, roz ka progress update.' },
  { t: 'On-Time, Every Time', d: 'Clear milestones aur committed timeline — kaam kab tak hoga, pehle se pata.' },
  { t: 'Post-Launch Support', d: 'Delivery ke baad bhi bug-fix aur guidance — aap akele nahi chhode jaate.' },
]

function whySection() {
  return `<section class="block">
  <div class="sec-head"><h2>Why ${esc(COMPANY_BRAND.name)}</h2></div>
  <div class="why">
    ${WHY.map((w) => `<div class="why-i"><b>${esc(w.t)}</b><span>${esc(w.d)}</span></div>`).join('')}
  </div>
</section>`
}

function noteSection(f) {
  if (!f.note) return ''
  return `<section class="block">
  <div class="note"><span class="note-lbl">A note for you</span><p>${escLines(f.note)}</p></div>
</section>`
}

function contactSection(f) {
  const rep = [
    f.preparedBy && `<b>${esc(f.preparedBy)}</b>${f.preparedByRole ? `<span>${esc(f.preparedByRole)}</span>` : ''}`,
    f.preparedByPhone && `<a href="tel:${esc(f.preparedByPhone)}">${esc(f.preparedByPhone)}</a>`,
    f.preparedByEmail && `<a href="mailto:${esc(f.preparedByEmail)}">${esc(f.preparedByEmail)}</a>`,
  ].filter(Boolean).join('')

  return `<section class="foot">
  <div class="foot-cta">
    <img class="foot-logo" src="${logoDataUri({ variant: 'light', id: 'ft' })}" alt="">
    <div>
      <h3>Aage badhne ke liye taiyaar?</h3>
      <p>Is brochure me se koi bhi package pasand aaya ho — bas reply kar dijiye, hum aage ka process shuru kar denge.</p>
    </div>
  </div>
  <div class="foot-grid">
    ${rep ? `<div class="foot-col"><span class="foot-lbl">Your Contact Person</span><div class="rep">${rep}</div></div>` : ''}
    <div class="foot-col">
      <span class="foot-lbl">${esc(COMPANY_BRAND.name)}</span>
      <div class="rep">
        <a href="tel:${esc(COMPANY_BRAND.phone)}">${esc(COMPANY_BRAND.phone)}</a>
        <a href="mailto:${esc(COMPANY_BRAND.email)}">${esc(COMPANY_BRAND.email)}</a>
        <a href="https://${esc(COMPANY_BRAND.website)}">${esc(COMPANY_BRAND.website)}</a>
      </div>
    </div>
    <div class="foot-col">
      <span class="foot-lbl">Office</span>
      <div class="rep"><span class="addr">${esc(COMPANY_BRAND.address)}</span></div>
    </div>
  </div>
  <p class="foot-fine">${esc(COMPANY_BRAND.legal)} &middot; Prices indicative and subject to final scope discussion${f.validUntil ? `. Valid till ${esc(prettyDate(f.validUntil))}` : ''}.</p>
</section>`
}

/* ── Styles ───────────────────────────────────────────────────────────────── */

function styles(T) {
  // Watermark — company ka logo har section ke background me (client ne yahi
  // maanga tha). Opacity SVG ke andar hi bake ki hai, overlay div se nahi:
  // overlay approach me dark sections pe seam dikhta tha.
  //   markInk   → safed background wale sections ke liye
  //   markLight → cover / footer ke dark gradient ke liye
  // print-color-adjust:exact ke bina Chrome print pe background gira deta hai.
  const markInk = logoDataUri({ variant: 'ink', f: T.deep, o: T.mid, opacity: 0.04, id: 'wmi' })
  const markLight = logoDataUri({ f: '#FFFFFF', o: '#FFFFFF', opacity: 0.08, id: 'wml' })

  return `
  *{box-sizing:border-box;margin:0;padding:0}
  :root{--deep:${T.deep};--mid:${T.mid};--light:${T.light};--soft:${T.soft};
        --ink:#16202B;--muted:#5B6875;--faint:#94A3B0;--line:#E4EAF0}
  html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font-family:'Segoe UI',system-ui,-apple-system,sans-serif;color:var(--ink);
       background:#E9EEF3;line-height:1.5;-webkit-font-smoothing:antialiased}

  .sheet{max-width:860px;margin:0 auto;background:#fff;box-shadow:0 24px 70px rgba(20,35,55,.16)}

  /* Watermark — logo poore content area ke background me, watermarked stationery
     jaisa. Ek hi .paper pe repeat-y karte hain (har section pe alag-alag nahi),
     warna har block apna clipped aadha logo dikhata hai — bhadda lagta hai.
     NOTE: yahan "background" shorthand kabhi mat likhna — wo image layer reset
     kar deta hai aur watermark gayab ho jata hai (ye bug ek baar aa chuka hai). */
  .paper{background-color:#fff;background-image:url("${markInk}");
    background-repeat:repeat-y;background-position:center top 60px;background-size:500px auto}
  .block{background:transparent}

  /* ---- Cover ---- */
  /* Do layer: upar watermark (safed, halka), neeche brand gradient. */
  .cover{color:#fff;padding:46px 52px 40px;background-color:var(--deep);
    background-image:url("${markLight}"),linear-gradient(140deg,var(--deep) 0%,var(--mid) 58%,var(--light) 140%);
    background-repeat:no-repeat,no-repeat;
    background-position:center center,center;
    background-size:450px auto,cover}
  .cover-top{display:flex;align-items:center;gap:14px}
  .cover-logo{width:60px;display:block}
  .cover-co-name{font-size:20px;font-weight:800;letter-spacing:-.3px;line-height:1.1}
  .cover-co-tag{font-size:11px;font-weight:600;opacity:.82;margin-top:3px;letter-spacing:.4px}
  .cover-mid{margin:44px 0 40px}
  .cover-kicker{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:2.4px;opacity:.78}
  .cover-title{font-size:36px;font-weight:800;letter-spacing:-.9px;line-height:1.15;margin-top:12px;max-width:16ch}
  .cover-for{margin-top:26px;display:inline-flex;flex-direction:column;gap:4px;
    border-left:3px solid rgba(255,255,255,.55);padding:2px 0 2px 14px}
  .cover-for-lbl{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:1.4px;opacity:.72}
  .cover-for-name{font-size:19px;font-weight:800;letter-spacing:-.2px}
  .cover-meta{display:flex;flex-wrap:wrap;gap:10px 34px;padding-top:20px;border-top:1px solid rgba(255,255,255,.22)}
  .cm{display:flex;flex-direction:column;gap:2px}
  .cm span{font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;opacity:.7}
  .cm b{font-size:13px;font-weight:700}

  /* ---- Blocks ---- */
  .block{padding:34px 52px}
  .intro-block{padding-bottom:6px}
  .intro{font-size:14.5px;font-weight:500;color:var(--muted);line-height:1.75;
    border-left:3px solid var(--light);padding-left:16px}
  .sec-head{margin-bottom:20px}
  .sec-head h2{font-size:22px;font-weight:800;letter-spacing:-.5px;color:var(--deep)}
  .sec-head h2::after{content:"";display:block;width:44px;height:3px;border-radius:2px;
    background:linear-gradient(90deg,var(--mid),var(--light));margin-top:8px}
  .sec-head p{margin-top:10px;font-size:13px;font-weight:500;color:var(--muted)}

  /* ---- Offer strip ---- */
  .offer{display:flex;align-items:center;gap:14px;margin-bottom:20px;padding:13px 18px;border-radius:14px;
    background:linear-gradient(100deg,var(--soft),#fff);border:1px solid var(--line)}
  .offer-pct{flex:none;background:var(--deep);color:#fff;font-size:13px;font-weight:800;
    padding:7px 13px;border-radius:9px;letter-spacing:.3px}
  .offer-txt{font-size:12.5px;font-weight:600;color:var(--muted)}
  .offer-txt b{color:var(--deep)}

  /* ---- Service cards ---- */
  .cards{display:flex;flex-direction:column;gap:16px}
  .card{border:1px solid var(--line);border-radius:16px;padding:20px 22px;background:#fff;
    break-inside:avoid;page-break-inside:avoid}
  .card-head{display:flex;align-items:flex-start;gap:14px}
  .card-num{flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;
    background:var(--soft);color:var(--deep);font-size:13px;font-weight:800}
  .card-head-txt h3{font-size:17px;font-weight:800;letter-spacing:-.3px;color:var(--ink)}
  .card-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
  .tag{font-size:10.5px;font-weight:700;padding:3px 10px;border-radius:999px;
    background:var(--soft);color:var(--mid);letter-spacing:.2px}
  .tag.alt{background:#F1F4F7;color:var(--muted)}
  .card-desc{margin-top:12px;font-size:13px;font-weight:500;color:var(--muted);line-height:1.7}

  .opts{width:100%;border-collapse:collapse;margin-top:15px}
  .opts th{text-align:left;font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:1.1px;
    color:var(--faint);padding:0 0 8px;border-bottom:1px solid var(--line)}
  .opts th.r{text-align:right}
  .opts td{padding:11px 0;border-bottom:1px solid #F0F4F7;vertical-align:middle}
  .opts tr:last-child td{border-bottom:0;padding-bottom:0}
  .opts .opt{font-size:13.5px;font-weight:700;color:var(--ink)}
  .opts tr.hl .opt{color:var(--deep)}
  .pop{display:inline-block;margin-left:9px;font-size:9px;font-weight:800;letter-spacing:.6px;
    text-transform:uppercase;padding:3px 8px;border-radius:999px;background:var(--deep);color:#fff;vertical-align:middle}
  .opts .price{text-align:right;white-space:nowrap}
  .was{display:inline-block;margin-right:9px;font-size:12px;font-weight:600;color:var(--faint);text-decoration:line-through}
  .now{font-size:15px;font-weight:800;color:var(--deep)}
  .on-req{font-size:12.5px;font-weight:700;color:var(--mid)}
  .gst-note{margin-top:11px;font-size:10.5px;font-weight:600;color:var(--faint)}

  /* ---- Summary Box ---- */
  .summary-box{margin-top:22px;border:1px solid var(--line);border-radius:16px;padding:20px 24px;
    background:linear-gradient(135deg,#ffffff 0%,var(--soft) 100%);break-inside:avoid;page-break-inside:avoid}
  .summary-head{display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;
    border-bottom:1px solid var(--line);margin-bottom:14px}
  .summary-title-wrap h3{font-size:16px;font-weight:800;color:var(--deep);letter-spacing:-.3px}
  .summary-title-wrap p{font-size:11.5px;font-weight:600;color:var(--muted);margin-top:2px}
  .summary-badge{font-size:10.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:var(--deep);color:#fff}
  .summary-table{display:flex;flex-direction:column;gap:10px}
  .s-row{display:flex;align-items:center;justify-content:space-between;font-size:13.5px;color:var(--muted);font-weight:600}
  .s-row b{color:var(--ink);font-weight:700}
  .s-row.disc .disc-val{color:#e11d48;font-weight:800}
  .s-row.grand-total{margin-top:6px;padding-top:14px;border-top:2px solid var(--deep);align-items:flex-end}
  .gt-lbl{display:block;font-size:14px;font-weight:800;color:var(--deep)}
  .gt-sub{display:block;font-size:10.5px;font-weight:600;color:var(--faint);margin-top:2px}
  .gt-val{font-size:22px;font-weight:900;color:var(--deep);letter-spacing:-.5px}

  /* ---- Why us ---- */
  .why{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .why-i{border:1px solid var(--line);border-radius:13px;padding:14px 16px;break-inside:avoid}
  .why-i b{display:block;font-size:13.5px;font-weight:800;color:var(--deep)}
  .why-i span{display:block;margin-top:5px;font-size:12px;font-weight:500;color:var(--muted);line-height:1.6}

  /* ---- Personal note ---- */
  .note{border-radius:16px;padding:18px 22px;background:var(--soft);border:1px solid var(--line);break-inside:avoid}
  .note-lbl{font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:1.3px;color:var(--mid)}
  .note p{margin-top:8px;font-size:13.5px;font-weight:500;color:var(--ink);line-height:1.75}

  /* ---- Footer ---- */
  .foot{color:#fff;padding:34px 52px 30px;break-inside:avoid;background-color:var(--deep);
    background-image:url("${markLight}"),linear-gradient(140deg,var(--deep),var(--mid));
    background-repeat:no-repeat,no-repeat;
    background-position:center center,center;
    background-size:420px auto,cover}
  .foot-cta{display:flex;align-items:center;gap:18px;padding-bottom:22px;border-bottom:1px solid rgba(255,255,255,.2)}
  .foot-logo{width:52px;flex:none;display:block}
  .foot-cta h3{font-size:19px;font-weight:800;letter-spacing:-.3px}
  .foot-cta p{margin-top:6px;font-size:12.5px;font-weight:500;opacity:.85;line-height:1.65;max-width:52ch}
  .foot-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;padding:22px 0}
  .foot-lbl{font-size:9.5px;font-weight:800;text-transform:uppercase;letter-spacing:1.3px;opacity:.68}
  .rep{margin-top:9px;display:flex;flex-direction:column;gap:4px}
  .rep b{font-size:14px;font-weight:800}
  .rep span{font-size:11.5px;font-weight:600;opacity:.8}
  .rep .addr{line-height:1.6}
  .rep a{font-size:12.5px;font-weight:700;color:#fff;text-decoration:none;opacity:.92}
  .foot-fine{font-size:10px;font-weight:500;opacity:.6;padding-top:16px;border-top:1px solid rgba(255,255,255,.16);line-height:1.6}

  /* ---- Print / PDF ---- */
  @page{size:A4;margin:0}
  @media print{
    body{background:#fff}
    .sheet{max-width:none;box-shadow:none}
    .cover{min-height:100vh;display:flex;flex-direction:column;justify-content:space-between}
    .block{page-break-inside:auto}
    .foot{page-break-before:auto}
  }
  @media (max-width:640px){
    .cover{padding:32px 24px}
    .cover-title{font-size:27px}
    .block{padding:26px 24px}
    .foot{padding:28px 24px}
    .why,.foot-grid{grid-template-columns:1fr}
    .cover,.foot{background-size:320px auto,cover;background-position:center center,center}
    .paper{background-size:340px auto;background-position:center top 30px}
  }`
}

/* ── Public API ───────────────────────────────────────────────────────────── */

/**
 * Poora standalone brochure document (string).
 *
 * @param {object} form  Brochure Studio ka form (shape upar documented hai)
 * @param {object} opts
 * @param {string} opts.toolbar  marker ki jagah lagne wala HTML. Chhod do to
 *                               marker waisa ka waisa rehta hai — yahi version
 *                               server pe store hota hai (public route apna
 *                               toolbar khud inject karta hai).
 */
export function buildBrochureHtml(form = {}, opts = {}) {
  const f = { items: [], ...form }
  const T = BROCHURE_THEMES[f.theme] || BROCHURE_THEMES.ocean
  const who = f.clientName ? ` — ${f.clientName}` : ''

  const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(COMPANY_BRAND.name)} — Service Brochure${esc(who)}</title>
<style>${styles(T)}</style>
</head><body>
${TOOLBAR_MARKER}
<div class="sheet">
${coverSection(f, T)}
<div class="paper">
${introSection(f)}
${servicesSection(f)}
${whySection()}
${noteSection(f)}
</div>
${contactSection(f)}
</div>
</body></html>`

  return opts.toolbar ? doc.replace(TOOLBAR_MARKER, opts.toolbar) : doc
}

/* Employee ke apne print window ka toolbar (public page apna alag banata hai). */
const LOCAL_TOOLBAR = `<div style="position:sticky;top:0;z-index:99;display:flex;gap:10px;justify-content:flex-end;
  padding:10px 18px;background:#1F3D5C">
  <button onclick="window.print()" style="border:0;cursor:pointer;background:#7EB2DB;color:#0f2233;
    font:700 12.5px system-ui;padding:9px 16px;border-radius:10px">&#11015; Download PDF</button>
  <button onclick="window.close()" style="border:0;cursor:pointer;background:rgba(255,255,255,.16);color:#fff;
    font:700 12.5px system-ui;padding:9px 16px;border-radius:10px">Close</button>
</div>
<style>@media print{div[style*="sticky"]{display:none!important}}</style>`

/** Naye window me brochure kholta hai — wahan se Print / Save as PDF. */
export function openBrochurePreview(form) {
  const html = buildBrochureHtml(form, { toolbar: LOCAL_TOOLBAR })
  const w = window.open('', '_blank', 'width=960,height=1040')
  if (!w) return false
  w.document.open()
  w.document.write(html)
  w.document.close()
  w.focus()
  return true
}

/** Client ko WhatsApp pe bhejne wala ready message. */
export function brochureMessage(form, url) {
  const name = form.clientName ? `${form.clientName} ji` : 'Sir/Ma\'am'
  const services = (form.items || []).map((i) => `• ${i.name}`).join('\n')
  const validity = form.validUntil ? `\n\nYe pricing ${prettyDate(form.validUntil)} tak valid hai.` : ''
  const from = form.preparedBy ? `\n\n— ${form.preparedBy}, ${COMPANY_BRAND.name}` : ''

  return `Namaste ${name} 🙏

${COMPANY_BRAND.name} ki taraf se aapke liye customized brochure taiyaar hai:
${url}

${services ? `Isme ye services shaamil hain:\n${services}` : ''}${validity}

Link kholkar "Download PDF" pe tap karke aap ise save bhi kar sakte hain. Koi bhi sawaal ho to bata dijiye.${from}`
}

export { prettyDate, afterDiscount, splitOptionName }
