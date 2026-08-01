// ─────────────────────────────────────────────────────────────────────────────
// dailyTaskRules.ts — Daily Work Task ka SERVER-side rule (SERVER ONLY).
//
// "Kaam kab submit hua" ka time SERVER stamp karta hai, browser nahi. Warna
// employee apne computer ka clock peeche kar ke late kaam ko "On Time" dikha
// sakta tha. Yahi rule Daily Update feature me bhi hai (wahan server ka
// createdAt use hota hai) — task me row pehle se bani hoti hai, isliye submit
// ke waqt alag stamp lagana padta hai.
//
// Dobara submit (edit) karne par PEHLA stamp waisa ka waisa rehta hai, taaki
// late kaam ko edit kar ke on-time na banaya ja sake.
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_DUE = "18:40";

const hmToMin = (hm: unknown): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hm ?? "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
};

const localHM = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/**
 * PATCH ke data par server ka submit-stamp lagata hai.
 *   existing — abhi database me padi hui row (ya undefined)
 *   patch    — client ne jo bheja
 * Client ke bheje submittedAt / submittedTime / late hamesha discard hote hain.
 */
export function applyDailyTaskRules(
  existing: Record<string, any> | undefined,
  patch: Record<string, any>,
): Record<string, any> {
  if (!patch || typeof patch !== "object") return patch;

  // Client in teeno par bharosa nahi paa sakta — server hi decide karta hai.
  const { submittedAt: _a, submittedTime: _t, late: _l, ...clean } = patch;

  if (String(clean.status ?? "") !== "Submitted") return clean;

  // Pehle se submit ho chuka hai → original stamp bacha ke rakho (edit se
  // late/on-time badal na jaye).
  if (existing?.submittedAt) {
    return {
      ...clean,
      submittedAt: existing.submittedAt,
      submittedTime: existing.submittedTime ?? "",
      late: !!existing.late,
    };
  }

  const now = new Date();
  const hm = localHM(now);
  const due = String(clean.dueTime ?? existing?.dueTime ?? DEFAULT_DUE);
  const t = hmToMin(hm);
  const d = hmToMin(due);
  return {
    ...clean,
    submittedAt: now.toISOString(),
    submittedTime: hm,
    late: t !== null && d !== null ? t > d : false,
  };
}
