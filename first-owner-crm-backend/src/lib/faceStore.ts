// ─────────────────────────────────────────────────────────────────────────────
// faceStore.ts — face profiles + attendance photos  (SERVER ONLY)
//
// PHOTOS SUPABASE STORAGE ME JAATI HAIN, disk par nahi.
// Vercel par `uploads/` folder har request ke baad gayab ho jata hai, isliye
// attendance ki photo wahan rakhi to audit trail agle din khali milta. Supabase
// wahi jagah hai jahan db.ts pehle se data rakhta hai — wo permanent hai.
//
// Face embedding = numbers ki list. Usse chehra wapas nahi banta, par phir bhi
// ye biometric data hai (DPDP Act 2023 me "sensitive personal data"), isliye:
//   • employee ki consent ke bina enroll nahi hota
//   • delete karne par embedding AUR photos dono jaati hain
//   • embedding kabhi browser tak wapas nahi bheji jaati
// ─────────────────────────────────────────────────────────────────────────────
import { readAllAsync, writeAllAsync, genId } from "./db";

const PROFILE_COL = "crm_face_profiles";
const CHALLENGE_COL = "crm_face_challenges";

/* Supabase — wahi project jo db.ts use karta hai. */
// Sirf env se — purani hardcoded key rotate ho chuki hai (db.ts me note).
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "";
const PHOTO_BUCKET = "crm-faces";

/** Capture ke baad itni der me submit ho jana chahiye. */
const CHALLENGE_TTL_MS = 60 * 1000;

export type FaceProfile = {
  id: string;
  userId: string;
  name: string;
  username?: string;
  embeddings: number[][];      // har angle ka ek
  samples: number;
  consentAt: string;           // employee ne kab haan kaha
  enrolledBy: string;
  createdAt: string;
  updatedAt: string;
};

export type FaceChallenge = {
  id: string;
  nonce: string;
  kind: "enroll" | "checkin";
  expiresAt: string;
};

/* ── challenge — purani capture dobara na chalayi ja sake ─────────────────── */

const aliveChallenges = (rows: FaceChallenge[], now = Date.now()) =>
  (rows || []).filter((c) => c?.expiresAt && new Date(c.expiresAt).getTime() > now);

export async function issueChallenge(kind: "enroll" | "checkin"): Promise<string> {
  const nonce = genId("fc_") + genId("");
  const rows = aliveChallenges(await readAllAsync<FaceChallenge>(CHALLENGE_COL));
  rows.unshift({
    id: genId("chal_"),
    nonce,
    kind,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS).toISOString(),
  });
  await writeAllAsync(CHALLENGE_COL, rows.slice(0, 200));
  return nonce;
}

/** Nonce nikal kar TURANT hata deta hai — ek challenge sirf ek baar. */
export async function consumeChallenge(nonce: string, kind: "enroll" | "checkin"): Promise<boolean> {
  const n = String(nonce || "").trim();
  if (!n) return false;
  const rows = aliveChallenges(await readAllAsync<FaceChallenge>(CHALLENGE_COL));
  const found = rows.find((c) => c.nonce === n && c.kind === kind);
  if (!found) return false;
  await writeAllAsync(CHALLENGE_COL, rows.filter((c) => c.id !== found.id), rows);
  return true;
}

/* ── profiles ─────────────────────────────────────────────────────────────── */

export async function listProfiles(): Promise<FaceProfile[]> {
  return readAllAsync<FaceProfile>(PROFILE_COL);
}

/** UI ke liye — embedding KABHI bahar nahi jaati, sirf ginti. */
export async function listProfilesSafe() {
  const rows = await listProfiles();
  return rows.map(({ embeddings, ...rest }) => ({ ...rest, samples: embeddings?.length || 0 }));
}

export async function saveProfile(input: {
  userId: string; name: string; username?: string;
  embeddings: number[][]; enrolledBy: string;
}): Promise<FaceProfile> {
  const rows = await listProfiles();
  const now = new Date().toISOString();
  const existing = rows.find((p) => String(p.userId) === String(input.userId));

  const row: FaceProfile = {
    id: existing?.id || genId("face_"),
    userId: String(input.userId),
    name: input.name,
    username: input.username || "",
    embeddings: input.embeddings,
    samples: input.embeddings.length,
    consentAt: existing?.consentAt || now,
    enrolledBy: input.enrolledBy || "",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await writeAllAsync(PROFILE_COL, [row, ...rows.filter((p) => p.id !== row.id)]);
  return row;
}

export async function deleteProfile(userId: string): Promise<boolean> {
  const rows = await listProfiles();
  const next = rows.filter((p) => String(p.userId) !== String(userId));
  if (next.length === rows.length) return false;
  await writeAllAsync(PROFILE_COL, next, rows);
  return true;
}

/* ── photos — Supabase Storage ────────────────────────────────────────────── */

const dataUrlToBuffer = (dataUrl: string): { buf: Buffer; mime: string } | null => {
  const m = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || "").trim());
  if (!m) return null;
  const buf = Buffer.from(m[2], "base64");
  // ~2MB se badi photo attendance ke liye bekaar hai — browser pehle hi chhoti bhejta hai.
  if (!buf.length || buf.length > 2 * 1024 * 1024) return null;
  return { buf, mime: m[1] };
};

/**
 * Photo Supabase par rakho, uska path wapas do.
 * Fail ho jaye to throw nahi karte — attendance photo ke bina bhi lagni chahiye.
 */
export async function uploadFacePhoto(dataUrl: string, prefix = "checkin"): Promise<string> {
  const parsed = dataUrlToBuffer(dataUrl);
  if (!parsed) return "";

  const ext = parsed.mime === "image/png" ? "png" : parsed.mime === "image/webp" ? "webp" : "jpg";
  const day = new Date().toISOString().slice(0, 10);
  const path = `${prefix}/${day}/${genId("")}.${ext}`;

  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${PHOTO_BUCKET}/${path}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": parsed.mime,
        "x-upsert": "true",
      },
      body: new Uint8Array(parsed.buf),
    });
    if (!res.ok) {
      console.error("uploadFacePhoto failed:", res.status, await res.text().catch(() => ""));
      return "";
    }
    return path;
  } catch (e) {
    console.error("uploadFacePhoto error:", e);
    return "";
  }
}

/**
 * Photo wapas padho (proxy route ke liye).
 * Bucket public banane ki zarurat nahi — server hi apni key se laata hai.
 */
export async function fetchFacePhoto(path: string): Promise<{ body: ArrayBuffer; mime: string } | null> {
  const clean = String(path || "").replace(/^\/+/, "");
  // Path traversal band — sirf hamare banaye hue prefix chalenge.
  if (!clean || clean.includes("..") || !/^(checkin|enroll)\//.test(clean)) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${PHOTO_BUCKET}/${clean}`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return { body: await res.arrayBuffer(), mime: res.headers.get("content-type") || "image/jpeg" };
  } catch {
    return null;
  }
}
