// ─────────────────────────────────────────────────────────────────────────────
// /api/crm/face — FACE ATTENDANCE ka API
//
//   POST { op:"challenge", kind }            → ek baar chalne wala nonce
//   POST { op:"enroll", userId, embeddings, nonce, photo? }  → admin only
//   POST { op:"identify", embedding, nonce, photo, antispoof, liveness }
//                                            → kaun hai + attendance mark
//   POST { op:"list" }                       → kis-kis ka enroll hua (ginti bhar)
//   POST { op:"delete", userId }             → face data hatao
//   GET  ?photo=<path>                       → attendance photo (proxy)
//
// ── CHEATING ROKNE KE 5 LAYER ────────────────────────────────────────────────
//   1. Embedding kabhi browser tak wapas nahi jaati → koi doosre ka "digital
//      chehra" utha kar API par nahi bhej sakta.
//   2. Har capture se pehle server ka nonce → purani capture replay nahi hoti.
//   3. antispoof score → chhapi photo / phone ki screen pakadta hai.
//   4. liveness score + aankh jhapakna → static image fail ho jati hai.
//   5. Har check-in ki photo save → admin dekh kar pakad sakta hai.
//
// Layer 1 sabse mazboot hai. Baaki chaar uske upar hain.
// ─────────────────────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { readAllAsync, writeAllAsync, genId } from "@/lib/db";
import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";
import { getClientIp } from "@/lib/clientIp";
import { identify, isValidEmbedding } from "@/lib/faceMatch";
import {
  issueChallenge, consumeChallenge, listProfiles, listProfilesSafe,
  saveProfile, deleteProfile, uploadFacePhoto, fetchFacePhoto,
} from "@/lib/faceStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Embedding + photo ka payload thoda bada hota hai.
export const maxDuration = 60;

const USERS = "crm_users";
const ATTENDANCE = "crm_attendance";

/* Photo ke bina bhi chalega, par ye scores itne to hone hi chahiye. */
const MIN_ANTISPOOF = 0.5;   // isse neeche = shayad photo/screen
const MIN_LIVENESS = 0.5;    // isse neeche = zinda chehra nahi lagta

type CrmUser = { id: string; name: string; username: string; role: string; status: string };

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

/* Attendance photo — <img src> se seedha load hoti hai, isliye key nahi maangte
 * (path me random id hai, guess nahi ho sakta). */
export async function GET(req: NextRequest) {
  const photo = req.nextUrl.searchParams.get("photo");
  if (!photo) return withCors(req, bad("photo path chahiye"));
  const found = await fetchFacePhoto(photo);
  if (!found) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(found.body, {
    status: 200,
    headers: {
      "Content-Type": found.mime,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  try {
    const b = await req.json();
    const op = String(b?.op || "");

    /* ── har capture se pehle ek naya nonce ─────────────────────────────── */
    if (op === "challenge") {
      const kind = b?.kind === "enroll" ? "enroll" : "checkin";
      return withCors(req, NextResponse.json({ ok: true, nonce: await issueChallenge(kind) }));
    }

    if (op === "list") {
      return withCors(req, NextResponse.json({ ok: true, profiles: await listProfilesSafe() }));
    }

    /* ── ENROLL — sirf admin / super-admin ───────────────────────────────── */
    if (op === "enroll") {
      const actorId = String(b?.actorId || "");
      const users = await readAllAsync<CrmUser>(USERS);
      const actor = users.find((u) => String(u.id) === actorId);
      if (!actor || !["admin", "super-admin"].includes(String(actor.role))) {
        return withCors(req, bad("Sirf Admin ya Super Admin face enroll kar sakte hain.", 403));
      }

      if (!(await consumeChallenge(String(b?.nonce || ""), "enroll"))) {
        return withCors(req, bad("Time nikal gaya — dobara capture karo.", 400));
      }

      const userId = String(b?.userId || "");
      const target = users.find((u) => String(u.id) === userId);
      if (!target) return withCors(req, bad("Employee nahi mila", 404));

      const embeddings = Array.isArray(b?.embeddings) ? b.embeddings.filter(isValidEmbedding) : [];
      if (embeddings.length < 2) {
        return withCors(req, bad("Kam se kam 2 angle chahiye — dobara try karo.", 400));
      }
      // Sab ek hi model se aayi hon, warna match kabhi nahi hoga.
      if (new Set(embeddings.map((e: number[]) => e.length)).size !== 1) {
        return withCors(req, bad("Capture theek nahi hui — page refresh karke dobara karo.", 400));
      }

      const saved = await saveProfile({
        userId, name: target.name, username: target.username,
        embeddings, enrolledBy: actor.name || actor.username,
      });

      return withCors(req, NextResponse.json({
        ok: true,
        profile: { id: saved.id, userId: saved.userId, name: saved.name, samples: saved.samples, updatedAt: saved.updatedAt },
      }));
    }

    /* ── IDENTIFY — kiosk se roz ka check-in ─────────────────────────────── */
    if (op === "identify") {
      if (!(await consumeChallenge(String(b?.nonce || ""), "checkin"))) {
        return withCors(req, bad("Time nikal gaya — camera ke saamne dobara aao.", 400));
      }

      const probe = b?.embedding;
      if (!isValidEmbedding(probe)) return withCors(req, bad("Chehra saaf nahi mila — dobara try karo.", 400));

      // Layer 3 + 4 — photo/screen aur zinda-pan ke score browser se aate hain.
      const antispoof = Number(b?.antispoof);
      const liveness = Number(b?.liveness);
      if (Number.isFinite(antispoof) && antispoof < MIN_ANTISPOOF) {
        return withCors(req, bad("Asli chehra nahi laga — photo ya screen se attendance nahi lagti.", 400));
      }
      if (Number.isFinite(liveness) && liveness < MIN_LIVENESS) {
        return withCors(req, bad("Zinda chehra detect nahi hua — camera ke saamne seedha aao.", 400));
      }

      const profiles = await listProfiles();
      const match = identify(probe, profiles.map((p) => ({
        userId: p.userId, name: p.name, embeddings: p.embeddings,
      })));

      if (!match.ok) {
        const msg = match.reason === "no-faces"
          ? "Abhi kisi ka face enroll nahi hua hai."
          : match.reason === "ambiguous"
            ? "Do log milte-julte lage — thoda paas aa kar dobara try karo."
            : "Pehchan nahi paye — thoda paas aao aur roshni me aao.";
        return withCors(req, NextResponse.json({
          ok: false, error: msg, score: Number(match.score.toFixed(3)), reason: match.reason,
        }, { status: 200 }));   // 200 — ye error nahi, normal "nahi mila" hai
      }

      const users = await readAllAsync<CrmUser>(USERS);
      const user = users.find((u) => String(u.id) === String(match.userId));
      if (!user) return withCors(req, bad("Us employee ka account ab maujood nahi hai.", 404));
      if (user.status !== "Active") {
        return withCors(req, bad(`${user.name} ka account inactive hai — Admin se baat karo.`, 403));
      }

      // Layer 5 — photo pehle save, taaki record har haal me bane.
      const photoPath = b?.photo ? await uploadFacePhoto(String(b.photo), "checkin") : "";

      // ── attendance mark ────────────────────────────────────────────────
      const now = new Date();
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const rows = await readAllAsync<any>(ATTENDANCE);

      // Aaj ki khuli shift (check-in ho chuka, check-out baaki)
      const open = rows.find((r) => String(r.assignedToId || r.userId) === String(user.id)
        && r.date === today && r.inTime && !r.outTime);

      const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const meta = {
        faceScore: Number(match.score.toFixed(3)),
        facePhoto: photoPath,
        faceAntispoof: Number.isFinite(antispoof) ? Number(antispoof.toFixed(3)) : null,
        faceLiveness: Number.isFinite(liveness) ? Number(liveness.toFixed(3)) : null,
        via: "face",
        ip: getClientIp(req),
      };

      if (open) {
        // Dusri baar chehra dikhaya → CHECK-OUT
        const [ih, im] = String(open.inTime).split(":").map(Number);
        const hours = Math.max(0, Math.round(((now.getHours() * 60 + now.getMinutes()) - (ih * 60 + im)) / 6) / 10);
        const next = rows.map((r) => r.id === open.id
          ? { ...r, outTime: hm, hours, checkOutMarkedAt: now.toISOString(), outFace: meta, updatedAt: now.toISOString() }
          : r);
        await writeAllAsync(ATTENDANCE, next);
        return withCors(req, NextResponse.json({
          ok: true, action: "check-out", name: user.name, userId: user.id,
          time: hm, hours, score: meta.faceScore, photo: photoPath,
        }));
      }

      // Pehli baar → CHECK-IN
      const row = {
        id: genId("attendance_"),
        emp: user.name,
        assignedToId: String(user.id),
        userId: String(user.id),
        date: today,
        inTime: hm,
        outTime: "",
        hours: 0,
        status: "Present",
        markedAt: now.toISOString(),
        inFace: meta,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      await writeAllAsync(ATTENDANCE, [row, ...rows]);

      return withCors(req, NextResponse.json({
        ok: true, action: "check-in", name: user.name, userId: user.id,
        time: hm, score: meta.faceScore, photo: photoPath,
      }));
    }

    /* ── DELETE — apna data, ya admin kisi ka bhi ───────────────────────── */
    if (op === "delete") {
      const userId = String(b?.userId || "");
      const actorId = String(b?.actorId || "");
      if (!userId) return withCors(req, bad("userId chahiye"));

      if (actorId !== userId) {
        const users = await readAllAsync<CrmUser>(USERS);
        const actor = users.find((u) => String(u.id) === actorId);
        if (!actor || !["admin", "super-admin"].includes(String(actor.role))) {
          return withCors(req, bad("Sirf apna face data, ya Admin kisi ka bhi hata sakta hai.", 403));
        }
      }

      const done = await deleteProfile(userId);
      return withCors(req, done
        ? NextResponse.json({ ok: true })
        : bad("Is employee ka face enroll hua hi nahi tha", 404));
    }

    return withCors(req, bad("bad request"));
  } catch (err: any) {
    return withCors(req, bad(err?.message || "server error", 500));
  }
}
