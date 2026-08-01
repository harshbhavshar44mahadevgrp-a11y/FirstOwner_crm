#!/usr/bin/env node
/*
 * strip-demo-data.mjs — CRM ab live hai, isliye har fake/demo row nikal do.
 *
 * Sirf DEMO ROWS khaali karta hai (`export const x = [ … ]` → `= []`).
 * Config nahi chheda jata: UPPERCASE lists (BOOKING_TABS, PAY_MODES…),
 * navigation (navMain/navGroups), aur placeholder/option lists — wo hatane pe
 * CRM ka UI hi toot jayega.
 *
 *   node scripts/strip-demo-data.mjs           # dry run
 *   node scripts/strip-demo-data.mjs --write   # asli likhai
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data");

// file → wo array exports jinme fake rows hain
const TARGETS = {
  "accounts.js": ["receipts", "payments", "banks", "owners", "vendors", "ledger",
                  "receivables", "payables", "cashflow", "expenseSummary"],
  "activityLog.js": ["activityLog"],
  "approvals.js": ["approvals"],
  "bookings.js": ["bookings"],
  "customers.js": ["customers"],
  "dashboardExtra.js": ["tripwiseRows", "pendingApprovalRows"],
  "expenseCategories.js": ["expenseCategories"],
  "leads.js": ["leads"],
  "metaAds.js": ["CAMPAIGNS", "AUDIENCES", "POSTS", "TRANSACTIONS", "SPEND_SERIES", "CONNECTED"],
  "mockData.js": ["primaryKpis", "commandKpis", "accountSummary", "pendingWork", "revenueSeries"],
  "myBookings.js": ["myBookings"],
  "notifications.js": ["seedNotifications"],
  "paidSms.js": ["initialSmsLogs"],
  "quotation.js": ["quotations"],
  // reports.js: REPORTS config hai (har report ke columns/filters/stats ki
  // definition) — khaali kiya to Reports page hi mar jayega. Uske andar ke
  // fake `rows` alag se neeche saaf kiye jate hain.
  "specialFormReport.js": ["specialFormReports"],
  "specialGroups.js": ["specialForms"],
  "staff.js": ["employees", "volunteers", "dailyReports", "attendance", "leaves", "advances", "incentives"],
  "systemHealth.js": ["healthChecks"],
  "tripLedger.js": ["tripLedger", "tripLedgerRows"],
  "trips.js": ["trips"],
  "tripsOps.js": ["joinTrips", "vehicles", "allotments"],
  "users.js": ["seedUsers"],
  "invoiceMaster.js": ["invoices"],
  "customerRegistrations.js": ["customerRegistrations"],
  "bookingDetails.js": ["bookingDetails"],
  "whatsappAgent.js": ["chats", "journeys", "templates"],
};

/** `export const NAME = [ … ]` dhoondh ke `= []` kar do — brackets ginke, string/comment safe. */
function emptyArrayExport(src, name) {
  const re = new RegExp(`(export\\s+const\\s+${name}\\s*=\\s*)\\[`);
  const m = re.exec(src);
  if (!m) return null;

  const open = m.index + m[0].length - 1; // '[' ka index
  let depth = 0, i = open, str = null, line = false, block = false;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (line) { if (c === "\n") line = false; continue; }
    if (block) { if (c === "*" && n === "/") { block = false; i++; } continue; }
    if (str) {
      if (c === "\\") { i++; continue; }
      if (c === str) str = null;
      continue;
    }
    if (c === "/" && n === "/") { line = true; i++; continue; }
    if (c === "/" && n === "*") { block = true; i++; continue; }
    if (c === '"' || c === "'" || c === "`") { str = c; continue; }
    if (c === "[") depth++;
    else if (c === "]") { depth--; if (depth === 0) break; }
  }
  if (depth !== 0) return null; // bracket match nahi hua — chhod do, tod mat

  const inner = src.slice(open + 1, i).trim();
  if (!inner) return null; // pehle se khaali
  const rows = (inner.match(/\n\s{2}[[{]/g) || []).length || (inner ? 1 : 0);
  return { src: src.slice(0, open) + "[]" + src.slice(i + 1), rows };
}

/*
 * Kuch demo rows top-level export nahi, config ke ANDAR nested hain
 * (jaise reports.js me har report ka apna `rows: [ … ]`). Unhe key ke naam se
 * dhoondh ke khaali karo — bracket counting wahi safe wali.
 */
const NESTED = {
  "reports.js": ["rows"],
  "tripLedger.js": ["rows", "entries"],
  "invoiceMaster.js": ["rows"],
  "whatsappAgent.js": ["messages", "chats"],
  "specialFormReport.js": ["rows"],
  "quotation.js": ["rows"],
  "metaAds.js": ["rows"],
};

/** Har `key: [ … ]` ko `key: []` kar do (jitni baar mile). */
function emptyNestedKey(src, key) {
  let out = src, count = 0, from = 0;
  for (;;) {
    const re = new RegExp(`(\\n\\s*${key}\\s*:\\s*)\\[`, "g");
    re.lastIndex = from;
    const m = re.exec(out);
    if (!m) break;

    const open = m.index + m[0].length - 1;
    let depth = 0, i = open, str = null, line = false, block = false;
    for (; i < out.length; i++) {
      const c = out[i], n = out[i + 1];
      if (line) { if (c === "\n") line = false; continue; }
      if (block) { if (c === "*" && n === "/") { block = false; i++; } continue; }
      if (str) {
        if (c === "\\") { i++; continue; }
        if (c === str) str = null;
        continue;
      }
      if (c === "/" && n === "/") { line = true; i++; continue; }
      if (c === "/" && n === "*") { block = true; i++; continue; }
      if (c === '"' || c === "'" || c === "`") { str = c; continue; }
      if (c === "[") depth++;
      else if (c === "]") { depth--; if (depth === 0) break; }
    }
    if (depth !== 0) { from = open + 1; continue; }

    const inner = out.slice(open + 1, i).trim();
    if (!inner) { from = i + 1; continue; }
    out = out.slice(0, open) + "[]" + out.slice(i + 1);
    from = open + 2;
    count++;
  }
  return count ? { src: out, count } : null;
}

const write = process.argv.includes("--write");
let files = 0, cleared = 0, rowsGone = 0;

for (const [file, names] of Object.entries(TARGETS)) {
  const path = join(DATA, file);
  let src;
  try { src = readFileSync(path, "utf8"); } catch { continue; }

  const orig = src;
  const done = [];
  for (const name of names) {
    const res = emptyArrayExport(src, name);
    if (res) { src = res.src; done.push(`${name}(${res.rows})`); cleared++; rowsGone += res.rows; }
  }
  for (const key of NESTED[file] || []) {
    const res = emptyNestedKey(src, key);
    if (res) { src = res.src; done.push(`${key}×${res.count}`); cleared += res.count; }
  }

  if (src === orig) continue;
  files++;
  console.log(`  ${file.padEnd(26)} ${done.join(" ")}`);
  if (write) writeFileSync(path, src);
}

// jin files me sirf nested rows the, wo upar wale loop me nahi aayi hongi
for (const [file, keys] of Object.entries(NESTED)) {
  if (TARGETS[file]) continue;
  const path = join(DATA, file);
  let src;
  try { src = readFileSync(path, "utf8"); } catch { continue; }
  const orig = src;
  const done = [];
  for (const key of keys) {
    const res = emptyNestedKey(src, key);
    if (res) { src = res.src; done.push(`${key}×${res.count}`); cleared += res.count; }
  }
  if (src === orig) continue;
  files++;
  console.log(`  ${file.padEnd(26)} ${done.join(" ")}`);
  if (write) writeFileSync(path, src);
}

console.log(`\n${write ? "✅ likh diya" : "DRY RUN"} — ${files} files, ${cleared} exports khaali, ~${rowsGone} demo rows hate`);
if (!write) console.log("Asli likhne ke liye: node scripts/strip-demo-data.mjs --write");
