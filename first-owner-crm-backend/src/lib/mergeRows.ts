// ─────────────────────────────────────────────────────────────────────────────
// mergeRows.ts — db.ts's 3-way merge (pure function, no imports).
//
// Kept in its own file so it can run without Next:
//   node scripts/db-merge.check.mjs
// ─────────────────────────────────────────────────────────────────────────────

const rowId = (r: any, i: number) => String(r?.id ?? `__noid_${i}`);

/**
 * Apply the caller's new list on top of the cloud's CURRENT version.
 *   - in `seen` but not in `next`      → the caller deleted it: drop it from the cloud too
 *   - in `next`                        → wins (add / update)
 *   - only in the cloud (another request added it) → kept, appended at the end
 *
 * `seen` is the list the caller read before making its changes. It is passed
 * explicitly per call (never shared between requests), so one request can
 * never delete a row that another request added in between. With no `seen`
 * nothing is deleted: rows are only added or updated.
 */
export function mergeRows(seen: any[], next: any[], cloudNow: any[]): any[] {
  const nextIds = new Set(next.map(rowId));
  const deleted = new Set((seen || []).map(rowId).filter((id) => !nextIds.has(id)));

  const extras = cloudNow.filter((r, i) => {
    const id = rowId(r, i);
    return !nextIds.has(id) && !deleted.has(id);
  });

  return extras.length ? [...next, ...extras] : next;
}
