"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type ActionResult, fail, fromDbError, ok } from "@/lib/errors";
import { attachImagesSchema, createDonationSchema, donationStatusSchema, firstIssue, reportListingSchema } from "@/lib/validation/schemas";
import { requireViewer } from "@/server/auth/context";
import { verifyUploadedFiles } from "@/server/storage-checks";

export async function createDonation(input: unknown): Promise<ActionResult<{ id: string }>> {
  await requireViewer();
  const parsed = createDonationSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_donation", {
    p_org: v.orgId, p_title: v.title, p_description: v.description, p_category: v.category,
    p_quantity: v.quantity, p_unit: v.unit, p_prepared_at: v.preparedAt, p_window_start: v.windowStart,
    p_deadline: v.deadline, p_storage: v.storage, p_allergens: v.allergens, p_pickup_area: v.pickupArea,
    p_pickup_address: v.pickupAddress, p_contact_name: v.contactName, p_contact_phone: v.contactPhone,
    p_handling_notes: v.handlingNotes, p_publish: v.publish,
  });
  if (error || !data) return fromDbError(error);
  if (v.aiGenerationId) {
    // Records that a person reviewed the AI draft; a failure here never blocks the listing.
    const { error: reviewErr } = await supabase.rpc("mark_ai_generation_reviewed", { p_id: v.aiGenerationId, p_donation: data });
    if (reviewErr) console.error("[ai] could not mark draft reviewed", reviewErr.message);
  }
  revalidatePath("/donor", "layout");
  revalidatePath("/listings");
  revalidatePath("/");
  return ok({ id: data });
}

/** Records photos already uploaded to Storage under "<donationId>/". RLS checks the donor.
    Each file's content is checked first; files that aren't real images are removed. */
export async function attachDonationImages(input: unknown): Promise<ActionResult<{ attached: number; rejected: number }>> {
  await requireViewer();
  const parsed = attachImagesSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { donationId, paths } = parsed.data;
  if (paths.some((p) => !p.startsWith(`${donationId}/`))) return fail("Invalid photo path.");

  const supabase = await createClient();
  const { good, rejected } = await verifyUploadedFiles(supabase, "donation-images", paths);
  if (good.length) {
    const { error } = await supabase
      .from("donation_images")
      .insert(good.map((storage_path, sort_order) => ({ donation_id: donationId, storage_path, sort_order })));
    if (error) return fromDbError(error);
  }
  revalidatePath(`/listings/${donationId}`);
  return ok({ attached: good.length, rejected: rejected.length });
}

export async function updateDonationStatus(input: unknown): Promise<ActionResult<{ status: string }>> {
  await requireViewer();
  const parsed = donationStatusSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("donor_update_donation_status", { p_donation: parsed.data.donationId, p_action: parsed.data.action });
  if (error || !data) return fromDbError(error);
  revalidatePath("/donor", "layout");
  revalidatePath("/listings");
  revalidatePath(`/listings/${parsed.data.donationId}`);
  return ok({ status: data });
}

export async function reportListing(input: unknown): Promise<ActionResult> {
  const viewer = await requireViewer();
  const parsed = reportListingSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_listing", {
    p_donation: parsed.data.donationId, p_reason: parsed.data.reason, p_details: parsed.data.details,
    p_org: viewer.memberships[0]?.org.id,
  });
  if (error) return fromDbError(error);
  revalidatePath("/admin", "layout");
  return ok(null);
}
