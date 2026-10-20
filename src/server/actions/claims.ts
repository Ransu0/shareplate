"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type ActionResult, fail, fromDbError, ok } from "@/lib/errors";
import {
  claimReasonSchema, createClaimSchema, firstIssue, recordDistributionSchema, recordPickupSchema, respondClaimSchema,
} from "@/lib/validation/schemas";
import { requireViewer } from "@/server/auth/context";

/* Thin actions: validate -> authenticated client -> database function -> revalidate.
   Every rule (membership, verification, availability, idempotency) is enforced in SQL. */

function refresh(donationId?: string) {
  revalidatePath("/donor", "layout");
  revalidatePath("/recipient", "layout");
  revalidatePath("/listings");
  if (donationId) revalidatePath(`/listings/${donationId}`);
}

export async function createClaim(input: unknown): Promise<ActionResult<{ id: string; status: string }>> {
  await requireViewer();
  const parsed = createClaimSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_claim", {
    p_donation: v.donationId, p_recipient_org: v.recipientOrgId, p_quantity: v.quantity, p_note: v.note, p_idempotency_key: v.idempotencyKey,
  });
  if (error || !data) return fromDbError(error);
  refresh(v.donationId);
  return ok({ id: data.id, status: data.status });
}

export async function respondToClaim(input: unknown): Promise<ActionResult<{ status: string }>> {
  await requireViewer();
  const parsed = respondClaimSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_to_claim", {
    p_claim: v.claimId, p_accept: v.accept, p_approved_quantity: v.approvedQuantity ?? undefined, p_reason: v.reason ?? undefined,
  });
  if (error || !data) return fromDbError(error);
  refresh(data.donation_id);
  return ok({ status: data.status });
}

export async function cancelClaim(input: unknown): Promise<ActionResult<{ status: string }>> {
  await requireViewer();
  const parsed = claimReasonSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_claim", { p_claim: parsed.data.claimId, p_reason: parsed.data.reason ?? undefined });
  if (error || !data) return fromDbError(error);
  refresh(data.donation_id);
  return ok({ status: data.status });
}

export async function markPickupFailed(input: unknown): Promise<ActionResult<{ status: string }>> {
  await requireViewer();
  const parsed = claimReasonSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mark_pickup_failed", { p_claim: parsed.data.claimId, p_reason: parsed.data.reason ?? "" });
  if (error || !data) return fromDbError(error);
  refresh(data.donation_id);
  return ok({ status: data.status });
}

export async function recordPickup(input: unknown): Promise<ActionResult> {
  await requireViewer();
  const parsed = recordPickupSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_pickup", { p_claim: v.claimId, p_quantity: v.quantity, p_notes: v.notes, p_idempotency_key: v.idempotencyKey });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}

export async function recordDistribution(input: unknown): Promise<ActionResult> {
  await requireViewer();
  const parsed = recordDistributionSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_distribution", {
    p_claim: v.claimId, p_quantity: v.quantity, p_recipient_count: v.recipientCount, p_notes: v.notes, p_idempotency_key: v.idempotencyKey,
  });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}
