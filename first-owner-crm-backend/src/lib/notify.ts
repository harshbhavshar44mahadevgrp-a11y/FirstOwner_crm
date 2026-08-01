// ─────────────────────────────────────────────────────────────────────────────
// notify.ts — in-app notification engine (SERVER ONLY).
//
// CRM me kuch bhi important hota hai (nayi lead, approval request,
// leave request…) to yahan se ek notification row banti hai jo Topbar ki
// bell 🔔 me dikhti hai. Koi external API nahi chahiye — sab in-app hai.
//
// Row shape (Topbar isi ko render karta hai):
//   { title, desc, type: payment|lead|approval|feedback|system,
//     page: <sidebar nav id — click pe ye page khulta hai>,
//     forUser?: <sirf is user ko (name/username)>, forRole?: 'admin' | <role>,
//     read: false, kind?, dateKey? (daily dedup ke liye) }
// ─────────────────────────────────────────────────────────────────────────────
import { readAll, writeAll, genId } from "./db";

const COL = "crm_notifications";
const MAX_KEEP = 300; // itni purani ke baad auto-prune

export type NotifInput = {
  title: string;
  desc?: string;
  type?: "payment" | "lead" | "approval" | "feedback" | "system";
  page?: string;
  forUser?: string;
  forRole?: string;
  kind?: string;    // dedup group (e.g. 'followup-user')
  dateKey?: string; // kind + dateKey + forUser same ho to dobara nahi banti
};

export function pushNotification(n: NotifInput) {
  const rows = readAll<any>(COL);
  if (n.kind && n.dateKey) {
    const dup = rows.find(
      (r) =>
        r.kind === n.kind &&
        r.dateKey === n.dateKey &&
        String(r.forUser || "") === String(n.forUser || "")
    );
    if (dup) return dup;
  }
  const now = new Date().toISOString();
  const row = {
    id: genId("notif_"),
    createdAt: now,
    updatedAt: now,
    read: false,
    type: "system",
    ...n,
  };
  writeAll(COL, [row, ...rows].slice(0, MAX_KEEP));
  return row;
}

// ── helpers ──────────────────────────────────────────────────────────────────
const s = (v: any) => String(v ?? "").trim();
const money = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) && n !== 0 ? `₹${n.toLocaleString("en-IN")}` : "";
};
// Row ka "owner" — jisko iske baare me batana chahiye (alag section, alag field)
const ownerOf = (row: any) =>
  s(row?.leadBy) || s(row?.assignedTo) || s(row?.employee) || s(row?.requestedBy) ||
  s(row?.staff) || s(row?.owner) || s(row?.name);

const localDay = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// ── event: naya row create hua ───────────────────────────────────────────────
// [collection] route ke POST se call hota hai. Sirf important sections pe
// notification banti hai — baaki (activity_log, chat, sms_logs…) chup rehte hain.
export function notifyOnCreate(col: string, row: any) {
  switch (col) {
    case "leads": {
      const who = s(row.name) || s(row.customer) || s(row.mobile) || "Unknown";
      const service = s(row.service) || s(row.requirement);
      pushNotification({
        title: `Nayi lead: ${who}`,
        desc: [service, s(row.source)].filter(Boolean).join(" · ") || "Leads & Inquiries me dekho",
        type: "lead", page: "leads", forRole: "admin",
      });
      const owner = s(row.leadBy) || s(row.assignedTo);
      if (owner) {
        pushNotification({
          title: `Aapko nayi lead mili: ${who}`,
          desc: [service, s(row.mobile)].filter(Boolean).join(" · "),
          type: "lead", page: "leads", forUser: owner,
        });
      }
      break;
    }
    case "customer_registrations": {
      pushNotification({
        title: `Nayi inquiry: ${s(row.name) || s(row.customer) || "Client"}`,
        desc: [s(row.service), s(row.mobile)].filter(Boolean).join(" · "),
        type: "lead", page: "customer", forRole: "admin",
      });
      break;
    }
    case "receipts": {
      pushNotification({
        title: "Naya receive voucher — approval chahiye",
        desc: [s(row.party) || s(row.customer) || s(row.name), money(row.amount ?? row.total)]
          .filter(Boolean).join(" · "),
        type: "payment", page: "receive-master", forRole: "admin",
      });
      break;
    }
    case "payments": {
      pushNotification({
        title: "Naya payment voucher — approval chahiye",
        desc: [s(row.party) || s(row.vendor) || s(row.name), money(row.amount ?? row.total)]
          .filter(Boolean).join(" · "),
        type: "payment", page: "payment-master", forRole: "admin",
      });
      break;
    }
    case "approvals": {
      pushNotification({
        title: "Naya approval request",
        desc: [s(row.type) || s(row.title) || s(row.category), s(row.name) || s(row.requestedBy), money(row.amount)]
          .filter(Boolean).join(" · "),
        type: "approval", page: "approval", forRole: "admin",
      });
      break;
    }
    case "staff_leaves": {
      pushNotification({
        title: `Leave request: ${ownerOf(row) || "Staff"}`,
        desc: [s(row.type), [s(row.from), s(row.to)].filter(Boolean).join(" → "), s(row.reason)]
          .filter(Boolean).join(" · "),
        type: "approval", page: "staff", forRole: "admin",
      });
      break;
    }
    case "staff_advances": {
      pushNotification({
        title: `Advance request: ${ownerOf(row) || "Staff"}`,
        desc: money(row.amount) || "Staff Management me dekho",
        type: "payment", page: "staff", forRole: "admin",
      });
      break;
    }
    case "claims": {
      pushNotification({
        title: `Naya claim: ${ownerOf(row) || "Staff"}`,
        desc: [s(row.type) || s(row.category), money(row.amount ?? row.total)].filter(Boolean).join(" · "),
        type: "payment", page: "reports", forRole: "admin",
      });
      break;
    }
    case "quotations": {
      pushNotification({
        title: `Nayi quotation: ${s(row.customer) || s(row.name) || ""}`.trim(),
        desc: [s(row.service), money(row.total ?? row.amount)].filter(Boolean).join(" · "),
        type: "lead", page: "leads", forRole: "admin",
      });
      break;
    }
    case "reports": {
      // Cancellation flow refund request yahin banata hai (report: 'refund')
      if (s(row.report) === "refund") {
        pushNotification({
          title: "Refund request — approval chahiye",
          desc: [s(row.customer), s(row.service), money(row.paid ?? row.received)]
            .filter(Boolean).join(" · "),
          type: "payment", page: "reports", forRole: "admin",
        });
      }
      break;
    }
    case "daily_tasks": {
      // Roz ka kaam assign hua → jisko mila usko turant khabar.
      const who = s(row.assignedTo);
      if (!who) break;
      pushNotification({
        title: `Naya kaam mila: ${s(row.title) || "Daily work"}`,
        desc: [
          s(row.assignedBy) ? `${s(row.assignedBy)} ne diya` : "",
          s(row.priority) ? `${s(row.priority)} priority` : "",
          s(row.dueTime) ? `${s(row.dueTime)} tak` : "",
        ].filter(Boolean).join(" · ") || "Daily Work page me dekho",
        type: "approval", page: "daily-tasks", forUser: who,
      });
      break;
    }
    case "credit_notes": {
      pushNotification({
        title: `Credit note bana: ${s(row.customer) || "Client"}`,
        desc: [money(row.amount), "agle kaam me adjust hoga"].filter(Boolean).join(" · "),
        type: "payment", page: "customer", forRole: "admin",
      });
      break;
    }
    default:
      break; // baaki collections pe koi notification nahi
  }
}

// ── event: row update hua ────────────────────────────────────────────────────
// Approval/Reject hone par jisne request kiya usko khabar milti hai.
const APPROVED = /approved|accept|confirm|pass/i;
const REJECTED = /reject|declin|cancel/i;

/* Daily work task ka apna flow hai (Submitted / Approved / Rework), isliye
 * generic approve-reject wali logic se pehle yahan handle hota hai. */
function notifyDailyTask(row: any, patch: any) {
  const title = s(row.title) || "Kaam";
  const emp = s(row.assignedTo);

  // 1) Employee/admin ne shaam ko kaam submit kiya → admin + super-admin dono ko
  //    poori detail milti hai (forRole 'admin' dono roles ko dikhta hai).
  if (s(patch?.status) === "Submitted") {
    const done = s(row.workDone);
    pushNotification({
      title: `Kaam submit hua: ${title}`,
      desc: [
        emp,
        Number(row.hoursSpent) ? `${Number(row.hoursSpent)} h` : "",
        row.late ? "Late" : "On Time",
        done.length > 90 ? `${done.slice(0, 90)}…` : done,
      ].filter(Boolean).join(" · "),
      type: "approval", page: "daily-tasks", forRole: "admin",
    });
    return;
  }

  // 2) Admin ne review kiya → employee ko result + note
  const review = s(patch?.review);
  if ((review === "Approved" || review === "Rework") && emp) {
    pushNotification({
      title: review === "Approved"
        ? `Kaam approve ho gaya ✅: ${title}`
        : `Kaam me rework chahiye 🔁: ${title}`,
      desc: s(row.reviewNote) || s(row.date) || "Daily Work page me dekho",
      type: review === "Approved" ? "approval" : "system",
      page: "daily-tasks", forUser: emp,
    });
  }
}

export function notifyOnUpdate(col: string, row: any, patch: any) {
  if (col === "daily_tasks") { notifyDailyTask(row, patch); return; }

  const status = s(patch?.status) || s(patch?.approval);
  if (!status) return;
  const ok = APPROVED.test(status);
  const no = REJECTED.test(status);
  if (!ok && !no) return;

  const NAMES: Record<string, string> = {
    receipts: "Receive voucher", payments: "Payment voucher", staff_leaves: "Leave request",
    staff_advances: "Advance request", claims: "Claim", approvals: "Request",
    refunds: "Refund",
  };
  const PAGES: Record<string, string> = {
    receipts: "receive-master", payments: "payment-master", staff_leaves: "staff",
    staff_advances: "staff", claims: "reports", approvals: "approval",
    refunds: "account-reports",
  };
  const label = NAMES[col];
  if (!label) return;

  const owner = ownerOf(row);
  if (!owner) return;
  pushNotification({
    title: `${label} ${ok ? "approve ho gaya ✅" : "reject ho gaya ❌"}`,
    desc: [s(row.service) || s(row.type) || s(row.party), money(row.amount ?? row.total)]
      .filter(Boolean).join(" · "),
    type: ok ? "approval" : "system",
    page: PAGES[col] || "dashboard",
    forUser: owner,
  });
}

// ── daily follow-up digest ───────────────────────────────────────────────────
// Din me ek baar (jab bhi koi notifications kholta/poll karta hai) leads scan
// hoti hain: har staff ko uske due follow-ups ki ek notification + admins ko
// total summary. kind+dateKey dedup se din me ek hi baar banti hai.
const CLOSED = /won|lost|closed|converted|cancel/i;
const isOpenLead = (l: any) => !CLOSED.test(`${s(l?.status)} ${s(l?.stage)}`);
const toDay = (v: any) => {
  const str = s(v);
  if (!str) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

let digestDoneFor = ""; // module-level guard — har request pe file na padhni pade

export function ensureFollowupDigest() {
  const today = localDay();
  if (digestDoneFor === today) return;

  // File-level dedup (server restart ke baad bhi din me ek hi baar)
  const existing = readAll<any>(COL);
  if (existing.some((r) => r.kind === "followup-admin" && r.dateKey === today)) {
    digestDoneFor = today;
    return;
  }

  const leads = readAll<any>("crm_leads").filter(isOpenLead);
  let overdue = 0, dueToday = 0, noDate = 0, stale = 0;
  const perOwner = new Map<string, { overdue: number; dueToday: number; noDate: number }>();
  const weekAgo = Date.now() - 7 * 86400000;

  for (const l of leads) {
    const f = toDay(l.followUp);
    const bucket = !f ? "noDate" : f < today ? "overdue" : f === today ? "dueToday" : "";
    const upd = new Date(s(l.updatedAt) || s(l.createdAt)).getTime();
    if (Number.isFinite(upd) && upd < weekAgo) stale++;
    if (!bucket) continue;
    if (bucket === "overdue") overdue++;
    else if (bucket === "dueToday") dueToday++;
    else noDate++;
    const owner = s(l.leadBy) || s(l.assignedTo) || s(l.employee);
    if (owner) {
      const rec = perOwner.get(owner) || { overdue: 0, dueToday: 0, noDate: 0 };
      rec[bucket as "overdue" | "dueToday" | "noDate"]++;
      perOwner.set(owner, rec);
    }
  }

  // Har staff member ko apni list
  for (const [owner, c] of perOwner) {
    const due = c.overdue + c.dueToday + c.noDate;
    if (!due) continue;
    pushNotification({
      title: `Aaj ke follow-ups: ${due} pending`,
      desc: [
        c.overdue ? `${c.overdue} overdue` : "",
        c.dueToday ? `${c.dueToday} aaj ke` : "",
        c.noDate ? `${c.noDate} bina date` : "",
      ].filter(Boolean).join(" · "),
      type: "lead", page: "leads", forUser: owner,
      kind: "followup-user", dateKey: today,
    });
  }

  // Admins ko total picture
  const totalDue = overdue + dueToday + noDate;
  pushNotification({
    title: totalDue
      ? `Follow-up summary: ${totalDue} pending`
      : "Follow-up summary: sab clear ✅",
    desc: totalDue
      ? [
          overdue ? `${overdue} overdue` : "",
          dueToday ? `${dueToday} aaj ke` : "",
          noDate ? `${noDate} bina date` : "",
          stale ? `${stale} leads 7+ din se untouched` : "",
        ].filter(Boolean).join(" · ")
      : stale ? `${stale} leads 7+ din se untouched` : "Koi follow-up due nahi",
    type: "lead", page: "leads", forRole: "admin",
    kind: "followup-admin", dateKey: today,
  });

  digestDoneFor = today;
}

// ── owner daily digest ───────────────────────────────────────────────────────
// Din ki pehli notification-poll pe admins/owner ko KAL ka business summary:
// kitni leads aayi, kitna collection, aur aaj kya
// pending hai. WhatsApp API aane ke baad yahi message WhatsApp pe bhi jayega.
const yesterdayDay = () => {
  const d = new Date(Date.now() - 86400000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

let ownerDigestDoneFor = "";

export function ensureOwnerDigest() {
  const today = localDay();
  if (ownerDigestDoneFor === today) return;

  const existing = readAll<any>(COL);
  if (existing.some((r) => r.kind === "owner-digest" && r.dateKey === today)) {
    ownerDigestDoneFor = today;
    return;
  }

  const kal = yesterdayDay();
  const on = (v: any) => toDay(v) === kal;

  // Kal ki nayi leads
  const leads = readAll<any>("crm_leads");
  const leadsKal = leads.filter((l) => on(l.leadDate) || on(l.createdAt)).length;

  // Kal ka collection (receive vouchers)
  const receipts = readAll<any>("crm_receipts");
  const collection = receipts
    .filter((r) => on(r.date) || on(r.createdAt))
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  // Aaj kya pending hai
  const pendingApprovals = receipts.filter((r) => s(r.status).toLowerCase() === "pending").length;

  const parts = [
    `${leadsKal} nayi leads`,
    collection ? `${money(collection)} collection` : "koi collection nahi",
  ];
  const pendParts = [
    pendingApprovals ? `${pendingApprovals} approvals pending` : "",
  ].filter(Boolean);

  pushNotification({
    title: `Kal ka summary (${kal.slice(8, 10)}/${kal.slice(5, 7)}): ${parts[0]}`,
    desc: [parts[1], ...pendParts].join(" · "),
    type: "system", page: "dashboard", forRole: "admin",
    kind: "owner-digest", dateKey: today,
  });

  ownerDigestDoneFor = today;
}
