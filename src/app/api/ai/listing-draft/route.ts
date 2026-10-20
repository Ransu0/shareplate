import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/server/auth/context";
import { generateListingDraft, listingFactsSchema } from "@/server/ai/listing-draft";

/*
  POST /api/ai/listing-draft (plan §11)
  browser form → this route → auth + donor check → rate limit (database) → provider
  (server-side key) → validate → editable draft. The donor must still review it,
  and publishing goes through the normal createDonation action.
*/
export const runtime = "nodejs";

const bodySchema = z.object({ orgId: z.string().uuid(), facts: listingFactsSchema });

type Code = "not_authenticated" | "not_authorized" | "invalid_input" | "ai_unavailable" | "rate_limited" | "invalid_output" | "provider_error";
const fail = (status: number, code: Code, error: string) => NextResponse.json({ ok: false, code, error }, { status });

export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer) return fail(401, "not_authenticated", "Please sign in again.");

  let body: unknown;
  try { body = await req.json(); } catch { return fail(400, "invalid_input", "Send the listing details as JSON."); }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return fail(400, "invalid_input", "Fill in the title, category, quantity and storage first.");
  const { orgId, facts } = parsed.data;

  const membership = viewer.memberships.find((m) => m.org.id === orgId);
  if (!membership || membership.org.organization_type === "recipient") return fail(403, "not_authorized", "Only donor organizations can use listing drafts.");

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.AI_MODEL || "claude-haiku-5-5";
  if (!apiKey) return fail(503, "ai_unavailable", "AI drafts aren't set up on this server yet.");

  const supabase = await createClient();
  const { data: generationId, error: startErr } = await supabase.rpc("start_ai_generation", { p_task: "listing_description", p_model: model });
  if (startErr) return fail(403, "not_authorized", startErr.details || "You can't use listing drafts right now.");
  if (!generationId) return fail(429, "rate_limited", "You've used your AI drafts for now (10 per hour). Write this one by hand or try again later.");

  const result = await generateListingDraft(facts, { apiKey, model });
  const status = result.ok ? "succeeded" : result.reason === "invalid_output" || result.reason === "unsupported_claim" ? "rejected_invalid" : "failed";
  await supabase.rpc("finish_ai_generation", { p_id: generationId, p_status: status });

  if (result.ok) return NextResponse.json({ ok: true, description: result.description, generationId });
  if (result.reason === "invalid_output" || result.reason === "unsupported_claim")
    return fail(422, "invalid_output", "The AI draft didn't pass our checks. Write the description yourself or try again.");
  if (result.reason === "rate_limited_by_provider") return fail(429, "rate_limited", "The AI service is busy. Try again in a minute.");
  return fail(502, "provider_error", "The AI service didn't respond. Write the description yourself or try again.");
}
