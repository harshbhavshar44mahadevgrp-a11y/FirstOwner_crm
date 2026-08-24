// ─────────────────────────────────────────────────────────────────────────────
// faceMatch.ts — chehra milane ka hisaab  (SERVER ONLY)
//
// Ye jaan-boojh kar SERVER par hai, browser me nahi. Agar matching browser me
// hoti to sabke chehre ka data har employee ke laptop par bhejna padta — matlab
// koi bhi doosre ka "digital chehra" utha kar API par bhej sakta tha.
// Server par rehne se embedding kabhi bahar jaata hi nahi.
//
// Yahan koi AI nahi hai — sirf ganit. Chehre ko numbers ki ek lambi list
// (embedding) me badalne ka kaam browser karta hai; yahan bas do liston ka
// kitna milaan hai wo naapte hain.
// ─────────────────────────────────────────────────────────────────────────────

/* Itna milaan zaroori hai, warna "pehchana nahi".
 *
 * Pehle yahan 0.92 tha, par wo RAW COSINE ka number tha — aur cosine ka paimana
 * human ke similarity se bilkul alag hai. Usse ek hi banda dusri baar aane par
 * reject ho jaata tha. Ab neeche wala humanSimilarity() use hota hai, jo human
 * library ka apna formula hai, aur threshold usi paimane par hai.
 *
 * Office ki roshni ke hisaab se badalna ho to bina deploy kiye .env se:
 *   FACE_MATCH_THRESHOLD=0.55
 */
export const MATCH_THRESHOLD = Number(process.env.FACE_MATCH_THRESHOLD) || 0.55;

/**
 * Best match ko doosre-best se itna aage hona chahiye.
 *
 * Sirf threshold kaafi nahi hota: bhai-behen ya milte-julte chehre dono 0.93 pe
 * aa sakte hain, aur system galat bande ki attendance laga deta. Ye margin
 * kehta hai "pehla wala saaf taur par aage ho, warna kuch mat karo".
 */
export const MATCH_MARGIN = Number(process.env.FACE_MATCH_MARGIN) || 0.06;

export type FaceCandidate = {
  userId: string;
  name: string;
  embeddings: number[][];      // ek bande ke kai angle
};

export type MatchResult =
  | { ok: true; userId: string; name: string; score: number; runnerUp: number }
  | { ok: false; reason: "no-faces" | "low-score" | "ambiguous"; score: number; runnerUp: number };

/* ── human ka apna formula ────────────────────────────────────────────────────
 *
 * @vladmandic/human embeddings ke liye cosine ka koi matlab nahi banta — library
 * khud Euclidean distance ko ek range me normalize karke "similarity" deti hai.
 * Wahi hisaab yahan copy kiya hai (human/dist se), taaki server ka score wahi
 * ho jo human khud batata, aur threshold ek hi paimane par rahe.
 *
 *   distance   = 25 × Σ(a−b)²
 *   similarity = (1 − √distance/100 − 0.2) / 0.6   → 0..1 me kaid
 */
const ORDER = 2;
const MULTIPLIER = 25;
const NORM_MIN = 0.2;
const NORM_MAX = 0.8;

export function humanDistance(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) {
    return Number.MAX_SAFE_INTEGER;
  }
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = (Number(a[i]) || 0) - (Number(b[i]) || 0);
    sum += diff * diff;
  }
  return Math.round(100 * MULTIPLIER * sum) / 100;
}

export function humanSimilarity(a: number[], b: number[]): number {
  const dist = humanDistance(a, b);
  if (dist === 0) return 1;
  if (dist === Number.MAX_SAFE_INTEGER) return 0;
  const root = ORDER === 2 ? Math.sqrt(dist) : dist ** (1 / ORDER);
  const norm = (1 - root / 100 - NORM_MIN) / (NORM_MAX - NORM_MIN);
  return Math.round(100 * Math.max(0, Math.min(1, norm))) / 100;
}

/** Ek bande ka score = uske saare angles me se sabse achha milaan. */
export function scoreCandidate(probe: number[], c: FaceCandidate): number {
  let best = 0;
  for (const e of c.embeddings || []) {
    const s = humanSimilarity(probe, e);
    if (s > best) best = s;
  }
  return best;
}

/**
 * Saare enrolled logon me se sabse milta chehra dhoondo.
 * Dono shart puri hon tabhi "pehchana" — warna saaf mana kar do.
 */
export function identify(
  probe: number[],
  candidates: FaceCandidate[],
  opts: { threshold?: number; margin?: number } = {},
): MatchResult {
  const threshold = opts.threshold ?? MATCH_THRESHOLD;
  const margin = opts.margin ?? MATCH_MARGIN;

  const scored = (candidates || [])
    .map((c) => ({ c, score: scoreCandidate(probe, c) }))
    .sort((x, y) => y.score - x.score);

  if (!scored.length) return { ok: false, reason: "no-faces", score: 0, runnerUp: 0 };

  const top = scored[0];
  const runnerUp = scored[1]?.score ?? 0;

  if (top.score < threshold) {
    return { ok: false, reason: "low-score", score: top.score, runnerUp };
  }
  if (scored.length > 1 && top.score - runnerUp < margin) {
    return { ok: false, reason: "ambiguous", score: top.score, runnerUp };
  }
  return { ok: true, userId: top.c.userId, name: top.c.name, score: top.score, runnerUp };
}

/** Browser se aayi list bharosemand hai ya nahi (kachra / bahut lambi na ho). */
export function isValidEmbedding(v: unknown): v is number[] {
  return Array.isArray(v)
    && v.length >= 64 && v.length <= 4096
    && v.every((n) => typeof n === "number" && Number.isFinite(n));
}
