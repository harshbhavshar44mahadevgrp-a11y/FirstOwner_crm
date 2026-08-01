"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";

/*
 * FeedbackClient — public post-delivery project feedback form.
 * Link customer ko WhatsApp pe bhejte hain: /feedback?project=Website+Development&name=Rahul
 * Rating 4★+ pe Google review ka nudge dikhta hai; kam rating admin ko jaati hai.
 *
 * Apna Google review link yahan daal do (jab mile):
 */
const GOOGLE_REVIEW_URL = "https://g.page/r/your-google-review-link/review";
const COMPANY = "First Owner";

const STARS = [1, 2, 3, 4, 5];

export default function FeedbackClient() {
  const sp = useSearchParams();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [project, setProject] = useState("");
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [recommend, setRecommend] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ rating: number; askGoogleReview: boolean } | null>(null);

  // Link ke params se prefill (customer ko kuch na bharna pade)
  useEffect(() => {
    setName(sp.get("name") || "");
    setProject(sp.get("project") || "");
    setMobile(sp.get("mobile") || "");
  }, [sp]);

  const submit = async () => {
    setErr("");
    if (!rating) { setErr("Kripya star rating dijiye."); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "submit", name, mobile, project, rating, comment,
          wouldRecommend: recommend, regNo: sp.get("regNo") || "",
        }),
      });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Submit nahi ho paya");
      setDone({ rating: d.rating, askGoogleReview: d.askGoogleReview });
    } catch (e: any) {
      setErr(e?.message || "Kuch galat ho gaya. Dobara try karein.");
    }
    setBusy(false);
  };

  const active = hover || rating;

  if (done) {
    return (
      <main className="fb">
        <div className="fb-wrap">
          <div className="fb-card fb-success">
            <div className="fb-emoji">{done.rating >= 4 ? "🎉" : "🙏"}</div>
            <h1>Dhanyavaad!</h1>
            <p className="fb-sub">Aapka feedback humein mil gaya. Aapke words humare liye keemti hain.</p>
            {done.askGoogleReview && (
              <>
                <p className="fb-google-note">Aapko delivery pasand aayi — kya aap 30 second me Google par bhi review denge? Isse humein bahut madad milti hai. 🌟</p>
                <a className="fb-btn" href={GOOGLE_REVIEW_URL} target="_blank" rel="noreferrer">⭐ Google par review dein</a>
              </>
            )}
          </div>
        </div>
        <style>{CSS}</style>
      </main>
    );
  }

  return (
    <main className="fb">
      <header className="fb-bar">
        <div className="fb-bar-in">
          <span className="fb-logo">FO</span>
          <b>{COMPANY}</b>
        </div>
      </header>

      <div className="fb-wrap">
        <div className="fb-card">
          <h1 className="fb-title">Aapka project kaisa raha?</h1>
          <p className="fb-sub">{project ? <><b>{project}</b> ka experience batayein</> : "Apna experience batayein"} — sirf 1 minute.</p>

          {/* Stars */}
          <div className="fb-stars" onMouseLeave={() => setHover(0)}>
            {STARS.map((s) => (
              <button key={s} type="button"
                className={`fb-star ${active >= s ? "on" : ""}`}
                onMouseEnter={() => setHover(s)} onClick={() => setRating(s)}
                aria-label={`${s} star`}>★</button>
            ))}
          </div>
          <p className="fb-rating-label">
            {active === 0 ? "Tap to rate" :
             active <= 2 ? "😔 Sorry — kahan kami rahi?" :
             active === 3 ? "🙂 Theek tha" :
             active === 4 ? "😊 Achha tha!" : "🤩 Zabardast!"}
          </p>

          {/* Fields */}
          <div className="fb-field">
            <label>Aapka naam</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Naam" />
          </div>
          <div className="fb-field">
            <label>Comment (optional)</label>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4}
              placeholder="Kya achha laga? Kya aur behtar ho sakta hai?" />
          </div>

          <label className="fb-check">
            <input type="checkbox" checked={recommend} onChange={(e) => setRecommend(e.target.checked)} />
            <span>Main {COMPANY} ko doston ko recommend karunga</span>
          </label>

          {err && <p className="fb-err">{err}</p>}

          <button className="fb-btn" onClick={submit} disabled={busy}>
            {busy ? "Bhej rahe hain…" : "Feedback bhejein"}
          </button>
        </div>
      </div>
      <style>{CSS}</style>
    </main>
  );
}

const CSS = `
.fb { min-height: 100vh; background: linear-gradient(160deg,#eef2ff,#f8fafc 40%,#ecfeff); font-family: system-ui,-apple-system,Segoe UI,Roboto,sans-serif; color:#0f172a; }
.fb-bar { padding: 18px 20px; }
.fb-bar-in { display:flex; align-items:center; gap:10px; max-width: 560px; margin: 0 auto; font-size: 17px; font-weight: 800; }
.fb-logo { display:grid; place-items:center; width:38px; height:38px; border-radius:12px; background: linear-gradient(135deg,#4f46e5,#06b6d4); color:#fff; font-weight:900; font-size:13px; }
.fb-wrap { max-width: 560px; margin: 0 auto; padding: 8px 16px 40px; }
.fb-card { background:#fff; border-radius: 24px; padding: 28px 24px; box-shadow: 0 20px 50px rgba(31,45,90,.12); }
.fb-title { font-size: 23px; font-weight: 900; letter-spacing:-.02em; margin: 0 0 4px; }
.fb-sub { font-size: 14px; color:#64748b; font-weight: 500; margin: 0 0 20px; }
.fb-stars { display:flex; justify-content:center; gap: 8px; margin: 14px 0 6px; }
.fb-star { font-size: 44px; line-height:1; background:none; border:none; cursor:pointer; color:#cbd5e1; transition: transform .12s, color .12s; padding:0; }
.fb-star:hover { transform: scale(1.15); }
.fb-star.on { color:#f59e0b; }
.fb-rating-label { text-align:center; font-size: 14px; font-weight: 700; color:#475569; min-height: 20px; margin: 0 0 18px; }
.fb-field { margin-bottom: 14px; }
.fb-field label { display:block; font-size: 12px; font-weight: 700; color:#475569; margin-bottom: 5px; }
.fb-field input, .fb-field textarea { width:100%; box-sizing:border-box; border:1px solid #e2e8f0; border-radius: 12px; padding: 11px 13px; font-size: 14px; font-family: inherit; color:#0f172a; background:#f8fafc; }
.fb-field input:focus, .fb-field textarea:focus { outline:none; border-color:#4f46e5; background:#fff; }
.fb-check { display:flex; align-items:center; gap:9px; font-size: 13px; font-weight: 600; color:#475569; margin: 4px 0 18px; cursor:pointer; }
.fb-check input { width:17px; height:17px; accent-color:#4f46e5; }
.fb-btn { display:inline-block; width:100%; box-sizing:border-box; text-align:center; text-decoration:none; background: linear-gradient(135deg,#4f46e5,#06b6d4); color:#fff; border:none; border-radius: 14px; padding: 14px; font-size: 15px; font-weight: 800; cursor:pointer; box-shadow: 0 12px 28px rgba(79,70,229,.35); }
.fb-btn:disabled { opacity:.6; cursor:default; }
.fb-err { color:#e11d48; font-size: 13px; font-weight: 600; margin: 0 0 12px; text-align:center; }
.fb-success { text-align:center; }
.fb-emoji { font-size: 56px; margin-bottom: 8px; }
.fb-success h1 { font-size: 26px; font-weight: 900; margin: 0 0 8px; }
.fb-google-note { background:#fffbeb; border:1px solid #fde68a; border-radius: 14px; padding: 14px; font-size: 13.5px; font-weight: 600; color:#92400e; margin: 18px 0 14px; }
`;
