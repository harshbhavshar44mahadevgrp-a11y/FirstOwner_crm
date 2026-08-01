"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

/*
 * First Owner Media — Service Inquiry Form. The page a client lands on from
 * "Get Quote" on /services. Matches the CRM theme (indigo → cyan, white cards).
 *
 * The client picks a package, tells us the requirement, budget and timeline.
 * Nothing is charged here — the team reviews the inquiry in the CRM's Client
 * Registration tab and sends back a proposal. The indicative price shown is
 * only the package's list price; the server stores its own copy so a tampered
 * form can never change what we quote.
 */
type Service = {
  slug: string; name: string; price: number; duration: string; img: string;
  desc: string; loc: string; nextDate: string;
  options: { name: string; price: number }[];
  deliveryModes: string[];
};

const BUDGETS = [
  "Under ₹25,000",
  "₹25,000 – ₹50,000",
  "₹50,000 – ₹1,00,000",
  "₹1,00,000 – ₹3,00,000",
  "₹3,00,000+",
  "Not decided yet",
];
const TIMELINES = ["ASAP (within 2 weeks)", "This month", "Next 1–3 months", "Just exploring"];
const SOURCES = ["Google Search", "Instagram", "Facebook / Meta Ads", "LinkedIn", "Referral", "WhatsApp", "Other"];
const COMPANY_TYPES = ["Startup", "Small Business", "Agency", "Enterprise", "Individual / Creator"];

const inr = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const TERMS = `• This form is an inquiry only — nothing is charged and no slot is blocked until a proposal is accepted.
• Final pricing depends on the confirmed scope of work; the listed price is indicative.
• Delivery timeline starts from the date of advance payment and receipt of all required content.
• Third-party costs (domain, hosting, paid plugins, stock media, ad spend) are billed separately at actuals.
• Your details are used only to contact you about this inquiry and are never sold or shared.`;

export default function RegisterClient() {
  const params = useSearchParams();
  const slug = params.get("slug") || "";

  const [service, setService] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");

  const [pkg, setPkg] = useState("");
  const [deliveryMode, setDeliveryMode] = useState("");
  const [startDate, setStartDate] = useState("");
  const [company, setCompany] = useState("");
  const [companyType, setCompanyType] = useState("");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [website, setWebsite] = useState("");
  const [budget, setBudget] = useState("");
  const [timeline, setTimeline] = useState("");
  const [requirement, setRequirement] = useState("");
  const [source, setSource] = useState("");
  const [terms, setTerms] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ inquiryNo: string; service: string; indicative: number } | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true); setLoadErr("");
      try {
        const r = await fetch(`/api/service-inquiry?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
        const d = await r.json();
        if (d?.ok && d.service) {
          setService(d.service);
          setPkg(d.service.options?.[0]?.name || "");
          setDeliveryMode(d.service.deliveryModes?.[0] || "");
          setStartDate(d.service.nextDate || "");
        } else setLoadErr(d?.error || "Service nahi mili.");
      } catch { setLoadErr("Network error — dobara try karo."); }
      setLoading(false);
    })();
  }, [slug]);

  const option = useMemo(
    () => service?.options.find((o) => o.name === pkg) || service?.options[0],
    [service, pkg]
  );
  const indicative = option?.price ?? service?.price ?? 0;

  const submit = async () => {
    setErr("");
    if (!name.trim() || !mobile.trim()) { setErr("Naam aur mobile number zaroori hai."); return; }
    if (!requirement.trim()) { setErr("Apni requirement short me likhiye."); return; }
    if (!terms) { setErr("Terms and Conditions accept karna zaroori hai."); return; }

    setBusy(true);
    try {
      const r = await fetch("/api/service-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "submit",
          form: {
            service: service?.name || "",
            package: pkg,
            deliveryMode,
            startDate,
            company, companyType,
            name, mobile, email, city, website,
            budget, timeline, requirement, source,
            termsAccepted: true,
          },
        }),
      });
      const d = await r.json();
      if (d?.ok) setDone({ inquiryNo: d.inquiryNo, service: d.service, indicative: d.indicative });
      else setErr(d?.error || "Submit nahi ho paya.");
    } catch { setErr("Network error — dobara try karo."); }
    setBusy(false);
  };

  const clear = () => {
    setCompany(""); setCompanyType(""); setName(""); setMobile(""); setEmail("");
    setCity(""); setWebsite(""); setBudget(""); setTimeline(""); setRequirement("");
    setSource(""); setTerms(false); setErr("");
  };

  // ── success ──
  if (done) {
    return (
      <main className="rf">
        <div className="rf-wrap rf-narrow">
          <div className="rf-card rf-success">
            <div className="rf-tick">✓</div>
            <h1>Inquiry Submitted</h1>
            <p>Aapki inquiry mil gayi hai. Hamari team requirement review karke aapko scope, timeline aur final pricing ke saath proposal bhejegi.</p>
            <div className="rf-regno">{done.inquiryNo}</div>
            <div className="rf-sumgrid rf-sumgrid-2">
              <div><span>SERVICE</span><b className="rf-sm-b">{done.service}</b></div>
              <div><span>INDICATIVE</span><b>{done.indicative ? inr(done.indicative) : "On request"}</b></div>
            </div>
            <p className="rf-note">Inquiry number note kar lijiye — aage baat karte waqt kaam aayega.</p>
            <Link className="rf-btn" href="/services">← Back to Services</Link>
          </div>
        </div>
        <style>{CSS}</style>
      </main>
    );
  }

  return (
    <main className="rf">
      <header className="rf-bar">
        <div className="rf-bar-in">
          <div className="rf-brand">
            <span className="rf-logo">FO</span>
            <span><b>Service Inquiry Form</b><i>First Owner Media</i></span>
          </div>
          <Link className="rf-btn-ghost" href="/services">← All Services</Link>
        </div>
      </header>

      <div className="rf-wrap">
        {loading ? (
          <div className="rf-card rf-center"><span className="rf-spin" /> Service load ho rahi hai…</div>
        ) : loadErr || !service ? (
          <div className="rf-card rf-center">
            <p className="rf-err">{loadErr || "Service nahi mili."}</p>
            <Link className="rf-btn" href="/services">← Services pe wapas jao</Link>
          </div>
        ) : (
          <>
            {/* ── service details ── */}
            <section className="rf-card">
              <div className="rf-h-row">
                <h2 className="rf-h">Service Details</h2>
                <span className="rf-total-top">{indicative ? `${inr(indicative)} onwards` : "Price on request"}</span>
              </div>
              <p className="rf-sub">{service.desc || "Neeche apni requirement bhariye — team scope ke hisaab se final quote bhejegi."}</p>
              <div className="rf-grid2">
                <div className="rf-f">
                  <label>Service <i>*</i></label>
                  <input value={service.name} readOnly className="rf-ro" />
                </div>
                <div className="rf-f">
                  <label>Package</label>
                  <select value={pkg} onChange={(e) => setPkg(e.target.value)}>
                    {service.options.map((o) => (
                      <option key={o.name} value={o.name}>{o.name}{o.price ? ` — ${inr(o.price)}` : ""}</option>
                    ))}
                  </select>
                </div>
                <div className="rf-f">
                  <label>Delivery Mode</label>
                  {service.deliveryModes.length ? (
                    <select value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value)}>
                      <option value="">Select delivery mode</option>
                      {service.deliveryModes.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  ) : (
                    <input value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value)} placeholder="Remote / On-site / Hybrid" />
                  )}
                </div>
                <div className="rf-f">
                  <label>Preferred Start Date</label>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                  <small>{service.nextDate ? `Next available slot: ${service.nextDate}` : "Koi fixed slot nahi — apni pasand ki date choose karo."}</small>
                </div>
              </div>
            </section>

            {/* ── client details ── */}
            <section className="rf-card">
              <h2 className="rf-h">Your Details</h2>
              <div className="rf-grid2">
                <div className="rf-f"><label>Your Name <i>*</i></label>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name" /></div>
                <div className="rf-f"><label>Contact Number <i>*</i></label>
                  <input value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="Enter mobile number" inputMode="tel" /></div>
                <div className="rf-f"><label>Email <span className="rf-opt">optional</span></label>
                  <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" inputMode="email" /></div>
                <div className="rf-f"><label>City <span className="rf-opt">optional</span></label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Enter city" /></div>
                <div className="rf-f"><label>Company / Brand <span className="rf-opt">optional</span></label>
                  <input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company or brand name" /></div>
                <div className="rf-f"><label>Business Type <span className="rf-opt">optional</span></label>
                  <select value={companyType} onChange={(e) => setCompanyType(e.target.value)}>
                    <option value="">Select business type</option>
                    {COMPANY_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select></div>
                <div className="rf-f"><label>Website / Social Link <span className="rf-opt">optional</span></label>
                  <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="yoursite.com or @yourhandle" /></div>
                <div className="rf-f"><label>How did you find us? <span className="rf-opt">optional</span></label>
                  <select value={source} onChange={(e) => setSource(e.target.value)}>
                    <option value="">Select source</option>
                    {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select></div>
              </div>
            </section>

            {/* ── project brief ── */}
            <section className="rf-card">
              <h2 className="rf-h">Project Brief</h2>
              <div className="rf-grid2">
                <div className="rf-f"><label>Budget Range</label>
                  <select value={budget} onChange={(e) => setBudget(e.target.value)}>
                    <option value="">Select budget range</option>
                    {BUDGETS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                  <small>Isse hum aapke budget ke hisaab se sahi package suggest kar paate hain.</small></div>
                <div className="rf-f"><label>Kab tak chahiye?</label>
                  <select value={timeline} onChange={(e) => setTimeline(e.target.value)}>
                    <option value="">Select timeline</option>
                    {TIMELINES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select></div>
              </div>
              <div className="rf-f rf-f-full">
                <label>Requirement Details <i>*</i></label>
                <textarea rows={5} value={requirement} onChange={(e) => setRequirement(e.target.value)}
                  placeholder="Kya banwana hai, kaunse features chahiye, koi reference website / channel ho to link — jitna detail me likhenge, quote utna accurate aayega." />
              </div>
            </section>

            {/* ── T&C ── */}
            <section className="rf-card">
              <button className="rf-terms-toggle" onClick={() => setShowTerms((s) => !s)}>
                {showTerms ? "▾" : "▸"} Terms and Conditions (Read More)
              </button>
              {showTerms && <div className="rf-terms">{TERMS.split("\n").map((l, i) => <p key={i}>{l}</p>)}</div>}
              <label className="rf-check">
                <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                <span>I read all <b>Terms and Conditions</b> and agree with it.</span>
              </label>
            </section>

            {err && <div className="rf-err rf-err-box">{err}</div>}

            <div className="rf-actions">
              <button className="rf-btn-ghost" onClick={clear}>Clear</button>
              <button className="rf-btn" onClick={submit} disabled={busy}>
                {busy ? <><span className="rf-spin rf-spin-sm" /> Submitting…</> : "Submit Inquiry"}
              </button>
            </div>
            <p className="rf-foot-note">Service selected. Zaroori details bharke Submit dabao — koi payment abhi nahi.</p>
          </>
        )}
      </div>
      <footer className="rf-foot">© First Owner Media · This form is powered by First Owner CRM.</footer>
      <style>{CSS}</style>
    </main>
  );
}

const CSS = `
  .rf { min-height:100vh; background:linear-gradient(180deg,#eef2ff 0%,#f8fafc 45%,#ecfeff 100%); color:#0f172a;
        font-family:'Plus Jakarta Sans',"Segoe UI",-apple-system,Roboto,Helvetica,Arial,sans-serif; padding-bottom:30px; }
  .rf-wrap { max-width:920px; margin:0 auto; padding:18px; display:flex; flex-direction:column; gap:14px; }
  .rf-narrow { max-width:560px; }

  .rf-bar { background:#0f172a; color:#fff; }
  .rf-bar-in { max-width:920px; margin:0 auto; padding:13px 18px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
  .rf-brand { display:flex; align-items:center; gap:10px; }
  .rf-brand span:last-child { display:flex; flex-direction:column; line-height:1.25; }
  .rf-brand b { font-size:14.5px; font-weight:800; }
  .rf-brand i { font-size:11px; font-style:normal; color:#94a3b8; font-weight:600; }
  .rf-logo { display:grid; place-items:center; width:34px; height:34px; border-radius:9px; flex-shrink:0;
             background:linear-gradient(135deg,#4f46e5,#06b6d4); color:#fff; font-size:11.5px; font-weight:900; }

  .rf-card { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:18px; box-shadow:0 6px 20px rgba(15,23,42,.05); }
  .rf-center { text-align:center; padding:40px; font-size:13.5px; font-weight:600; color:#475569; }
  .rf-h { font-size:15px; font-weight:900; margin:0 0 12px; padding-left:10px; border-left:3px solid #4f46e5; }
  .rf-h-row { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
  .rf-h-row .rf-h { margin-bottom:0; }
  .rf-total-top { font-size:16px; font-weight:900; color:#0e7490; }
  .rf-sub { font-size:11.5px; color:#64748b; margin:8px 0 12px; }

  .rf-grid2 { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  @media (max-width:700px){ .rf-grid2 { grid-template-columns:1fr; } }

  .rf-f { display:flex; flex-direction:column; }
  .rf-f-sm { max-width:300px; }
  .rf-f-full { margin-top:12px; }
  .rf-f label { font-size:11.5px; font-weight:800; color:#334155; margin-bottom:5px; }
  .rf-f label i { color:#e11d48; font-style:normal; }
  .rf-opt { font-weight:600; color:#94a3b8; font-size:10.5px; }
  .rf-f input, .rf-f select, .rf-f textarea {
    border:1px solid #e2e8f0; border-radius:9px; padding:9px 11px; font-size:13px; font-family:inherit; color:#0f172a;
    background:#fff; outline:none; width:100%; }
  .rf-f textarea { resize:vertical; line-height:1.6; }
  .rf-f input:focus, .rf-f select:focus, .rf-f textarea:focus { border-color:#818cf8; box-shadow:0 0 0 3px rgba(99,102,241,.12); }
  .rf-f small { font-size:10.5px; color:#94a3b8; margin-top:4px; line-height:1.45; }
  .rf-ro { background:#f8fafc !important; color:#475569 !important; }

  .rf-terms-toggle { background:none; border:none; cursor:pointer; font-family:inherit; font-size:13px; font-weight:900; color:#3730a3; padding:0; }
  .rf-terms { margin-top:10px; border:1px solid #e2e8f0; border-radius:11px; padding:12px; background:#fcfdff; }
  .rf-terms p { font-size:11.5px; color:#475569; line-height:1.7; margin:0 0 6px; }
  .rf-check { display:flex; align-items:center; gap:9px; margin-top:12px; padding:11px; border-radius:10px; background:#ecfeff; border:1px solid #a5f3fc; cursor:pointer; }
  .rf-check input { width:16px; height:16px; accent-color:#0e7490; cursor:pointer; }
  .rf-check span { font-size:12.5px; font-weight:600; color:#0f172a; }

  .rf-actions { display:flex; gap:10px; justify-content:flex-end; }
  .rf-btn { display:inline-flex; align-items:center; gap:8px; justify-content:center; border:none; cursor:pointer; text-decoration:none;
            background:linear-gradient(90deg,#4f46e5,#06b6d4); color:#fff; font-weight:800; font-size:13px; font-family:inherit;
            padding:11px 24px; border-radius:10px; box-shadow:0 8px 20px rgba(79,70,229,.25); }
  .rf-btn:disabled { opacity:.6; cursor:default; }
  .rf-btn-ghost { display:inline-flex; align-items:center; justify-content:center; cursor:pointer; text-decoration:none; background:#fff;
                  color:#334155; border:1px solid #e2e8f0; font-weight:700; font-size:12.5px; font-family:inherit; padding:11px 20px; border-radius:10px; }

  .rf-err { color:#b91c1c; font-size:12.5px; font-weight:700; }
  .rf-err-box { background:#fef2f2; border:1px solid #fecaca; border-radius:10px; padding:11px 13px; }
  .rf-foot-note { text-align:center; font-size:11.5px; color:#64748b; margin:0; }
  .rf-foot { text-align:center; font-size:11px; color:#94a3b8; padding:16px; }

  .rf-spin { display:inline-block; width:15px; height:15px; border:2px solid #c7d2fe; border-top-color:#4f46e5; border-radius:50%;
             animation:rfspin .7s linear infinite; vertical-align:-2px; margin-right:6px; }
  .rf-spin-sm { width:13px; height:13px; border-color:rgba(255,255,255,.4); border-top-color:#fff; }
  @keyframes rfspin { to { transform:rotate(360deg); } }

  .rf-success { text-align:center; }
  .rf-tick { width:56px; height:56px; margin:0 auto 14px; display:grid; place-items:center; border-radius:50%; font-size:26px; color:#fff;
             background:linear-gradient(135deg,#059669,#14b8a6); box-shadow:0 10px 24px rgba(5,150,105,.3); }
  .rf-success h1 { font-size:20px; font-weight:900; margin:0 0 8px; }
  .rf-success p { font-size:13px; color:#475569; line-height:1.65; margin:0 0 14px; }
  .rf-regno { display:inline-block; font-size:15px; font-weight:900; letter-spacing:.04em; color:#3730a3;
              background:#eef2ff; border:1px dashed #a5b4fc; border-radius:10px; padding:10px 18px; margin-bottom:16px; }
  .rf-sumgrid { display:grid; grid-template-columns:repeat(3,1fr); gap:9px; margin-bottom:14px; }
  .rf-sumgrid-2 { grid-template-columns:repeat(2,1fr); }
  .rf-sumgrid div { border:1px solid #e2e8f0; border-radius:10px; padding:10px; }
  .rf-sumgrid span { display:block; font-size:9px; font-weight:900; letter-spacing:.06em; color:#94a3b8; }
  .rf-sumgrid b { font-size:15px; font-weight:900; color:#0e7490; }
  .rf-sm-b { font-size:12.5px !important; line-height:1.35; }
  .rf-note { font-size:11.5px !important; color:#64748b !important; }
`;
