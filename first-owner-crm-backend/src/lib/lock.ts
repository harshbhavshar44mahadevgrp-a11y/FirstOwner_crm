// In-process lock per key: serialises read→modify→write sections for the same
// person/collection so a double click (two requests in the same lambda) cannot
// create two shifts, two attendance rows or two salary cuts.
// ponytail: per-instance only; two warm lambdas can still race — the
// "one per person per day" dedupe after the write covers that case.
const chains = new Map<string, Promise<unknown>>();

export async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(key) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  chains.set(key, prev.then(() => gate));
  try {
    await prev.catch(() => {});
    return await fn();
  } finally {
    release();
    if (chains.get(key) === gate) chains.delete(key);
  }
}
