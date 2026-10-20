// Supabase Edge Function (Deno): delivers pending notifications by email (plan §12).
//
// The notification rows are the outbox: they are written in the same transaction as
// the claim/pickup that caused them. This worker runs separately, so a failed email
// never undoes a reservation. It takes a leased batch, sends, and reports each result;
// failed sends retry with backoff and give up after 5 attempts.
//
// Called every minute by pg_cron (migration 0007) with a shared secret kept in Vault.
// Email goes through Resend's REST API. Secrets / settings:
//   RESEND_API_KEY  required; until it is set the worker answers 503 and the queue waits
//   EMAIL_FROM      optional; defaults to Resend's test sender, which can only email the
//                   Resend account owner until you verify a domain
//   SITE_URL        optional; link target in emails, defaults to http://localhost:3000
// Deployed with verify_jwt = false because it checks its own secret.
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

// One email per person, so members of an organization never see each other's addresses.
// The idempotency key makes a retry after a partial failure skip people already emailed.
async function send(row: Row, env: { key: string; from: string; site: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  for (const to of row.recipients) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.key}`, "Content-Type": "application/json", "Idempotency-Key": `notification-${row.id}-${to.toLowerCase()}` },
      body: JSON.stringify({ from: env.from, to: [to], subject: row.title, html: emailHtml(row, env.site), text: `${row.title}\n\n${row.body}\n\n${linkFor(row, env.site)}` }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` };
  }
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  // Service-role client: only this worker may read the queue (execute is granted to service_role only).
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: allowed } = await db.rpc("check_delivery_secret", { p_secret: req.headers.get("x-delivery-secret") ?? "" });
  if (allowed !== true) return new Response("Forbidden", { status: 403 });

  const env = {
    key: Deno.env.get("RESEND_API_KEY") ?? "",
    from: Deno.env.get("EMAIL_FROM") || "SharePlate <onboarding@resend.dev>",
    site: (Deno.env.get("SITE_URL") || "http://localhost:3000").replace(/\/$/, ""),
  };
  if (!env.key) return new Response("Email provider not configured: set RESEND_API_KEY", { status: 503 });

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
