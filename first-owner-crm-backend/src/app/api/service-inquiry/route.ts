import { NextRequest, NextResponse } from "next/server";
import { readAll, writeAll, genId } from "@/lib/db";
import { pushNotification } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * PUBLIC service inquiry API — powers the client-facing service catalogue + form.
 * No admin/CRM key required: this is the page you share with clients.
 *
 *   GET                      → live services (admin packages) + real order counts
 *   GET ?slug=<service>      → one service with its package options & delivery modes
 *   POST { op:"submit", … }  → client submits the inquiry form
 *
 * A submitted inquiry lands in the CRM's Client Registration tab
 * (stage: "registration") — staff review it, send a proposal, and on approval
 * it flows into Leads / Payments. Nothing is charged on this form.
 */

type Pkg = {
  id: string; name?: string; price?: number; duration?: string; img?: string;
  desc?: string; loc?: string; departDate?: string;
  seats?: number; packageOptions?: any[]; [k: string]: any;
};
type Order = {
  service?: string; package?: string; pax?: any; createdAt?: string; [k: string]: any;
};

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const slugify = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Service names ka matching — CRM aur website me halka fark ho sakta hai
// ("Website Development" vs "Website Development (Elite)"), isliye significant
// words par match karte hain taaki service ki asli history uske card pe dikhe.
const STOP = new Set(["the", "with", "and", "&", "a", "of", "for", "2025", "2026"]);
function serviceWords(name: string): string[] {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));
}
const sameService = (a: string, b: string) => {
  if (!a || !b) return false;
  if (a.trim() === b.trim()) return true;
  const wa = serviceWords(a), wb = serviceWords(b);
  if (!wa.length || !wb.length) return false;
  return wa.slice().sort().join("-") === wb.slice().sort().join("-");
};

// Package options + delivery modes: pehle admin ke SET kiye hue (cms_packages me)
// use hote hain; agar admin ne set nahi kiye to purani orders se seekh lete hain.
function optionsForService(serviceName: string, orders: Order[], pkg?: any) {
  const opts = new Map<string, { name: string; price: number }>();
  const modes = new Set<string>();
  for (const b of orders) {
    if (!sameService(String(b.service || ""), serviceName)) continue;
    const p = String(b.package || "").trim();
    if (p) {
      const prev = opts.get(p);
      const price = num(b.amount) || num(b.price);
      if (!prev) opts.set(p, { name: p, price });
      else opts.set(p, { name: p, price: Math.max(prev.price, price) });
    }
    const mode = String(b.deliveryMode || "").trim();
    if (mode) modes.add(mode);
  }
  // Admin ke stored delivery modes / options ko priority
  const setModes = Array.isArray(pkg?.deliveryModes) ? pkg.deliveryModes.map((x: any) => String(x).trim()).filter(Boolean) : [];
  const setOpts = Array.isArray(pkg?.packageOptions)
    ? pkg.packageOptions.map((o: any) => ({ name: String(o?.name || "").trim(), price: num(o?.price ?? o?.adult) })).filter((o: any) => o.name)
    : [];
  return {
    options: setOpts.length ? setOpts : [...opts.values()],
    deliveryModes: setModes.length ? setModes : [...modes],
  };
}

// Live capacity: monthly slots (admin ne set kiye) − running projects.
function slotsForService(serviceName: string, orders: Order[], pkg: any) {
  const total = num(pkg?.seats);
  const taken = orders
    .filter((b) => sameService(String(b.service || ""), serviceName) && !/reject|delete/i.test(String(b.status || "")))
    .length;
  return { slotsTotal: total, slotsTaken: taken, slotsLeft: total > 0 ? Math.max(0, total - taken) : null };
}

// Real activity counts for a service card (from actual inquiries).
function statsForService(serviceName: string, orders: Order[]) {
  const mine = orders.filter((b) => sameService(String(b.service || ""), serviceName));
  const today = new Date().toISOString().slice(0, 10);
  return {
    orders: mine.filter((b) => /approved/i.test(String(b.status || ""))).length,
    inquiries: mine.length,
    todayEnquiry: mine.filter((b) => String(b.createdAt || "").slice(0, 10) === today).length,
  };
}

export async function GET(req: NextRequest) {
  const packages = readAll<Pkg>("cms_packages");
  const orders = readAll<Order>("crm_customer_registrations");
  const slug = req.nextUrl.searchParams.get("slug");

  const build = (p: Pkg) => {
    const name = String(p.name || "").trim();
    const { options, deliveryModes } = optionsForService(name, orders, p);
    const slots = slotsForService(name, orders, p);
    return {
      slug: slugify(name),
      name,
      price: num(p.price),
      duration: p.duration || "",
      img: p.img || "",
      video: (p as any).video || "",
      desc: p.desc || "",
      loc: p.loc || "",
      nextDate: p.departDate || "",
      // Available start dates (admin set)
      departures: Array.isArray((p as any).departures) ? (p as any).departures : [],
      // Live slots — nayi inquiry aate hi slotsLeft apne aap kam
      slots: slots.slotsTotal,
      slotsTotal: slots.slotsTotal,
      slotsTaken: slots.slotsTaken,
      slotsLeft: slots.slotsLeft,
      soldOut: slots.slotsLeft === 0,
      // Package options admin ki set list ya real orders se; fall back to the
      // package's own price so a brand-new service is still selectable.
      options: options.length ? options : [{ name, price: num(p.price) }],
      deliveryModes,
      stats: statsForService(name, orders),
    };
  };

  if (slug) {
    const p = packages.find((x) => slugify(String(x.name || "")) === slug);
    return p
      ? NextResponse.json({ ok: true, service: build(p) })
      : NextResponse.json({ ok: false, error: "Service not found" }, { status: 404 });
  }

  // Sirf active services public form me (admin ne hide kiye wo chhod do).
  const today = new Date().toISOString().slice(0, 10);
  const all = packages.filter((p) => String(p.name || "").trim() && (p as any).active !== false).map(build);
  const upcoming = all.filter((t) => t.nextDate && t.nextDate >= today).sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const rest = all.filter((t) => !(t.nextDate && t.nextDate >= today));
  return NextResponse.json({ ok: true, services: [...upcoming, ...rest] });
}

// ── client submits the inquiry form ──────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (String(b?.op || "") !== "submit") {
      return NextResponse.json({ ok: false, error: "bad request" }, { status: 400 });
    }

    const f = b?.form || {};
    const name = String(f.name || "").trim();
    const mobile = String(f.mobile || "").trim();
    const serviceName = String(f.service || "").trim();

    if (!serviceName || !name || !mobile) {
      return NextResponse.json({ ok: false, error: "Service, naam aur mobile number zaroori hai." }, { status: 400 });
    }
    if (!String(f.requirement || "").trim()) {
      return NextResponse.json({ ok: false, error: "Requirement details likhna zaroori hai." }, { status: 400 });
    }
    if (!f.termsAccepted) {
      return NextResponse.json({ ok: false, error: "Terms and Conditions accept karna zaroori hai." }, { status: 400 });
    }

    const existing = readAll<Order>("crm_customer_registrations");

    // Slot check — service full ho to nayi inquiry rok do (real-time capacity).
    const pkgList = readAll<any>("cms_packages");
    const pkg = pkgList.find((p) => sameService(String(p?.name || ""), serviceName));
    if (pkg && num(pkg.seats) > 0) {
      const { slotsLeft } = slotsForService(serviceName, existing, pkg);
      if (slotsLeft !== null && slotsLeft <= 0) {
        return NextResponse.json({ ok: false, error: "Is service ke saare slots is mahine full ho gaye hain. Kripya doosri date chuniye ya team se baat kariye." }, { status: 409 });
      }
    }

    // Indicative price server se — browser ka bheja hua number kabhi trust nahi karte.
    const pkgName = String(f.package || "").trim();
    const opt = Array.isArray(pkg?.packageOptions)
      ? pkg.packageOptions.find((o: any) => String(o?.name || "").trim() === pkgName)
      : null;
    const indicative = num(opt?.price ?? opt?.adult) || num(pkg?.price);

    const inquiryNo = `FO-INQ-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();

    // Shape CRM ke Client Registration tab jaisa hi — wahi fields wo table
    // padhta hai (formNo, name, mobile, service, startDate, persons, amount…).
    const row = {
      id: genId("reg_"),
      formNo: existing.length + 1001,
      source: String(f.source || "") || "service-form",
      createdAt: now,
      updatedAt: now,
      stage: "registration",
      status: "Registration",
      regNo: inquiryNo,
      date: now.slice(0, 10),
      submittedAt: now.slice(0, 19).replace("T", " "),
      startDate: String(f.startDate || ""),
      name,
      customer: name,
      mobile,
      email: String(f.email || "").trim(),
      city: String(f.city || "").trim(),
      company: String(f.company || "").trim(),
      companyType: String(f.companyType || "").trim(),
      website: String(f.website || "").trim(),
      service: serviceName,
      package: pkgName,
      deliveryMode: String(f.deliveryMode || ""),
      persons: 1,
      // brief
      budgetRange: String(f.budget || ""),
      timeline: String(f.timeline || ""),
      requirement: String(f.requirement || "").trim(),
      // money — inquiry pe koi paisa nahi liya jaata, sirf indicative price
      amount: indicative,
      paid: 0,
      pending: indicative,
      termsAccepted: true,
      declarationDate: now.slice(0, 10),
    };

    writeAll("crm_customer_registrations", [row, ...existing]);

    // Website se inquiry aayi → team ko turant bell 🔔 me dikhe
    try {
      pushNotification({
        title: `Website inquiry: ${row.name}`,
        desc: [row.service, row.company, row.budgetRange].filter(Boolean).join(" · ") || "Clients & Accounts me dekho",
        type: "lead", page: "customer", forRole: "admin",
      });
    } catch {}

    return NextResponse.json({ ok: true, inquiryNo, service: serviceName, indicative });
  } catch {
    return NextResponse.json({ ok: false, error: "Submit nahi ho paya. Dobara try karo." }, { status: 400 });
  }
}
