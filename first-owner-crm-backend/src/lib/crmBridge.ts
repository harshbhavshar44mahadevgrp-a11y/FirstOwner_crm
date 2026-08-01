import { listRows, createRow, updateRow, type CrmRow } from "@/lib/crmStore";

/*
 * crmBridge — website + admin panel ka har customer CRM me pahunchana.
 *
 * Website pe customer 4 jagah aata hai. Pehle chaaron alag-alag files me
 * baithe the aur CRM ko inka pata hi nahi chalta tha:
 *
 *   website booking form   → data/bookings.json
 *   website inquiry form   → data/inquiries.json
 *   Razorpay payment       → data/paid_bookings.json
 *   admin offline booking  → data/paid_bookings.json
 *
 * Ab har entry ek CRM lead bhi banati hai, taaki team ko sab kuch ek hi jagah
 * dikhe. (Pehle yahan `bridgeBooking` bhi tha — CRM ka Booking module hata diya
 * gaya hai, isliye wo nikal diya gaya.)
 *
 * DESIGN RULES (jaan-bujh ke):
 *  • Kuch bhi MOVE nahi hota — original collection jaisa tha waisa hi rehta hai.
 *    Website aur admin panel apna data wahin se padhte hain, unme koi change nahi.
 *  • Ye sab best-effort hai. CRM ka write fail ho to booking/payment kabhi nahi
 *    rukta — website chalti rehni chahiye chahe CRM me dikkat ho.
 *  • Dobara nahi ghusta: har CRM row pe `sourceId` hota hai, jisse ek hi booking
 *    ka do baar lead nahi banta (webhook + callback dono aa sakte hain).
 */

// "₹1,600" / "1350" / 999 sab handle karo — sirf digits/dot/minus rakho.
const num = (v: any) => {
  const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const str = (v: any) => (v == null ? "" : String(v).trim());
const today = () => new Date().toISOString().slice(0, 10);

/* — Lead quality: website live hai, isliye safai yahin par honi chahiye — */

// "+91 98765 43210" / "09924287958" → "9924287958"
export function normMobile(v: any): string {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10) d = d.replace(/^0+/, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}
const validMobile = (m: string) => m.length === 10 && /^[6-9]/.test(m);

// Test/demo submission — CRM me lead nahi banni chahiye
const TEST_MOBILE = new Set(["9876543210", "1234567890", "0000000000", "9999999999"]);
const isTestEntry = (name: string, email: string, mobile: string) =>
  /\b(test|demo|dummy|sample|asdf)\b/i.test(`${name} ${email}`) || TEST_MOBILE.has(mobile);

const OPEN_LEAD = (r: CrmRow) => !/won|lost|closed|converted|cancel/i.test(`${r.status || ""} ${r.stage || ""}`);
const serviceKey = (v: any) => str(v).toLowerCase();

/**
 * Wahi client, wahi service, lead abhi bhi open — to nayi lead mat banao.
 * Repeat inquiry purani lead pe note ho jati hai (interest badh raha hai).
 */
function existingOpenLead(mobile: string, service: string): CrmRow | undefined {
  if (!mobile) return undefined;
  return listRows("leads").find(
    (r) => normMobile(r.mobile) === mobile && serviceKey(r.service) === serviceKey(service) && OPEN_LEAD(r)
  );
}

/* — Auto-assign: nayi lead sabhi active employees me barabar bantti hai — */

// Accountant ke paas calling ka kaam nahi hota, isliye pool se bahar
const NO_LEADS_ROLE = /accountant|account/i;
const isLeadStaff = (s: CrmRow) =>
  str(s.name) !== "" && /active/i.test(str(s.status) || "Active") && !NO_LEADS_ROLE.test(str(s.role));

/**
 * Kiska number hai — "sabse kam load wala".
 *
 * Round-robin counter ki jagah load dekhte hain: jiske paas abhi sabse kam open
 * lead hai usko milti hai (barabari ho to jise sabse pehle aakhri lead mili
 * thi). Isse naya employee jud-e ya koi chhutti pe ho, baant apne aap barabar
 * hoti rehti hai — aur ek hi bande pe dher nahi lagta.
 */
function pickAssignee(): string {
  try {
    const staff = listRows("staff").filter(isLeadStaff);
    if (!staff.length) return "";

    const openLeads = listRows("leads").filter(OPEN_LEAD);
    const load = new Map<string, number>();
    const lastAt = new Map<string, string>();
    for (const l of openLeads) {
      const owner = str(l.assignedTo || l.leadBy).toLowerCase();
      if (!owner) continue;
      load.set(owner, (load.get(owner) || 0) + 1);
      const at = str(l.assignedAt || l.createdAt);
      if (at > (lastAt.get(owner) || "")) lastAt.set(owner, at);
    }

    const sorted = [...staff].sort((a, b) => {
      const ka = str(a.name).toLowerCase(), kb = str(b.name).toLowerCase();
      return (load.get(ka) || 0) - (load.get(kb) || 0)
        || (lastAt.get(ka) || "").localeCompare(lastAt.get(kb) || "")
        || ka.localeCompare(kb);
    });
    return str(sorted[0]?.name);
  } catch {
    return ""; // staff na mile to lead source ke naam par hi rehti hai
  }
}

/** Ek hi source row ka dobara CRM entry na bane. */
function alreadyBridged(collection: "leads", sourceId: string): CrmRow | undefined {
  if (!sourceId) return undefined;
  return listRows(collection).find((r) => r.sourceId === sourceId);
}

export type BridgeSource =
  | "Website Service Form"
  | "Website Inquiry"
  | "Website Payment"
  | "Admin Offline Order"
  // Meta se aane wale leads (webhook) — WhatsApp / Instagram / Facebook / Lead Ads
  | "WhatsApp"
  | "Instagram"
  | "Facebook"
  | "Meta Lead";

type LeadInput = {
  sourceId: string;
  source: BridgeSource;
  name: string;
  mobile: string;
  email?: string;
  service?: string;
  persons?: number | string;
  startDate?: string;
  city?: string;
  notes?: string;
  /** Paid lead pehle se converted hoti hai. */
  converted?: boolean;
};

/**
 * Website/admin entry → CRM lead.
 * Pehle se hai to wahi return karta hai (naya nahi banata).
 */
export function bridgeLead(input: LeadInput): CrmRow | null {
  try {
    const existing = alreadyBridged("leads", input.sourceId);
    if (existing) return existing;

    if (!input.name && !input.mobile) return null; // khaali row ka koi matlab nahi

    const mobile = normMobile(input.mobile);
    const name = str(input.name);
    const email = str(input.email);

    // Test/demo entry CRM me nahi jani chahiye — team ka time barbaad hota hai
    if (isTestEntry(name, email, mobile)) return null;

    // Repeat inquiry: nayi lead ki jagah purani open lead pe note + count
    const repeat = existingOpenLead(mobile, input.service || "");
    if (repeat) {
      const count = (num(repeat.repeatCount) || 1) + 1;
      const note = [str(repeat.notes), str(input.notes), `repeat inquiry ${today()}`]
        .filter(Boolean).join(" · ");
      return updateRow("leads", repeat.id, {
        repeatCount: count,
        notes: note,
        startDate: input.startDate || repeat.startDate,
        lastInquiryAt: new Date().toISOString(),
      });
    }

    // Sabhi active employees me barabar baant — koi lead lawaris na rahe
    const assignee = pickAssignee();

    return createRow("leads", {
      sourceId: input.sourceId,
      source: input.source,
      name,
      mobile,
      // Number galat length ka ho to CRM me saaf dikhe, chhupe nahi
      ...(mobile && !validMobile(mobile) ? { mobileInvalid: true } : {}),
      email,
      service: input.service || "",
      leadDate: today(),
      // Website se aayi lead usi din call honi chahiye — isliye follow-up aaj ka
      followUp: input.converted ? "" : today(),
      // Kaam kiska hai = employee; kahan se aayi = `source`
      leadBy: assignee || input.source,
      assignedTo: assignee,
      assignedAt: assignee ? new Date().toISOString() : "",
      autoAssigned: !!assignee,
      status: input.converted ? "Converted" : "Hot",
      stage: input.converted ? "confirmed" : "new",
      persons: num(input.persons) || 1,
      deliveryMode: "",
      city: input.city || "",
      startDate: input.startDate || "",
      notes: input.notes || "",
    });
  } catch {
    return null; // CRM ki dikkat website ka kaam kabhi na roke
  }
}

/**
 * Website booking/inquiry ka status admin panel me badla → CRM lead bhi update.
 * Sirf wahi lead chhuti hai jo isi source row se bani thi.
 */
export function bridgeStatus(sourceId: string, status: string): void {
  try {
    const lead = alreadyBridged("leads", sourceId);
    if (!lead) return;
    const s = str(status).toLowerCase();
    const stage =
      s === "converted" || s === "booked" ? "confirmed"
      : s === "lost" || s === "cancelled" || s === "rejected" ? "lost"
      : s === "contacted" ? "contacted"
      : lead.stage;
    updateRow("leads", lead.id, { stage, status: str(status) || lead.status });
  } catch { /* status sync fail ho to bhi kuch nahi bigadta */ }
}
