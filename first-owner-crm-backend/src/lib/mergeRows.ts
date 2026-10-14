// ─────────────────────────────────────────────────────────────────────────────
// mergeRows.ts — db.ts ka 3-way merge (pure function, koi import nahi).
//
// Alag file me hai sirf isliye ki ise bina Next ke chalaya ja sake:
//   node scripts/db-merge.check.mjs
// ─────────────────────────────────────────────────────────────────────────────

const rowId = (r: any, i: number) => String(r?.id ?? `__noid_${i}`);

/**
 * Caller ki nayi list ko cloud ke TAAZA version par lagao.
 *   - base me thi, nayi list me nahi  → delete hui, cloud se bhi hatao
 *   - nayi list me hai                → wahi chalegi (add / update)
 *   - sirf cloud me hai (dusre lambda ne daali) → bachao, aakhir me jod do
 *
 * base khaali ho (pata hi nahi kya tha) to kuch delete nahi hota — data jaane
 * ka raasta band.
 */
export function mergeRows(base: any[], next: any[], cloudNow: any[]): any[] {
  const nextIds = new Set(next.map(rowId));
  const deleted = new Set(base.map(rowId).filter((id) => !nextIds.has(id)));

  const extras = cloudNow.filter((r, i) => {
    const id = rowId(r, i);
    return !nextIds.has(id) && !deleted.has(id);
  });

  return extras.length ? [...next, ...extras] : next;
}
