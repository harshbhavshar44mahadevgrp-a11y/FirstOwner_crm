import { NextRequest, NextResponse } from "next/server";
import { readAll, writeAll, genId } from "@/lib/db";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COL = "blogposts";

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

function slugify(text: string) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || `post-${Date.now()}`;
}

/* AI blog generator helper */
function generateAiBlog(topic: string, rawCategory?: string) {
  const cat = rawCategory?.trim() || "Client Case Studies";
  const cleanTopic = topic.trim() || "Business Growth & Digital Transformation";
  const title = `${cleanTopic.charAt(0).toUpperCase() + cleanTopic.slice(1)}: Complete Case Study & Strategy`;
  const slug = `${slugify(cleanTopic)}-${Math.random().toString(36).substring(2, 7)}`;

  const excerpt = `Discover how ${cleanTopic} helped transform business operations, drive client engagement, and achieve scalable revenue growth with First Owner Tech.`;

  const content = `<h2>Executive Summary</h2>
<p>In today's fast-paced digital ecosystem, implementing a strategic approach to <strong>${cleanTopic}</strong> has become a game-changer for businesses aiming for rapid growth and sustainable success.</p>

<h3>Key Challenges</h3>
<ul>
  <li>Fragmented customer lead tracking and delayed follow-ups.</li>
  <li>Lack of automated proposal and brochure distribution system.</li>
  <li>Manual overhead in managing multi-channel client inquiries.</li>
</ul>

<h3>The First Owner Solution &amp; Implementation</h3>
<p>By deploying customized workflows and leveraging state-of-the-art tech stacks, the team achieved seamless automation, clear audit trails, and instant client proposal generation on WhatsApp.</p>

<p>Our tailored strategy focused on three core pillars:</p>
<ol>
  <li><strong>Streamlined Operations:</strong> Standardizing communication and inquiry workflows.</li>
  <li><strong>Instant Proposals:</strong> Customized brochure studio with watermarked PDF proposals.</li>
  <li><strong>Real-time Analytics:</strong> Continuous monitoring of lead conversion and client view metrics.</li>
</ol>

<h3>Results &amp; Business Impact</h3>
<p>Within weeks of execution, the client experienced incredible improvements:</p>
<ul>
  <li><strong>300% increase</strong> in proposal response rates.</li>
  <li><strong>50% reduction</strong> in lead follow-up turnaround time.</li>
  <li>Enhanced brand trust with branded digital assets.</li>
</ul>

<h3>Conclusion</h3>
<p>Leveraging specialized digital solutions creates measurable ROI and positions your company for long-term market leadership. Contact <strong>First Owner Tech</strong> today to scale your business operations!</p>`;

  return {
    title,
    slug,
    category: cat,
    readTime: "4 min read",
    excerpt,
    tags: ["Case Study", "Growth", "First Owner Tech", "Strategy"],
    content,
  };
}

export async function GET(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, bad("Please log in again.", 401));
  try {
    const sp = req.nextUrl.searchParams;
    const status = sp.get("status") || "";
    const authorId = sp.get("authorId") || "";

    const all = readAll<any>(COL);
    let posts = all;

    if (status) {
      posts = posts.filter((p) => String(p?.status || "").toLowerCase() === status.toLowerCase());
    }

    if (authorId) {
      posts = posts.filter((p) => {
        const aId = String(p?.author?.id ?? p?.authorId ?? "");
        return aId === String(authorId);
      });
    }

    // Sort newest first
    posts.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    return withCors(req, NextResponse.json({ ok: true, posts }));
  } catch (err: any) {
    return withCors(req, bad(err?.message || "Could not load blogs", 500));
  }
}

export async function POST(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, bad("Please log in again.", 401));
  try {
    const b = await req.json();
    const op = String(b?.op || "");
    const rows = readAll<any>(COL);

    if (op === "ai") {
      const topic = String(b?.topic || "");
      if (!topic.trim()) return withCors(req, bad("Topic is required."));
      const generated = generateAiBlog(topic, b?.category);
      return withCors(req, NextResponse.json({ ok: true, post: generated }));
    }

    if (op === "submit") {
      const p = b?.post || {};
      if (!String(p?.title || "").trim()) return withCors(req, bad("Blog title is required."));

      const newPost = {
        id: genId(),
        title: String(p.title || "").trim(),
        slug: p.slug || slugify(p.title),
        excerpt: String(p.excerpt || "").trim(),
        content: String(p.content || "").trim(),
        category: String(p.category || "Client Case Studies").trim(),
        tags: Array.isArray(p.tags) ? p.tags : ["Case Study"],
        readTime: String(p.readTime || "4 min read"),
        status: "pending",
        createdAt: new Date().toISOString(),
        author: b?.author || p.author || { id: "admin", name: "Super Admin" },
        authorId: b?.author?.id ?? p?.authorId ?? p?.author?.id,
      };

      rows.unshift(newPost);
      writeAll(COL, rows);
      return withCors(req, NextResponse.json({ ok: true, post: newPost }));
    }

    if (op === "update") {
      const id = String(b?.id || "");
      const idx = rows.findIndex((r) => String(r.id) === id);
      if (idx === -1) return withCors(req, bad("Blog post not found", 404));

      const updated = {
        ...rows[idx],
        ...(b.post || {}),
        updatedAt: new Date().toISOString(),
      };

      rows[idx] = updated;
      writeAll(COL, rows);
      return withCors(req, NextResponse.json({ ok: true, post: updated }));
    }

    if (op === "approve" || op === "reject") {
      const id = String(b?.id || "");
      const idx = rows.findIndex((r) => String(r.id) === id);
      if (idx === -1) return withCors(req, bad("Blog post not found", 404));

      const isApprove = op === "approve";
      const updated = {
        ...rows[idx],
        status: isApprove ? "published" : "rejected",
        reviewedBy: String(b?.reviewedBy || "Super Admin"),
        reviewedAt: new Date().toISOString(),
        note: !isApprove ? String(b?.note || "") : "",
      };

      rows[idx] = updated;
      writeAll(COL, rows);
      return withCors(req, NextResponse.json({ ok: true, post: updated }));
    }

    if (op === "delete") {
      const id = String(b?.id || "");
      const filtered = rows.filter((r) => String(r.id) !== id);
      writeAll(COL, filtered, rows);
      return withCors(req, NextResponse.json({ ok: true }));
    }

    return withCors(req, bad("Invalid operation"));
  } catch (err: any) {
    return withCors(req, bad(err?.message || "Server error", 500));
  }
}
