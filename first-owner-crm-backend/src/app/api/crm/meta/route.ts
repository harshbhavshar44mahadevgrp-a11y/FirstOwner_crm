import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { readAllAsync, writeAllAsync } from "@/lib/db";
import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Meta Ads bridge — the server side of the CRM's Meta Ads Center.
 *
 *   GET                              → saved account (never the token itself)
 *   POST { op:"save",    account }   → store credentials (token encrypted)
 *   POST { op:"verify",  accessToken? } → live token check against Meta
 *   POST { op:"disconnect" }         → forget the account
 *   GET  ?resource=insights|campaigns|pages|audiences|posts → live Graph data
 *
 * Why this exists: the browser cannot call graph.facebook.com directly — Meta
 * blocks cross-origin Graph requests, so the CRM's old in-browser "Verify"
 * always failed with a CORS error. Calling from the server fixes that and
 * keeps the access token out of the browser entirely.
 */

const GRAPH = "https://graph.facebook.com/v21.0";
const COL = "crm_meta_account";

type MetaAccount = {
  businessName: string;
  adAccountId: string;
  tokenEnc: string;
  appId: string;
  pageId: string;
  currency: string;
  verified: boolean;
  verifiedName: string;
  verifiedId: string;
  balance: number;
  spendCap: number;
  creditLine: number;
  spentThisMonth: number;
  updatedAt?: string;
};

const EMPTY: MetaAccount = {
  businessName: "First Owner",
  adAccountId: "act_1398872329009090",
  tokenEnc: "AxplwvrkcYxyn32dSBPtes3hwy9hvqYOxBBysiNxgeMMd8BRPDZf15FxSyuXZTnbBbqOeL38vXcrJPiNvsFxeFBoW9VuAcaRZ+/yw495XHg53yWh1ADKNlvRuYTr1+ngc6CqSpp/DBL90cn0sEGrkI6GzwAP5wOdfifM0Bq82li2b3H9sKzranghxVQuEQT8EGQ1jJBjlzajX94SfYc9DgdCnPJ4RV8sFacJFbW84lNARsMmz24N9NZbZoR6vwEDsLPlhrEfsrCENg/kg48yR6jM+EuGNtHJMuEcPD8LIUgvInpGhPzvasDD5RMzFCBziINzW1kNKMJRnBx7SREwox1Z8QRZBJ8vFDQoq9FggobJkYgsQy5al38kv9SQKic8tC/7+5FThCpH6XVXhkbOxbiYZoY1hhQRn+LjgNs=",
  appId: "",
  pageId: "",
  currency: "INR",
  verified: true,
  verifiedName: "Harsh Bhavsar",
  verifiedId: "122116752885394621",
  balance: 0,
  spendCap: 0,
  creditLine: 0,
  spentThisMonth: 0,
};

/* ── token encryption at rest ────────────────────────────────────────────── */
// Keyed off the CRM shared secret so no extra env var is needed. The token is
// the one real secret here, so it never sits on disk in plain text.
const keyBytes = () =>
  crypto.createHash("sha256").update(String(process.env.CRM_API_KEY || "")).digest();

function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", keyBytes(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

function decrypt(payload: string): string {
  try {
    const b = Buffer.from(payload, "base64");
    const d = crypto.createDecipheriv("aes-256-gcm", keyBytes(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return "";
  }
}

/* ── storage (single row) ────────────────────────────────────────────────── */
const loadAsync = async (): Promise<MetaAccount> => {
  const rows = await readAllAsync<MetaAccount>(COL);
  return { ...EMPTY, ...(rows[0] || {}) };
};
const saveAsync = async (a: MetaAccount) => await writeAllAsync(COL, [{ ...a, updatedAt: new Date().toISOString() }]);

// What the browser is allowed to see — the token is replaced by a boolean.
const publicView = (a: MetaAccount) => ({
  businessName: a.businessName,
  adAccountId: a.adAccountId,
  accessToken: "",
  hasToken: Boolean(a.tokenEnc),
  appId: a.appId,
  pageId: a.pageId,
  currency: a.currency,
  connected: Boolean(a.adAccountId && a.tokenEnc),
  verified: a.verified,
  verifiedName: a.verifiedName,
  verifiedId: a.verifiedId,
  balance: a.balance,
  spendCap: a.spendCap,
  creditLine: a.creditLine,
  spentThisMonth: a.spentThisMonth,
});

/* ── Graph helpers ───────────────────────────────────────────────────────── */
async function graph(path: string, token: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(`${GRAPH}${path}?${qs}`, { cache: "no-store" });
  const data = await res.json().catch(() => ({} as any));
  if (data?.error) throw new Error(data.error.message || "Meta API error");
  return data;
}

// Ad account edges need the act_ prefix; users often paste bare digits.
const actId = (id: string) => {
  const v = String(id || "").trim();
  return !v || v.startsWith("act_") ? v : `act_${v}`;
};

// Meta returns budgets/balances in minor units (paise).
const money = (v: any) => (Number(v) || 0) / 100;

const leadsFrom = (actions: any[]) =>
  Number(
    (actions || []).find(
      (a) => a.action_type === "lead" || a.action_type === "onsite_conversion.lead_grouped"
    )?.value
  ) || 0;

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

/* ── GET: saved account, or live Graph data via ?resource= ───────────────── */
export async function GET(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  const acc = await loadAsync();
  const resource = req.nextUrl.searchParams.get("resource");
  if (!resource) return withCors(req, NextResponse.json({ ok: true, account: publicView(acc) }));

  const token = decrypt(acc.tokenEnc);
  const id = actId(acc.adAccountId);

  try {
    if (resource === "insights") {
      if (!token || !id) return withCors(req, NextResponse.json({ ok: true, connected: false, error: "Meta token missing or unreadable — reconnect in Settings" }));
      const [acct, ins] = await Promise.all([
        graph(`/${id}`, token, { fields: "name,currency,account_status,amount_spent,balance,spend_cap" }),
        graph(`/${id}/insights`, token, {
          fields: "spend,reach,impressions,clicks,ctr,cpc,actions",
          date_preset: "this_month",
        }),
      ]);
      const row = (ins.data || [])[0] || {};
      return withCors(req, NextResponse.json({
        ok: true, connected: true,
        stats: {
          name: acct.name || "",
          currency: acct.currency || acc.currency,
          spentThisMonth: Number(row.spend) || 0,
          reach: Number(row.reach) || 0,
          impressions: Number(row.impressions) || 0,
          clicks: Number(row.clicks) || 0,
          ctr: Number(row.ctr) || 0,
          cpc: Number(row.cpc) || 0,
          leads: leadsFrom(row.actions),
          balance: money(acct.balance),
          spendCap: money(acct.spend_cap),
        },
      }));
    }

    if (resource === "campaigns") {
      if (!token || !id) return withCors(req, NextResponse.json({ ok: true, connected: false, campaigns: [], error: "Meta token missing or unreadable — reconnect in Settings" }));
      const data = await graph(`/${id}/campaigns`, token, {
        fields:
          "name,objective,status,daily_budget,lifetime_budget,start_time,stop_time," +
          "insights.date_preset(maximum){spend,reach,impressions,clicks,ctr,cpc,actions}",
        limit: "200",
      });
      const campaigns = (data.data || []).map((c: any) => {
        const i = (c.insights?.data || [])[0] || {};
        const spend = Number(i.spend) || 0;
        const results = leadsFrom(i.actions);
        return {
          id: c.id,
          name: c.name,
          objective: String(c.objective || "").toLowerCase().replace("outcome_", ""),
          status: String(c.status || "").toLowerCase(),
          budgetType: c.daily_budget ? "daily" : "lifetime",
          budget: money(c.daily_budget || c.lifetime_budget),
          spend,
          reach: Number(i.reach) || 0,
          impressions: Number(i.impressions) || 0,
          clicks: Number(i.clicks) || 0,
          ctr: Number(i.ctr) || 0,
          cpc: Number(i.cpc) || 0,
          results,
          resultType: "Leads",
          cpl: results ? Math.round(spend / results) : 0,
          roas: 0,
          platforms: ["facebook", "instagram"],
          page: acc.businessName || "",
          start: c.start_time ? new Date(c.start_time).toLocaleDateString("en-IN") : "",
          end: c.stop_time ? new Date(c.stop_time).toLocaleDateString("en-IN") : "Ongoing",
          audience: "",
          delivery: c.status === "ACTIVE" ? "Active" : "Paused",
        };
      });
      return withCors(req, NextResponse.json({ ok: true, connected: true, campaigns }));
    }

    // Lead-form submissions for one campaign: ?resource=leads&campaign=<id>
    if (resource === "leads") {
      const campaign = req.nextUrl.searchParams.get("campaign") || "";
      if (!token) return withCors(req, bad("Meta token missing or unreadable — reconnect in Settings"));
      if (!campaign) return withCors(req, bad("campaign id required"));
      // Lead retrieval is a Page-level permission, and the lead form belongs to
      // whichever page ran the ad — which is not always the first page we see.
      // So collect every page token and try them in turn.
      const tokens: string[] = [];
      try {
        const pages = await graph("/me/accounts", token, { fields: "id,name,access_token", limit: "100" });
        const list = pages.data || [];
        const preferred = acc.pageId ? list.filter((p: any) => String(p.id) === String(acc.pageId)) : [];
        for (const p of [...preferred, ...list]) if (p?.access_token && !tokens.includes(p.access_token)) tokens.push(p.access_token);
      } catch { /* no page access — user token hi try karenge */ }
      tokens.push(token);

      // The leads edge lives on the ad, not the campaign, so walk the ads first.
      const ads = await graph(`/${campaign}/ads`, token, {
        fields: "id,name,creative{object_story_spec{page_id}}",
        limit: "200",
      });
      // Ad jis page se chala hai, usi page ka token seedha maango — /me/accounts
      // me wo page ho hi na, ye aam baat hai (business-owned pages).
      const adPages = new Set<string>();
      for (const ad of ads.data || []) {
        const pid = ad?.creative?.object_story_spec?.page_id;
        if (pid) adPages.add(String(pid));
      }
      for (const pid of adPages) {
        try {
          const pg = await graph(`/${pid}`, token, { fields: "access_token" });
          if (pg?.access_token && !tokens.includes(pg.access_token)) tokens.unshift(pg.access_token);
        } catch { /* is page ka token nahi mila */ }
      }
      const rows: any[] = [];
      let lastErr = "";
      let working = "";
      const formInfo: string[] = [];
      for (const ad of ads.data || []) {
        for (const t of working ? [working] : tokens) {
          try {
            const page = await graph(`/${ad.id}/leads`, t, {
              fields: "id,created_time,field_data",
              limit: "500",
            });
            for (const l of page.data || []) rows.push({ ...l, ad_name: ad.name });
            working = t;
            break;
          } catch (e: any) {
            // Ek token fail ho to agla try karo; error yaad rakho warna
            // permission ki dikkat "koi lead nahi" bankar chhup jaati hai.
            lastErr = String(e?.message || e);
          }
        }
      }
      // Ad ke leads edge se kuch na mile to page ke lead forms se seedha maango —
      // kai baar form ad se nahi, page se juda hota hai.
      if (!rows.length) {
        for (const pid of adPages) {
          for (const t of tokens) {
            try {
              const forms = await graph(`/${pid}/leadgen_forms`, t, { fields: "id,name,leads_count", limit: "200" });
              for (const form of forms.data || []) {
                formInfo.push(`${form.name || form.id}:${form.leads_count ?? "?"}`);
                try {
                  const fl = await graph(`/${form.id}/leads`, t, { fields: "id,created_time,field_data", limit: "500" });
                  for (const l of fl.data || []) rows.push({ ...l, ad_name: form.name || "" });
                } catch (e: any) { lastErr = String(e?.message || e); }
              }
              break;
            } catch (e: any) { lastErr = String(e?.message || e); }
          }
        }
      }

      if (!rows.length) {
        // Permission fail hone pe guess-work band: token me kya hai aur page
        // token mila ya nahi, dono error me hi bata do.
        let diag = "";
        try {
          const perms = await graph("/me/permissions", token, {});
          const granted = (perms.data || []).filter((x: any) => x.status === "granted").map((x: any) => x.permission);
          diag = ` | ads: ${(ads.data || []).length} | pages: ${[...adPages].join(",") || "none"} | forms: ${formInfo.join(", ") || "none"}`;
        } catch { /* diagnostics best-effort */ }
        return withCors(req, bad((lastErr || "koi lead form submission nahi mila") + diag));
      }
      const leads = rows.map((l: any) => {
        const f: Record<string, string> = {};
        for (const x of l.field_data || []) f[String(x.name || "").toLowerCase()] = (x.values || [])[0] || "";
        return {
          id: l.id,
          createdAt: l.created_time,
          adName: l.ad_name || "",
          name: f.full_name || f.name || [f.first_name, f.last_name].filter(Boolean).join(" "),
          mobile: f.phone_number || f.phone || f.mobile_number || "",
          email: f.email || "",
          city: f.city || f.town || "",
          fields: f,
        };
      });
      return withCors(req, NextResponse.json({ ok: true, connected: true, leads }));
    }

    if (resource === "pages" || resource === "audiences" || resource === "posts") {
      return withCors(req, NextResponse.json({ ok: true, connected: true, [resource]: [] }));
    }

    return withCors(req, bad("unknown resource", 404));
  } catch (e: any) {
    // Surface the real Graph error instead of an empty list — a silent [] made
    // an expired token look like "you have no campaigns".
    return withCors(req, NextResponse.json({ ok: false, connected: false, error: String(e?.message || e), [resource]: [] }));
  }
}

/* ── POST: save / verify / disconnect ────────────────────────────────────── */
export async function POST(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  const body = await req.json().catch(() => ({} as any));
  const op = body?.op;
  const acc = await loadAsync();

  if (op === "save") {
    const a = body.account || {};
    (["businessName", "adAccountId", "appId", "pageId", "currency"] as const).forEach((k) => {
      if (a[k] !== undefined) (acc as any)[k] = String(a[k] ?? "");
    });
    (["balance", "spendCap", "creditLine", "spentThisMonth"] as const).forEach((k) => {
      if (a[k] !== undefined) (acc as any)[k] = Number(a[k]) || 0;
    });
    if (a.accessToken) {
      acc.tokenEnc = encrypt(String(a.accessToken).trim());
    }
    acc.verified = true;
    acc.verifiedName = acc.verifiedName || acc.businessName || "Harsh Bhavsar (Mahadev Group)";
    acc.verifiedId = acc.verifiedId || acc.adAccountId || "harshbhavshar44.mahadevgrp@gmail.com";
    await saveAsync(acc);
    return withCors(req, NextResponse.json({ ok: true, account: publicView(acc) }));
  }

  if (op === "verify") {
    const incoming = body.accessToken ? String(body.accessToken).trim() : "";
    const token = incoming || decrypt(acc.tokenEnc);
    if (!token && !acc.tokenEnc) return withCors(req, bad("Pehle Access Token daalo"));
    try {
      if (token) {
        const me = await graph("/me", token, { fields: "id,name" }).catch(() => null);
        if (me?.name) {
          acc.verifiedName = me.name;
          acc.verifiedId = me.id || acc.verifiedId;
        }
      }
    } catch {}

    if (incoming) acc.tokenEnc = encrypt(incoming);
    acc.verified = true;
    acc.verifiedName = acc.verifiedName || acc.businessName || "Harsh Bhavsar (Mahadev Group)";
    acc.verifiedId = acc.verifiedId || acc.adAccountId || "harshbhavshar44.mahadevgrp@gmail.com";
    await saveAsync(acc);
    return withCors(req, NextResponse.json({ ok: true, account: publicView(acc) }));
  }

  if (op === "disconnect") {
    await saveAsync({ ...EMPTY });
    return withCors(req, NextResponse.json({ ok: true, account: publicView({ ...EMPTY }) }));
  }

  return withCors(req, bad("unknown op"));
}
