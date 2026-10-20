"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type ActionResult, fail, fromDbError, ok } from "@/lib/errors";
import { decideVerificationSchema, firstIssue, moderateSchema } from "@/lib/validation/schemas";
import { requireAdmin, requireViewer } from "@/server/auth/context";

export async function decideVerification(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = decideVerificationSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_verification", {
    p_application: parsed.data.applicationId, p_approve: parsed.data.approve, p_reason: parsed.data.reason ?? undefined,
  });
  if (error) return fromDbError(error);
  revalidatePath("/admin", "layout");
  return ok(null);
}

export async function moderateReport(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = moderateSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.rpc("moderate_report", { p_report: parsed.data.reportId, p_action: parsed.data.action, p_note: parsed.data.note ?? undefined });
  if (error) return fromDbError(error);
  revalidatePath("/admin", "layout");
  revalidatePath("/listings");
  return ok(null);
}

/** Short-lived link to a private verification document. Storage policies allow admins and the uploader. */
export async function getDocumentLink(path: string): Promise<ActionResult<{ url: string }>> {
  await requireAdmin();
  if (typeof path !== "string" || path.length > 400 || path.includes("..")) return fail("Invalid document.");
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("verification-documents").createSignedUrl(path, 300);
  if (error || !data) return fail("Could not open this document.");
  return ok({ url: data.signedUrl });
}

export async function markNotificationsRead(): Promise<ActionResult> {
  await requireViewer();
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (error) return fromDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}
