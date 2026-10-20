// Supabase Edge Function (Deno): delivers pending notifications by email (plan §12).
//
// The notification rows are the outbox: they are written in the same transaction as
// the claim/pickup that caused them. This worker runs separately, so a failed email
// never undoes a reservation. It takes a leased batch, sends, and reports each result;
// failed sends retry with backoff and give up after 5 attempts.
//
// NOT DEPLOYED YET. It needs an email provider, which is outside the plan's stack.
// This version targets Resend's REST API (no SDK). Once approved:
//   supabase secrets set RESEND_API_KEY=... EMAIL_FROM="SharePlate <noreply@yourdomain>" \
//     DELIVERY_SECRET=$(openssl rand -hex 24) SITE_URL=https://your-app.vercel.app
//   supabase functions deploy deliver-notifications --no-verify-jwt
// then schedule it (see README "Email notifications").
import { createClient } from "jsr:@supabase/supabase-js@2";

type Row = { id: string; event_type: string; title: string; body: string; payload: Record<string, unknown>; attempt: number; recipients: string[] };

// Events worth an email. The rest stay in-app only and are marked "skipped".
const EMAILED = new Set([
  "claim_requested", "claim_confirmed", "claim_rejected", "claim_cancelled",
  "pickup_reminder", "pickup_failed", "listing_expiring", "verification_decision", "moderation",
]);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function linkFor(row: Row, site: string): string {
  const p = row.payload ?? {};
  if (typeof p.donation_id === "string") return `${site}/listings/${p.donation_id}`;
  return `${site}/login`;
}

function emailHtml(row: Row, site: string): string {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1d2a22">
  <p style="color:#1f8446;font-weight:700;font-size:18px;margin:0 0 16px">SharePlate</p>
  <h1 style="font-size:20px;margin:0 0 8px">${esc(row.title)}</h1>
  <p style="font-size:15px;line-height:1.5;margin:0 0 20px">${esc(row.body)}</p>
  <a href="${esc(linkFor(row, site))}" style="background:#1f8446;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600">Open SharePlate</a>
  <p style="font-size:12px;color:#6b7a70;margin-top:28px">You get this because your organization uses SharePlate.</p>
</div>`;
}

async function send(row: Row, env: { key: string; from: string; site: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.key}`, "Content-Type": "application/json", "Idempotency-Key": `notification-${row.id}` },
    body: JSON.stringify({ from: env.from, to: row.recipients, subject: row.title, html: emailHtml(row, env.site), text: `${row.title}\n\n${row.body}\n\n${linkFor(row, env.site)}` }),
  });
  if (res.ok) return { ok: true };
  return { ok: false, error: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` };
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("DELIVERY_SECRET");
  if (!secret || req.headers.get("x-delivery-secret") !== secret) return new Response("Forbidden", { status: 403 });

  const env = { key: Deno.env.get("RESEND_API_KEY") ?? "", from: Deno.env.get("EMAIL_FROM") ?? "", site: Deno.env.get("SITE_URL") ?? "" };
  if (!env.key || !env.from || !env.site) return new Response("Email provider not configured", { status: 503 });

  // Service-role client: only this worker may read the queue (execute is granted to service_role only).
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("claim_notification_batch", { p_limit: 50 });
  if (error) return new Response(`Queue error: ${error.message}`, { status: 500 });

  const counts = { sent: 0, skipped: 0, failed: 0 };
  for (const row of (data ?? []) as Row[]) {
    if (!EMAILED.has(row.event_type) || row.recipients.length === 0) {
      await db.rpc("report_notification_delivery", { p_id: row.id, p_result: "skipped" });
      counts.skipped++;
      continue;
    }
    let result: Awaited<ReturnType<typeof send>>;
    try { result = await send(row, env); } catch (e) { result = { ok: false, error: String(e).slice(0, 300) }; }
    await db.rpc("report_notification_delivery", result.ok
      ? { p_id: row.id, p_result: "sent" }
      : { p_id: row.id, p_result: "failed", p_error: result.error });
    counts[result.ok ? "sent" : "failed"]++;
  }
  return Response.json(counts);
});
