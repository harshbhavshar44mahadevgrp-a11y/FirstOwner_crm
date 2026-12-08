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
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";
import { getClientIp } from "@/lib/clientIp";
import { identify, isValidEmbedding, MATCH_THRESHOLD, MATCH_MARGIN } from "@/lib/faceMatch";
import { applyLateCut, LATE_CUT_REASON, earlyCutFor, baseSalaryOf, EARLY_CUT_REASON } from "@/lib/salaryCut";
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

/* Late aane ka rule — wahi jo manual Check-In par lagta hai (employeeRules.js).
 * Face se aane par bhi lagna zaroori hai, warna log cut se bachne ke liye camera
 * hi use karne lagenge. */
const CUTOFF_LATE = 10 * 60 + 10;      // 10:10 — iske baad late
const CUTOFF_HALFDAY = 10 * 60 + 10;   // 10:10 — iske baad seedha Half Day

/* Office ka timezone. Vercel UTC par chalta hai, isliye server ke apne ghante
 * se 10:10 kabhi match nahi hota — dailyTaskRules.ts me bhi yahi dikkat thi. */
const TZ = process.env.CRM_TIMEZONE || "Asia/Kolkata";

/** Abhi ka office time — { hm: "10:04", minutes: 604, date: "2026-08-07" } */
function officeNow() {
  const d = new Date();
  try {
    const p = new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(d);
    const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
    const hh = g("hour") === "24" ? "00" : g("hour");
    return {
      hm: `${hh}:${g("minute")}`,
      minutes: Number(hh) * 60 + Number(g("minute")),
      date: `${g("year")}-${g("month")}-${g("day")}`,
    };
  } catch {
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return {
      hm: `${hh}:${mm}`,
      minutes: d.getHours() * 60 + d.getMinutes(),
      date: new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
    };
  }
}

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
  if (!photo) return withCors(req, bad("Photo path is required"));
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
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, bad("Please log in again.", 401));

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
        return withCors(req, bad("Only Admin or Super Admin can enroll faces.", 403));
      }

      if (!(await consumeChallenge(String(b?.nonce || ""), "enroll"))) {
        return withCors(req, bad("Time expired — please capture again.", 400));
      }

      const userId = String(b?.userId || "");
      const target = users.find((u) => String(u.id) === userId);
      if (!target) return withCors(req, bad("Employee not found", 404));

      const embeddings = Array.isArray(b?.embeddings) ? b.embeddings.filter(isValidEmbedding) : [];
      if (embeddings.length < 2) {
        return withCors(req, bad("At least 2 angles are required — please try again.", 400));
      }
      // Sab ek hi model se aayi hon, warna match kabhi nahi hoga.
      if (new Set(embeddings.map((e: number[]) => e.length)).size !== 1) {
        return withCors(req, bad("Capture failed — refresh the page and try again.", 400));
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
        return withCors(req, bad("Time expired — please face the camera again.", 400));
      }

      const probe = b?.embedding;
      if (!isValidEmbedding(probe)) return withCors(req, bad("Face not clearly detected — please try again.", 400));

      // Layer 3 + 4 — photo/screen aur zinda-pan ke score browser se aate hain.
      const antispoof = Number(b?.antispoof);
      const liveness = Number(b?.liveness);
      if (Number.isFinite(antispoof) && antispoof < MIN_ANTISPOOF) {
        return withCors(req, bad("Not a real face — attendance cannot be marked from a photo or screen.", 400));
      }
      if (Number.isFinite(liveness) && liveness < MIN_LIVENESS) {
        return withCors(req, bad("Live face not detected — please look straight at the camera.", 400));
      }

      const profiles = await listProfiles();
      const match = identify(probe, profiles.map((p) => ({
        userId: p.userId, name: p.name, embeddings: p.embeddings,
      })));

      if (!match.ok) {
        const msg = match.reason === "no-faces"
          ? "No faces have been enrolled yet."
          : match.reason === "ambiguous"
            ? "Matched two similar people — move a little closer and try again."
            : "Could not recognize you — move closer and into better light.";
        // Score bhi bhejte hain: bina iske "kitna kam pada" ka andaza hi nahi
        // lagta aur threshold sirf tuk-ke se set karni padti.
        return withCors(req, NextResponse.json({
          ok: false, error: msg, reason: match.reason,
          score: Number(match.score.toFixed(3)),
          runnerUp: Number(match.runnerUp.toFixed(3)),
          threshold: MATCH_THRESHOLD,
          margin: MATCH_MARGIN,
        }, { status: 200 }));   // 200 — ye error nahi, normal "nahi mila" hai
      }

      const users = await readAllAsync<CrmUser>(USERS);
      const user = users.find((u) => String(u.id) === String(match.userId));
      if (!user) return withCors(req, bad("This employee's account no longer exists.", 404));
      if (user.status !== "Active") {
        return withCors(req, bad(`${user.name}'s account is inactive — please contact Admin.`, 403));
      }

      // Layer 5 — photo pehle save, taaki record har haal me bane.
      const photoPath = b?.photo ? await uploadFacePhoto(String(b.photo), "checkin") : "";

      // ── attendance mark ────────────────────────────────────────────────
      // Time SERVER ka hai (office timezone me) — laptop ka clock badal kar
      // koi late ko on-time nahi bana sakta.
      const now = new Date();
      const office = officeNow();
      const today = office.date;
      const hm = office.hm;
      const rows = await readAllAsync<any>(ATTENDANCE);

      // Aaj ki khuli shift (check-in ho chuka, check-out baaki)
      const open = rows.find((r) => String(r.assignedToId || r.userId) === String(user.id)
        && r.date === today && r.inTime && !r.outTime);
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
        const hours = Math.max(0, Math.round((office.minutes - (ih * 60 + im)) / 6) / 10);
        const next = rows.map((r) => r.id === open.id
          ? { ...r, outTime: hm, hours, checkOutMarkedAt: now.toISOString(), outFace: meta, updatedAt: now.toISOString() }
          : r);
        await writeAllAsync(ATTENDANCE, next);
        // 6 PM se pehle gaya → utne minute ki salary cut
        try {
          const base = await baseSalaryOf(user.name, user.username);
          const amt = earlyCutFor(office.minutes, base, Number(open.salaryCut) || 0);
          if (amt > 0) await applyLateCut({ name: user.name, username: user.username, minutes: office.minutes, date: today, amount: amt, reason: EARLY_CUT_REASON });
        } catch (e) { console.error("face check-out: early cut fail", e); }
        return withCors(req, NextResponse.json({
          ok: true, action: "check-out", name: user.name, userId: user.id,
          time: hm, hours, score: meta.faceScore, photo: photoPath,
        }));
      }

      // Pehli baar → CHECK-IN
      // Wahi late rule jo manual Check-In par lagta hai — warna log cut se
      // bachne ke liye sirf camera use karne lagte.
      const lateIn = office.minutes > CUTOFF_LATE;
      const halfDay = office.minutes > CUTOFF_HALFDAY;

      // Salary cut — 10:10 ke baad ₹200, 10:20 ke baad (salary/30)/2.
      // Naya cut hamesha bache hue paise me se katta hai (cumulative).
      // Fail ho jaye to bhi attendance rukni nahi chahiye.
      let cut: Awaited<ReturnType<typeof applyLateCut>> | null = null;
      if (lateIn) {
        try {
          cut = await applyLateCut({
            name: user.name, username: user.username,
            minutes: office.minutes, date: today,
          });
        } catch (e) {
          console.error("face check-in: salary cut fail", e);
        }
      }

      const row = {
        id: genId("attendance_"),
        emp: user.name,                      // <- isi field se employee ko apni attendance dikhti hai
        assignedToId: String(user.id),
        userId: String(user.id),
        date: today,
        inTime: hm,
        outTime: "",
        hours: 0,
        status: halfDay ? "Half Day" : "Present",
        lateIn,
        autoHalfDay: halfDay,
        salaryCut: cut?.applied ? cut.amount : 0,
        cutReason: cut?.applied ? LATE_CUT_REASON : "",
        markedAt: now.toISOString(),
        inFace: meta,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      await writeAllAsync(ATTENDANCE, [row, ...rows]);

      return withCors(req, NextResponse.json({
        ok: true, action: "check-in", name: user.name, userId: user.id,
        time: hm, score: meta.faceScore, photo: photoPath,
        lateIn, status: row.status,
        // Kiosk screen par dikhane ke liye — kitna kata aur ab kitna bacha
        cut: cut?.applied ? cut.amount : 0,
        netSalary: cut?.netSalary ?? null,
        alreadyCut: cut?.reason === "already-cut-today",
      }));
    }

    /* ── DELETE — apna data, ya admin kisi ka bhi ───────────────────────── */
    if (op === "delete") {
      const userId = String(b?.userId || "");
      const actorId = String(b?.actorId || "");
      if (!userId) return withCors(req, bad("userId is required"));

      if (actorId !== userId) {
        const users = await readAllAsync<CrmUser>(USERS);
        const actor = users.find((u) => String(u.id) === actorId);
        if (!actor || !["admin", "super-admin"].includes(String(actor.role))) {
          return withCors(req, bad("You can remove only your own face data; Admin can remove anyone's.", 403));
        }
      }

      const done = await deleteProfile(userId);
      return withCors(req, done
        ? NextResponse.json({ ok: true })
        : bad("This employee's face was never enrolled", 404));
    }

    return withCors(req, bad("bad request"));
  } catch (err: any) {
    return withCors(req, bad(err?.message || "server error", 500));
  }
}
