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
import { readAllAsync, writeAllAsync, genId } from "./db";
import { withLock } from "./lock";
import { after } from "next/server";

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
  action?: boolean; // true = someone must act on it (counts on the bell badge)
};

// Repeating events become ONE row per day that updates ("New leads today · 6"),
// instead of a new bell line each time. Only for role-wide (admin) alerts.
const GROUPS: Record<string, { kind: string; title: (n: number) => string; action?: boolean }> = {
  "lead-new": { kind: "leads-today", title: (n) => `New leads today · ${n}` },
  // Meta form leads waiting in the Sales Portal pool: the super admin must assign them.
  "meta-lead": { kind: "meta-leads-today", title: (n) => `New Meta leads to assign · ${n}`, action: true },
  "shift-inactive-admin": { kind: "shift-alerts", title: (n) => `Shift alerts today · ${n}` },
  "shift-offline": { kind: "shift-alerts", title: (n) => `Shift alerts today · ${n}` },
  "shift-abandoned": { kind: "shift-alerts", title: (n) => `Shift alerts today · ${n}` },
  "shift-notstarted": { kind: "shift-alerts", title: (n) => `Shift alerts today · ${n}` },
  "shift-pause": { kind: "shift-alerts", title: (n) => `Shift alerts today · ${n}` },
  "shift-resume": { kind: "shift-alerts", title: (n) => `Shift alerts today · ${n}` },
  "shift-wrap": { kind: "shift-wrap", title: (n) => `Wrap-ups sent today · ${n}` },
};

const lc = (v: any) => String(v ?? "").trim().toLowerCase();
const dupKey = (n: any) => `${n.kind}|${n.dateKey}|${lc(n.forUser)}`;

/**
 * Add notifications. Reads the store fresh (not the cached sync copy, which is
 * stale on a cold Vercel lambda and let daily items repeat), dedups by
 * kind + dateKey + forUser, and folds GROUPS kinds into one updating row.
 */
export async function notifyOnce(list: NotifInput[]) {
  if (!list.length) return;
  await withLock(COL, async () => {
    const rows = await readAllAsync<any>(COL);
    const have = new Set(rows.filter((r) => r.kind && r.dateKey).map(dupKey));
    // grouped rows also remember every item key they already hold
    rows.forEach((r) => (r.items || []).forEach((i: any) => have.add(i.key)));
    const now = new Date().toISOString();
    let next = rows;
    const added: any[] = [];
    for (const n of list) {
      const key = n.kind && n.dateKey ? dupKey(n) : `${n.kind || "n"}|${genId()}`;
      if (n.kind && n.dateKey && have.has(key)) continue;
      const g = n.kind && !n.forUser ? GROUPS[n.kind] : undefined;
      if (!g) {
        added.push({ id: genId("notif_"), createdAt: now, updatedAt: now, read: false, type: "system", ...n });
        if (key) have.add(key);
        continue;
      }
      const day = String(n.dateKey || localDay()).slice(0, 10);
      const item = { key, title: n.title, desc: n.desc || "", at: now };
      const same = (r: any) => r.kind === g.kind && r.dateKey === day && lc(r.forRole) === lc(n.forRole) && !r.forUser;
      const old = [...added, ...next].find(same);
      const items = [item, ...(old?.items || [])].slice(0, 40);
      const row = {
        ...(old || { id: genId("notif_"), createdAt: now, type: n.type || "system", page: n.page, forRole: n.forRole, kind: g.kind, dateKey: day }),
        title: g.title(items.length),
        desc: items.slice(0, 3).map((i) => i.title).join(" · "),
        items, count: items.length, read: false, updatedAt: now, ...(g.action ? { action: true } : {}),
      };
      next = next.filter((r) => r !== old);
      const at = added.indexOf(old);
      if (at >= 0) added.splice(at, 1);
      added.push(row);
      have.add(key);
    }
    if (!added.length) return;
    await writeAllAsync(COL, [...added.reverse(), ...next].slice(0, MAX_KEEP), rows);
  });
}

/** Fire-and-forget form for sync callers (create/update hooks, public forms). */
export function pushNotification(n: NotifInput) {
  const done = notifyOnce([n]).catch((e) => console.error("notify: push fail", e));
  try { after(done); } catch { /* outside a request — fine */ }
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

const TZ = process.env.CRM_TIMEZONE || "Asia/Kolkata";
const dayInTz = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const localDay = () => dayInTz(new Date());

// ── event: naya row create hua ───────────────────────────────────────────────
// [collection] route ke POST se call hota hai. Sirf important sections pe
// notification banti hai — baaki (activity_log, chat, sms_logs…) chup rehte hain.
export function notifyOnCreate(col: string, row: any) {
  switch (col) {
    case "leads": {
      const who = s(row.name) || s(row.customer) || s(row.mobile) || "Unknown";
      const service = s(row.service) || s(row.requirement);
      pushNotification({
        title: who, // grouped into "New leads today · N" — the name is the line item
        desc: [service, s(row.source)].filter(Boolean).join(" · ") || "Leads & Inquiries me dekho",
        type: "lead", page: "leads", forRole: "admin", kind: "lead-new",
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
    case "bde_leads": {
      // Sales Portal lead. Meta pool rows the super admin fetched by hand need no alert.
      if (row.metaPool) {
        if (row.metaVia === "fetch") break;
        pushNotification({
          title: s(row.clientName) || s(row.mobile) || "Meta lead",
          desc: [s(row.campaign), s(row.mobile)].filter(Boolean).join(" · "),
          type: "lead", page: "bde-desk", forRole: "super-admin", kind: "meta-lead",
        });
        break;
      }
      pushNotification({
        title: `${s(row.clientName) || s(row.mobile) || "Lead"}${row.bdeName ? ` (${s(row.bdeName)})` : ""}`,
        desc: [s(row.company), s(row.status)].filter(Boolean).join(" · "),
        type: "lead", page: "bde-desk", forRole: "admin", kind: "lead-new",
      });
      break;
    }
    case "customer_registrations": {
      pushNotification({
        title: `New inquiry:${s(row.name) || s(row.customer) || "Client"}`,
        desc: [s(row.service), s(row.mobile)].filter(Boolean).join(" · "),
        type: "lead", page: "customer", forRole: "admin",
      });
      break;
    }
    case "receipts": {
      pushNotification({
        title: "New receive voucher — approval needed",
        desc: [s(row.party) || s(row.customer) || s(row.name), money(row.amount ?? row.total)]
          .filter(Boolean).join(" · "),
        type: "payment", page: "receive-master", forRole: "admin", action: true,
      });
      break;
    }
    case "payments": {
      pushNotification({
        title: "New payment voucher — approval needed",
        desc: [s(row.party) || s(row.vendor) || s(row.name), money(row.amount ?? row.total)]
          .filter(Boolean).join(" · "),
        type: "payment", page: "payment-master", forRole: "admin", action: true,
      });
      break;
    }
    case "approvals": {
      pushNotification({
        title: "New approval request",
        desc: [s(row.type) || s(row.title) || s(row.category), s(row.name) || s(row.requestedBy), money(row.amount)]
          .filter(Boolean).join(" · "),
        type: "approval", page: "approval", forRole: "admin", action: true,
      });
      break;
    }
    case "staff_leaves": {
      pushNotification({
        title: `Leave request: ${ownerOf(row) || "Staff"}`,
        desc: [s(row.type), [s(row.from), s(row.to)].filter(Boolean).join(" → "), s(row.reason)]
          .filter(Boolean).join(" · "),
        type: "approval", page: "staff", forRole: "admin", action: true,
      });
      break;
    }
    case "staff_advances": {
      pushNotification({
        title: `Advance request: ${ownerOf(row) || "Staff"}`,
        desc: money(row.amount) || "See Staff Management",
        type: "payment", page: "staff", forRole: "admin", action: true,
      });
      break;
    }
    case "claims": {
      pushNotification({
        title: `New claim:${ownerOf(row) || "Staff"}`,
        desc: [s(row.type) || s(row.category), money(row.amount ?? row.total)].filter(Boolean).join(" · "),
        type: "payment", page: "reports", forRole: "admin", action: true,
      });
      break;
    }
    case "quotations": {
      pushNotification({
        title: `New quotation:${s(row.customer) || s(row.name) || ""}`.trim(),
        desc: [s(row.service), money(row.total ?? row.amount)].filter(Boolean).join(" · "),
        type: "lead", page: "leads", forRole: "admin",
      });
      break;
    }
    case "reports": {
      // Cancellation flow refund request yahin banata hai (report: 'refund')
      if (s(row.report) === "refund") {
        pushNotification({
          title: "Refund request — approval needed",
          desc: [s(row.customer), s(row.service), money(row.paid ?? row.received)]
            .filter(Boolean).join(" · "),
          type: "payment", page: "reports", forRole: "admin", action: true,
        });
      }
      break;
    }
    case "daily_tasks": {
      // Roz ka kaam assign hua → jisko mila usko turant khabar.
      const who = s(row.assignedTo);
      if (!who) break;
      pushNotification({
        title: `New task assigned: ${s(row.title) || "Daily work"}`,
        desc: [
          s(row.assignedBy) ? `Assigned by ${s(row.assignedBy)}` : "",
          s(row.priority) ? `${s(row.priority)} priority` : "",
          s(row.dueTime) ? `Due by ${s(row.dueTime)}` : "",
        ].filter(Boolean).join(" · ") || "See the Daily Work page",
        type: "approval", page: "daily-tasks", forUser: who, action: true,
      });
      break;
    }
    case "credit_notes": {
      pushNotification({
        title: `Credit note created: ${s(row.customer) || "Client"}`,
        desc: [money(row.amount), "will be adjusted in the next job"].filter(Boolean).join(" · "),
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
  const title = s(row.title) || "Task";
  const emp = s(row.assignedTo);

  // 1) Employee/admin ne shaam ko kaam submit kiya → admin + super-admin dono ko
  //    poori detail milti hai (forRole 'admin' dono roles ko dikhta hai).
  if (s(patch?.status) === "Submitted") {
    const done = s(row.workDone);
    pushNotification({
      title: `Task submitted: ${title}`,
      desc: [
        emp,
        Number(row.hoursSpent) ? `${Number(row.hoursSpent)} h` : "",
        row.late ? "Late" : "On Time",
        done.length > 90 ? `${done.slice(0, 90)}…` : done,
      ].filter(Boolean).join(" · "),
      type: "approval", page: "daily-tasks", forRole: "admin", action: true,
    });
    return;
  }

  // 2) Admin ne review kiya → employee ko result + note
  const review = s(patch?.review);
  if ((review === "Approved" || review === "Rework") && emp) {
    pushNotification({
      title: review === "Approved"
        ? `Task approved ✅: ${title}`
        : `Task needs rework 🔁: ${title}`,
      desc: s(row.reviewNote) || s(row.date) || "See the Daily Work page",
      type: review === "Approved" ? "approval" : "system",
      page: "daily-tasks", forUser: emp, action: review === "Rework",
    });
  }
}

export function notifyOnUpdate(col: string, row: any, patch: any) {
  if (col === "daily_tasks") { notifyDailyTask(row, patch); return; }
  // A Meta lead handed to a salesperson: tell them.
  if (col === "bde_leads") {
    if (patch?.metaPool === false && s(row.bdeName)) {
      pushNotification({
        title: `New Meta lead for you: ${s(row.clientName) || s(row.mobile) || "Lead"}`,
        desc: [s(row.campaign), s(row.mobile), "follow up today"].filter(Boolean).join(" · "),
        type: "lead", page: "bde-desk", forUser: s(row.bdeName), action: true,
      });
    }
    return;
  }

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
    title: `${label} ${ok ? "approved ✅" : "rejected ❌"}`,
    desc: [s(row.service) || s(row.type) || s(row.party), money(row.amount ?? row.total)]
      .filter(Boolean).join(" · "),
    type: ok ? "approval" : "system",
    page: PAGES[col] || "dashboard",
    forUser: owner,
  });
}

// ── daily follow-up digest ───────────────────────────────────────────────────
// Once a day each staff member gets ONE "Today's follow-ups" line for their own
// leads. The admin-wide follow-up summary and yesterday's summary used to land
// in the bell every day; they now live on the dashboard ("Today at a glance").
const SALES_DONE = ["Converted", "Not Interested"];
const toDay = (v: any) => {
  const str = s(v);
  if (!str) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "";
  return dayInTz(d);
};

let digestDoneFor = ""; // per-lambda guard — the fresh read below is the real check

export async function ensureFollowupDigest() {
  const today = localDay();
  if (digestDoneFor === today) return;

  const existing = await readAllAsync<any>(COL);
  if (existing.some((r) => r.kind === "followup-user" && r.dateKey === today)) {
    digestDoneFor = today;
    return;
  }

  const perOwner = new Map<string, { overdue: number; dueToday: number; noDate: number }>();
  // Sales Portal leads. A lead with no follow-up date is not counted as due there.
  for (const l of await readAllAsync<any>("crm_bde_leads")) {
    if (l.metaPool || SALES_DONE.includes(s(l.status))) continue;
    const f = toDay(l.nextFollowUp);
    const bucket = !f ? "" : f < today ? "overdue" : f === today ? "dueToday" : "";
    const owner = s(l.bdeName);
    if (!bucket || !owner) continue;
    const rec = perOwner.get(owner) || { overdue: 0, dueToday: 0, noDate: 0 };
    rec[bucket as "overdue" | "dueToday" | "noDate"]++;
    perOwner.set(owner, rec);
  }

  const list: NotifInput[] = [];
  for (const [owner, c] of perOwner) {
    const due = c.overdue + c.dueToday + c.noDate;
    if (!due) continue;
    list.push({
      title: `Today's follow-ups: ${due} pending`,
      desc: [
        c.overdue ? `${c.overdue} overdue` : "",
        c.dueToday ? `${c.dueToday} due today` : "",
        c.noDate ? `${c.noDate} without date` : "",
      ].filter(Boolean).join(" · "),
      type: "lead", page: "bde-desk", forUser: owner, action: true,
      kind: "followup-user", dateKey: today,
    });
  }
  await notifyOnce(list);
  digestDoneFor = today;
}
