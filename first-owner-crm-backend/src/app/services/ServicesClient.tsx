"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

/*
 * Public service catalogue — the link staff share with clients from the CRM's
 * Client Registration tab. Styled to match the First Owner CRM (indigo → cyan,
 * white cards, soft glass) rather than the marketing site.
 *
 * Client picks a service → Get Quote → /services/register?slug=<service>
 */
type Service = {
  slug: string; name: string; price: number; duration: string; img: string;
  desc: string; loc: string; nextDate: string; slots: number;
  video?: string;
  slotsTotal?: number; slotsTaken?: number; slotsLeft?: number | null; soldOut?: boolean;
  options: { name: string; price: number }[];
  deliveryModes: string[];
  stats: { orders: number; inquiries: number; todayEnquiry: number };
};

const inr = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const fmtDate = (d: string) => {
  if (!d) return "—";
  try {
    return new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch { return d; }
};

const STEPS = [
  ["Step 01", "Select Service"],
  ["Step 02", "Share Requirement"],
  ["Step 03", "Get Proposal"],
  ["Step 04", "Project Kickoff"],
];

export default function ServicesClient() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  const load = async () => {
    setLoading(true); setErr("");
    try {
      const r = await fetch("/api/service-inquiry", { cache: "no-store" });
      const d = await r.json();
      if (d?.ok) setServices(d.services || []);
      else setErr(d?.error || "Services load nahi ho payi.");
    } catch { setErr("Network error — dobara try karo."); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const today = new Date().toISOString().slice(0, 10);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return !s ? services : services.filter((t) => `${t.name} ${t.loc}`.toLowerCase().includes(s));
  }, [services, q]);
  const liveCount = services.filter((t) => t.nextDate && t.nextDate >= today).length;

  return (
    <main className="tp">
      {/* ── top bar ── */}
      <header className="tp-bar">
        <div className="tp-bar-in">
          <div className="tp-brand">
            <span className="tp-logo">FO</span>
            <span>
              <b>First Owner Media</b>
              <i>Service Inquiry &amp; Onboarding</i>
            </span>
          </div>
          <div className="tp-bar-act">
            <a className="tp-btn-ghost" href="https://firstowner.com" target="_blank" rel="noreferrer">Main Website</a>
            <a className="tp-btn" href="#services">View Services</a>
          </div>
        </div>
      </header>

      <div className="tp-wrap">
        {/* ── hero ── */}
        <section className="tp-hero">
          <div className="tp-hero-l">
            <span className="tp-pill">AI · IT SOLUTIONS · DIGITAL MARKETING</span>
            <h1>Pick the Service Your Business Needs</h1>
            <p>
              Explore First Owner Media&apos;s service packages — websites, custom CRM &amp; SaaS,
              video editing, Meta ads and SEO. Choose one, share your requirement, and our team
              will send you a detailed proposal.
            </p>
            <div className="tp-hero-btns">
              <a className="tp-btn-amber" href="#services">Browse Services</a>
              <a className="tp-btn-dark" href="https://firstowner.com" target="_blank" rel="noreferrer">
                www.firstowner.com
              </a>
            </div>
          </div>
          <aside className="tp-how">
            <h2>How it works</h2>
            {STEPS.map(([s, t]) => (
              <div className="tp-step" key={s}><span>{s}</span><b>{t}</b></div>
            ))}
            <p className="tp-how-note">Select a service, share your requirement and budget, and we will get back with a proposal and timeline.</p>
          </aside>
        </section>

        {/* ── services ── */}
        <section className="tp-card" id="services">
          <div className="tp-card-head">
            <div>
              <h2>Available Services</h2>
              <p>{liveCount} service{liveCount === 1 ? "" : "s"} taking new projects · {services.length} total — pick one to send your requirement.</p>
            </div>
            <div className="tp-search">
              <input placeholder="Search service name…" value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="tp-btn-ghost" onClick={() => setQ("")}>Clear</button>
              <button className="tp-btn" onClick={load}>Refresh</button>
            </div>
          </div>

          {loading ? (
            <div className="tp-empty"><span className="tp-spin" /> Services load ho rahi hain…</div>
          ) : err ? (
            <div className="tp-err">{err}</div>
          ) : !shown.length ? (
            <div className="tp-empty">Koi service nahi mili. Search clear karke dekho.</div>
          ) : (
            <div className="tp-grid">
              {shown.map((t) => {
                const live = !!t.nextDate && t.nextDate >= today;
                return (
                  <article className="tp-svc" key={t.slug}>
                    <div
                      className="tp-svc-img"
                      onMouseEnter={(e) => { const v = e.currentTarget.querySelector("video") as HTMLVideoElement | null; if (v) { v.currentTime = 0; v.play().catch(() => {}); } }}
                      onMouseLeave={(e) => { const v = e.currentTarget.querySelector("video") as HTMLVideoElement | null; if (v) { v.pause(); } }}
                    >
                      {t.img ? <img src={t.img} alt={t.name} loading="lazy" /> : <div className="tp-noimg">💻</div>}
                      {/* Hover pe service ki apni video chalti hai (muted loop) */}
                      {t.video && <video className="tp-svc-vid" src={t.video} muted loop playsInline preload="none" poster={t.img || undefined} />}
                      {live && <span className="tp-live">TAKING ORDERS</span>}
                      {t.duration && <span className="tp-dur">{t.duration}</span>}
                    </div>
                    <div className="tp-svc-body">
                      <h3>{t.name}</h3>
                      <p className="tp-desc">{t.desc}</p>

                      <div className="tp-facts">
                        <div><span>TIMELINE</span><b>{t.duration || "—"}</b></div>
                        <div><span>NEXT SLOT</span><b>{t.nextDate ? fmtDate(t.nextDate) : "On request"}</b></div>
                      </div>

                      <div className="tp-price">
                        <span>STARTING FROM</span><b>{inr(t.price)}</b>
                        {/* Live slots — admin ne monthly slots set kiye to dikhte hain */}
                        {t.slotsLeft != null && (
                          t.slotsLeft <= 0
                            ? <span className="tp-slot tp-slot-out">FULLY BOOKED</span>
                            : <span className={`tp-slot ${t.slotsLeft <= 2 ? "tp-slot-low" : "tp-slot-ok"}`}>{t.slotsLeft} slots left</span>
                        )}
                      </div>

                      <div className="tp-stats">
                        <div><b>{t.stats.orders}</b><span>TOTAL ORDERS</span></div>
                        <div className="tp-stat-alt"><b>{t.stats.inquiries}</b><span>TOTAL INQUIRIES</span></div>
                        <div><b>{t.stats.todayEnquiry}</b><span>TODAY&apos;S ENQUIRY</span></div>
                        <div className="tp-stat-alt"><b>{t.options.length}</b><span>PACKAGES</span></div>
                      </div>

                      <div className="tp-svc-act">
                        {t.slotsLeft != null && t.slotsLeft <= 0
                          ? <span className="tp-btn tp-sm tp-btn-dis">Fully Booked</span>
                          : <Link className="tp-btn tp-sm" href={`/services/register?slug=${encodeURIComponent(t.slug)}`}>Get Quote</Link>}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ── footer ── */}
      <footer className="tp-foot">
        <div className="tp-foot-in">
          <div>
            <div className="tp-brand tp-brand-f">
              <span className="tp-logo">FO</span><b>First Owner Media</b>
            </div>
            <p>AI-powered IT solutions and digital marketing — websites, custom CRM &amp; SaaS platforms, web &amp; mobile apps, video editing, Meta ads, SEO and social media growth.</p>
          </div>
          <div>
            <h4>Quick Links</h4>
            <a href="https://firstowner.com" target="_blank" rel="noreferrer">www.firstowner.com</a>
            <a href="#services">Get a Quote</a>
          </div>
          <div>
            <h4>What happens next</h4>
            <p>Select a service, fill the inquiry form with your requirement and budget. Our team reviews it and sends a proposal with scope and timeline.</p>
          </div>
        </div>
        <div className="tp-foot-bar">© First Owner Media. All rights reserved.</div>
      </footer>

      <style>{`
        .tp { min-height:100vh; background:linear-gradient(180deg,#eef2ff 0%,#f8fafc 40%,#ecfeff 100%); color:#0f172a;
              font-family:'Plus Jakarta Sans',"Segoe UI",-apple-system,Roboto,Helvetica,Arial,sans-serif; }
        .tp-wrap { max-width:1180px; margin:0 auto; padding:18px 18px 40px; }

        .tp-bar { background:#fff; border-bottom:1px solid #e2e8f0; position:sticky; top:0; z-index:20; }
        .tp-bar-in { max-width:1180px; margin:0 auto; padding:12px 18px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
        .tp-brand { display:flex; align-items:center; gap:10px; }
        .tp-brand span:last-child { display:flex; flex-direction:column; line-height:1.2; }
        .tp-brand b { font-size:14.5px; font-weight:800; }
        .tp-brand i { font-size:11px; font-style:normal; color:#64748b; font-weight:600; }
        .tp-logo { display:grid; place-items:center; width:36px; height:36px; border-radius:10px; flex-shrink:0;
                   background:linear-gradient(135deg,#4f46e5,#06b6d4); color:#fff; font-size:12px; font-weight:900; letter-spacing:.04em; }
        .tp-bar-act { display:flex; gap:8px; }

        .tp-btn { display:inline-flex; align-items:center; justify-content:center; border:none; cursor:pointer; text-decoration:none;
                  background:linear-gradient(90deg,#4f46e5,#06b6d4); color:#fff; font-weight:800; font-size:12.5px;
                  padding:9px 16px; border-radius:999px; box-shadow:0 6px 16px rgba(79,70,229,.25); transition:transform .2s, box-shadow .2s; }
        .tp-btn:hover { transform:translateY(-1px); box-shadow:0 10px 22px rgba(79,70,229,.32); }
        .tp-btn-ghost { display:inline-flex; align-items:center; justify-content:center; cursor:pointer; text-decoration:none;
                        background:#fff; color:#334155; border:1px solid #e2e8f0; font-weight:700; font-size:12.5px; padding:9px 16px; border-radius:999px; }
        .tp-btn-ghost:hover { background:#f8fafc; border-color:#cbd5e1; }
        .tp-sm { padding:8px 14px; font-size:12px; }
        .tp-btn-amber { display:inline-flex; text-decoration:none; background:linear-gradient(90deg,#f59e0b,#f97316); color:#1e1b4b;
                        font-weight:900; font-size:13px; padding:11px 20px; border-radius:12px; box-shadow:0 8px 20px rgba(245,158,11,.35); }
        .tp-btn-dark { display:inline-flex; text-decoration:none; background:rgba(255,255,255,.12); color:#e2e8f0; border:1px solid rgba(255,255,255,.22);
                       font-weight:700; font-size:12.5px; padding:11px 18px; border-radius:12px; }

        .tp-hero { display:grid; grid-template-columns:1.35fr .95fr; gap:22px; margin:18px 0 20px; padding:30px;
                   border-radius:24px; color:#e2e8f0; background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 45%,#0e7490 100%);
                   box-shadow:0 22px 50px rgba(15,23,42,.28); }
        @media (max-width:860px){ .tp-hero { grid-template-columns:1fr; padding:22px; } }
        .tp-pill { display:inline-block; font-size:10px; font-weight:900; letter-spacing:.16em; padding:6px 12px; border-radius:999px;
                   background:rgba(255,255,255,.12); border:1px solid rgba(255,255,255,.2); }
        .tp-hero h1 { font-size:clamp(1.7rem,3.4vw,2.5rem); font-weight:900; letter-spacing:-.02em; margin:14px 0 10px; color:#fff; }
        .tp-hero p { font-size:13.5px; line-height:1.7; color:#cbd5e1; max-width:48ch; margin:0 0 18px; }
        .tp-hero-btns { display:flex; gap:10px; flex-wrap:wrap; }
        .tp-how { background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.16); border-radius:18px; padding:18px; backdrop-filter:blur(6px); }
        .tp-how h2 { font-size:15px; font-weight:800; color:#fff; margin:0 0 12px; }
        .tp-step { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 13px; margin-bottom:8px;
                   border-radius:11px; background:rgba(255,255,255,.09); }
        .tp-step span { font-size:10.5px; font-weight:800; letter-spacing:.08em; color:#a5b4fc; }
        .tp-step b { font-size:13px; font-weight:800; color:#fff; }
        .tp-how-note { font-size:11px; color:#cbd5e1; margin:10px 0 0; line-height:1.5; }

        .tp-card { background:#fff; border:1px solid #e2e8f0; border-radius:22px; padding:20px; box-shadow:0 10px 30px rgba(15,23,42,.05); }
        .tp-card-head { display:flex; justify-content:space-between; align-items:flex-end; gap:14px; flex-wrap:wrap; margin-bottom:16px; }
        .tp-card-head h2 { font-size:18px; font-weight:900; margin:0; }
        .tp-card-head p { font-size:12.5px; color:#64748b; margin:4px 0 0; }
        .tp-search { display:flex; gap:8px; }
        .tp-search input { border:1px solid #e2e8f0; border-radius:999px; padding:9px 16px; font-size:12.5px; min-width:190px; outline:none; font-family:inherit; }
        .tp-search input:focus { border-color:#818cf8; }

        .tp-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(240px,1fr)); gap:16px; }
        .tp-svc { border:1px solid #e2e8f0; border-radius:18px; overflow:hidden; background:#fff; display:flex; flex-direction:column;
                  transition:transform .25s, box-shadow .25s, border-color .25s; }
        .tp-svc:hover { transform:translateY(-4px); box-shadow:0 20px 40px rgba(15,23,42,.12); border-color:#c7d2fe; }
        .tp-svc-img { position:relative; aspect-ratio:16/11; background:#f1f5f9; overflow:hidden; cursor:pointer; }
        .tp-svc-img img { width:100%; height:100%; object-fit:cover; display:block; }
        .tp-svc-vid { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:0; transition:opacity .35s; z-index:1; }
        .tp-svc-img:hover .tp-svc-vid { opacity:1; }
        .tp-noimg { display:grid; place-items:center; height:100%; font-size:34px; opacity:.4; }
        .tp-live { position:absolute; top:10px; left:10px; font-size:9.5px; font-weight:900; letter-spacing:.06em; color:#fff;
                   background:#0d9488; padding:4px 9px; border-radius:999px; }
        .tp-dur { position:absolute; bottom:10px; right:10px; font-size:10px; font-weight:800; color:#0f172a; background:#fff;
                  padding:4px 10px; border-radius:999px; box-shadow:0 3px 8px rgba(0,0,0,.15); }
        .tp-svc-body { padding:14px; display:flex; flex-direction:column; flex:1; }
        .tp-svc-body h3 { font-size:14.5px; font-weight:900; margin:0 0 5px; line-height:1.25; }
        .tp-desc { font-size:11.5px; color:#64748b; line-height:1.5; margin:0 0 11px;
                   display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
        .tp-facts { display:grid; grid-template-columns:1fr 1fr; gap:7px; margin-bottom:9px; }
        .tp-facts div { border:1px solid #e2e8f0; border-radius:10px; padding:7px 9px; }
        .tp-facts span { display:block; font-size:8.5px; font-weight:800; letter-spacing:.06em; color:#94a3b8; }
        .tp-facts b { font-size:11.5px; font-weight:800; }
        .tp-price { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:9px; padding:9px 12px;
                    border-radius:11px; background:#fffbeb; border:1px solid #fde68a; }
        .tp-price span { font-size:8.5px; font-weight:900; letter-spacing:.08em; color:#92400e; }
        .tp-price b { font-size:17px; font-weight:900; color:#b45309; }
        .tp-slot { font-size:10px !important; font-weight:900; letter-spacing:.02em !important; padding:3px 9px; border-radius:999px; white-space:nowrap; }
        .tp-slot-ok { background:#dcfce7; color:#15803d !important; }
        .tp-slot-low { background:#fef3c7; color:#b45309 !important; }
        .tp-slot-out { background:#fee2e2; color:#dc2626 !important; }
        .tp-btn-dis { background:#e2e8f0 !important; color:#94a3b8 !important; box-shadow:none !important; cursor:not-allowed; pointer-events:none; }
        .tp-stats { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:12px; }
        .tp-stats div { border:1px solid #e2e8f0; border-radius:9px; padding:6px 8px; text-align:center; }
        .tp-stat-alt { background:#f0fdfa; border-color:#99f6e4 !important; }
        .tp-stats b { display:block; font-size:14px; font-weight:900; color:#b45309; }
        .tp-stat-alt b { color:#0f766e; }
        .tp-stats span { font-size:7.5px; font-weight:800; letter-spacing:.05em; color:#94a3b8; }
        .tp-svc-act { display:flex; gap:7px; margin-top:auto; }
        .tp-svc-act > * { flex:1; }

        .tp-empty { padding:44px; text-align:center; color:#64748b; font-size:13px; font-weight:600; }
        .tp-err { padding:14px; border-radius:12px; background:#fef2f2; color:#b91c1c; font-size:13px; font-weight:600; }
        .tp-spin { display:inline-block; width:15px; height:15px; margin-right:8px; vertical-align:-2px;
                   border:2px solid #c7d2fe; border-top-color:#4f46e5; border-radius:50%; animation:tpspin .7s linear infinite; }
        @keyframes tpspin { to { transform:rotate(360deg); } }

        .tp-foot { margin-top:26px; background:#0f172a; color:#cbd5e1; }
        .tp-foot-in { max-width:1180px; margin:0 auto; padding:30px 18px; display:grid; grid-template-columns:1.6fr 1fr 1fr; gap:24px; }
        @media (max-width:760px){ .tp-foot-in { grid-template-columns:1fr; } }
        .tp-brand-f b { color:#fff; }
        .tp-foot p { font-size:12px; line-height:1.7; margin:10px 0 0; }
        .tp-foot h4 { font-size:12.5px; font-weight:800; color:#fff; margin:0 0 10px; }
        .tp-foot a { display:block; font-size:12px; color:#67e8f9; text-decoration:none; margin-bottom:7px; }
        .tp-foot-bar { border-top:1px solid rgba(255,255,255,.08); padding:12px 18px; text-align:center; font-size:11px; color:#94a3b8; }
      `}</style>
    </main>
  );
}
