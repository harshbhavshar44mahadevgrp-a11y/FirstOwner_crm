// ─────────────────────────────────────────────────────────────────────────────
// teamProfiles.ts — employee/team member profiles shown on /team. SERVER ONLY.
//
// Flow (mirrors the blog approval flow in blogStore.ts):
//   employee fills their profile in the CRM  → status "pending"
//   super-admin approves in the CRM          → status "approved" → LIVE on /team
//   super-admin rejects / deletes            → never public
//
// Each approved profile gets its own SEO page at /team/<slug>, which is the
// link an employee can share on Instagram/LinkedIn.
//   ⚠️ Never import from a client component (uses db.ts / node:fs).
// ─────────────────────────────────────────────────────────────────────────────
import { readAll, writeAll, genId } from "./db";

export type ProfileStatus = "pending" | "approved" | "rejected";

export type ExperienceItem = { title: string; org?: string; from?: string; to?: string; desc?: string };
export type EducationItem = { degree: string; school?: string; year?: string };
export type SocialLinks = {
  instagram?: string; linkedin?: string; facebook?: string;
  youtube?: string; twitter?: string; website?: string;
};

export type TeamProfile = {
  id: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  status: ProfileStatus;

  authorId?: string | number;   // CRM user id — one profile per user
  authorName?: string;

  // Public content
  name: string;
  role: string;                 // "Full Stack Developer", "Founder", …
  group: "management" | "team"; // which section of /team they appear in
  department?: string;
  city?: string;
  photo?: string;               // /uploads/xxx.jpg
  cover?: string;
  tagline?: string;             // one-line headline
  bio?: string;                 // short intro (used as meta description)
  about?: string;               // longer story
  expYears?: number;
  joinedYear?: string;
  experience?: ExperienceItem[];
  education?: EducationItem[];
  skills?: string[];
  certifications?: string[];
  achievements?: string[];
  languages?: string[];
  specialities?: string[];
  quote?: string;

  // Contact — only published when the member ticks showContact
  showContact?: boolean;
  email?: string;
  phone?: string;
  whatsapp?: string;
  social?: SocialLinks;

  // Review trail
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
};

const COL = "team_profiles";
const readRows = () => readAll<TeamProfile>(COL);

// ── slug ─────────────────────────────────────────────────────────────────────
function makeSlug(name: string, selfId?: string): string {
  const base =
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "member";
  const taken = new Set(readRows().filter((p) => p.id !== selfId).map((p) => p.slug));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

// ── sanitise (never trust the CRM payload shape) ─────────────────────────────
const str = (v: unknown, max = 400) => String(v ?? "").trim().slice(0, max);
const list = (v: unknown, max = 20, len = 160) =>
  Array.isArray(v) ? v.map((x) => str(x, len)).filter(Boolean).slice(0, max) : undefined;

function cleanExperience(v: unknown): ExperienceItem[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v
    .map((e: any) => ({
      title: str(e?.title, 120),
      org: str(e?.org, 120) || undefined,
      from: str(e?.from, 20) || undefined,
      to: str(e?.to, 20) || undefined,
      desc: str(e?.desc, 600) || undefined,
    }))
    .filter((e) => e.title)
    .slice(0, 12);
}

function cleanEducation(v: unknown): EducationItem[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v
    .map((e: any) => ({
      degree: str(e?.degree, 140),
      school: str(e?.school, 140) || undefined,
      year: str(e?.year, 20) || undefined,
    }))
    .filter((e) => e.degree)
    .slice(0, 10);
}

const SOCIAL_KEYS: (keyof SocialLinks)[] = ["instagram", "linkedin", "facebook", "youtube", "twitter", "website"];
function cleanSocial(v: unknown): SocialLinks | undefined {
  if (!v || typeof v !== "object") return undefined;
  const out: SocialLinks = {};
  for (const k of SOCIAL_KEYS) {
    let url = str((v as any)[k], 300);
    if (!url) continue;
    if (!/^https?:\/\//i.test(url)) url = `https://${url.replace(/^\/+/, "")}`;
    out[k] = url;
  }
  return Object.keys(out).length ? out : undefined;
}

// Build the stored shape from CRM input. Review fields are set separately.
function normalise(input: any, base?: TeamProfile): Omit<TeamProfile, "id" | "createdAt" | "status"> {
  const name = str(input?.name, 90) || base?.name || "Team member";
  return {
    slug: base?.slug && base.name === name ? base.slug : makeSlug(name, base?.id),
    updatedAt: new Date().toISOString(),
    authorId: input?.authorId ?? base?.authorId,
    authorName: str(input?.authorName, 90) || base?.authorName,
    name,
    role: str(input?.role, 90) || "Team Member",
    group: input?.group === "management" ? "management" : "team",
    department: str(input?.department, 90) || undefined,
    city: str(input?.city, 90) || undefined,
    photo: str(input?.photo, 500) || undefined,
    cover: str(input?.cover, 500) || undefined,
    tagline: str(input?.tagline, 160) || undefined,
    bio: str(input?.bio, 400) || undefined,
    about: str(input?.about, 4000) || undefined,
    expYears: Number.isFinite(Number(input?.expYears)) && Number(input?.expYears) >= 0
      ? Math.min(60, Math.round(Number(input.expYears))) : undefined,
    joinedYear: str(input?.joinedYear, 10) || undefined,
    experience: cleanExperience(input?.experience),
    education: cleanEducation(input?.education),
    skills: list(input?.skills, 20, 60),
    certifications: list(input?.certifications, 15, 140),
    achievements: list(input?.achievements, 15, 240),
    languages: list(input?.languages, 10, 40),
    specialities: list(input?.specialities, 12, 80),
    quote: str(input?.quote, 300) || undefined,
    showContact: !!input?.showContact,
    email: str(input?.email, 140) || undefined,
    phone: str(input?.phone, 30) || undefined,
    whatsapp: str(input?.whatsapp, 30) || undefined,
    social: cleanSocial(input?.social),
  };
}

// ── public reads ─────────────────────────────────────────────────────────────
const isLive = (p: TeamProfile) => p.status === "approved";

// Strip private contact details unless the member chose to publish them.
export function toPublic(p: TeamProfile): TeamProfile {
  if (p.showContact) return p;
  const { email, phone, whatsapp, ...rest } = p;
  return rest as TeamProfile;
}

export function getPublicProfiles(): TeamProfile[] {
  return readRows()
    .filter(isLive)
    .sort((a, b) => {
      if (a.group !== b.group) return a.group === "management" ? -1 : 1;
      return (a.createdAt || "") < (b.createdAt || "") ? -1 : 1;
    })
    .map(toPublic);
}

export function getPublicProfileBySlug(slug: string): TeamProfile | undefined {
  const p = readRows().find((x) => x.slug === slug && isLive(x));
  return p ? toPublic(p) : undefined;
}

// Used by the blog to link an article's author to their profile page.
export function findProfileByName(name: string): TeamProfile | undefined {
  const n = String(name || "").trim().toLowerCase();
  if (!n) return undefined;
  const p = readRows().find((x) => isLive(x) && x.name.trim().toLowerCase() === n);
  return p ? toPublic(p) : undefined;
}

// ── CRM reads/writes ─────────────────────────────────────────────────────────
export function getCrmProfiles(opts: { status?: ProfileStatus; authorId?: string | number } = {}): TeamProfile[] {
  let rows = readRows();
  if (opts.status) rows = rows.filter((p) => p.status === opts.status);
  if (opts.authorId !== undefined && opts.authorId !== "") {
    rows = rows.filter((p) => String(p.authorId ?? "") === String(opts.authorId));
  }
  return rows.sort((a, b) => ((a.updatedAt || a.createdAt) < (b.updatedAt || b.createdAt) ? 1 : -1));
}

export function getProfileById(id: string): TeamProfile | undefined {
  return readRows().find((p) => p.id === id);
}

/*
 * Employee saves their profile → always lands as "pending" for super-admin
 * review. One profile per CRM user: saving again edits the existing row (and
 * an already-approved profile goes back to pending until re-approved, so an
 * edit can never sneak un-reviewed content onto the website).
 */
export function submitProfile(input: any): TeamProfile {
  const rows = readRows();
  const authorId = input?.authorId;
  const existing =
    (input?.id && rows.find((p) => p.id === String(input.id))) ||
    (authorId !== undefined && authorId !== ""
      ? rows.find((p) => String(p.authorId ?? "") === String(authorId))
      : undefined);

  if (existing) {
    const updated: TeamProfile = {
      ...existing,
      ...normalise(input, existing),
      status: "pending",
      reviewedBy: undefined,
      reviewedAt: undefined,
      reviewNote: undefined,
    };
    writeAll(COL, rows.map((p) => (p.id === existing.id ? updated : p)));
    return updated;
  }

  const created: TeamProfile = {
    id: genId("tp_"),
    createdAt: new Date().toISOString(),
    status: "pending",
    ...normalise(input),
  };
  writeAll(COL, [created, ...rows]);
  return created;
}

export function setProfileStatus(
  id: string,
  status: ProfileStatus,
  reviewedBy: string,
  note = "",
): TeamProfile | null {
  const rows = readRows();
  const i = rows.findIndex((p) => p.id === id);
  if (i < 0) return null;
  rows[i] = {
    ...rows[i],
    status,
    reviewedBy,
    reviewedAt: new Date().toISOString(),
    reviewNote: note || undefined,
    updatedAt: new Date().toISOString(),
  };
  writeAll(COL, rows);
  return rows[i];
}

export function deleteProfile(id: string): boolean {
  const rows = readRows();
  const next = rows.filter((p) => p.id !== id);
  if (next.length === rows.length) return false;
  writeAll(COL, next, rows);
  return true;
}
