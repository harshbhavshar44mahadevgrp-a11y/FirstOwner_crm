import { listRowsAsync, createRow, updateRow, type CrmRow } from "@/lib/crmStore";
import { notifyOnCreate } from "@/lib/notify";

/*
 * crmBridge — Meta webhook leads (WhatsApp / Instagram / Facebook / Lead Ads)
 * into the Sales Portal "Meta Leads" pool.
 *
 * Pool rows live in `bde_leads` with metaPool: true and no BDE. The super admin
 * assigns each one to a salesperson in the Sales Portal; until then no board,
 * count or follow-up list shows it. (The old "Leads & Inquiries" store is
 * archived and no longer receives leads.)
 *
 * Best effort: a CRM failure never breaks the webhook. Never duplicates: the
 * Meta source id is kept on the row, and a repeat from the same mobile only
 * adds a line to that lead's history.
 */
const str = (v: any) => (v == null ? "" : String(v).trim());

// "+91 98765 43210" / "09924287958" → "9924287958"
export function normMobile(v: any): string {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10) d = d.replace(/^0+/, "");
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

// Test/demo submissions never become leads.
const TEST_MOBILE = new Set(["9876543210", "1234567890", "0000000000", "9999999999"]);
const isTestEntry = (name: string, mobile: string) =>
  /\b(test|demo|dummy|sample|asdf)\b/i.test(name) || TEST_MOBILE.has(mobile);

export type BridgeSource = "WhatsApp" | "Instagram" | "Facebook" | "Meta Lead";

type LeadInput = { sourceId: string; source: BridgeSource; name: string; mobile: string; notes?: string };

const stamp = () => new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export async function bridgeLead(input: LeadInput): Promise<CrmRow | null> {
  try {
    const name = str(input.name);
    const mobile = normMobile(input.mobile);
    if (!name && !mobile) return null;
    if (isTestEntry(name, mobile)) return null;

    const rows = await listRowsAsync("bde_leads");
    if (input.sourceId && rows.some((r) => r.sourceId === input.sourceId)) return null;

    // Same number already in the Sales Portal (pool or a BDE's board): note it there.
    const repeat = mobile ? rows.find((r) => normMobile(r.mobile) === mobile) : undefined;
    if (repeat) {
      const line = `[${stamp()} • Meta] Contacted again via ${input.source}${input.notes ? `: ${str(input.notes).slice(0, 200)}` : ""}`;
      return await updateRow("bde_leads", String(repeat.id), {
        talkLog: `${line}\n${str(repeat.talkLog)}`.trim(),
        adminSeen: false,
      });
    }

    const row = await createRow("bde_leads", {
      metaPool: true, metaVia: "webhook", sourceId: input.sourceId,
      metaLeadId: input.sourceId.startsWith("lead_") ? input.sourceId.slice(5) : "",
      clientName: name || mobile, mobile, email: "",
      source: "Meta Ads", campaign: input.source, metaAt: new Date().toISOString(),
      notes: str(input.notes), status: "Connection Sent", bdeId: "", bdeName: "",
      talkLog: `[${stamp()} • Meta] Came in via ${input.source}`,
    });
    notifyOnCreate("bde_leads", row); // "New Meta leads to assign" for the super admin
    return row;
  } catch {
    return null; // a CRM problem must never break the webhook
  }
}
