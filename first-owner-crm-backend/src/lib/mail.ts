// Plain-text email through Resend (same account and sender as password reset).
// No RESEND_API_KEY → the mail is only logged, never thrown, so callers never break.
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const addr = String(to || "").trim();
  if (!addr.includes("@")) return false;
  if (!process.env.RESEND_API_KEY) {
    console.log(`[mail:log] to=${addr} | ${subject}\n${text}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESET_FROM || "First Owner CRM <onboarding@resend.dev>",
        to: [addr],
        ...(process.env.RESET_REPLY_TO ? { reply_to: [process.env.RESET_REPLY_TO] } : {}),
        subject,
        text,
      }),
    });
    if (!res.ok) console.error(`mail: ${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`);
    return res.ok;
  } catch (e) {
    console.error("mail: send failed", e);
    return false;
  }
}
