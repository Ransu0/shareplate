"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type ActionResult, fail, fromDbError, ok } from "@/lib/errors";
import { firstIssue, registerOrgSchema } from "@/lib/validation/schemas";
import { ACTIVE_ORG_COOKIE, requireViewer } from "@/server/auth/context";
import { verifyUploadedFiles } from "@/server/storage-checks";

export async function registerOrganization(input: unknown): Promise<ActionResult<{ orgId: string; home: string }>> {
  const viewer = await requireViewer();
  const parsed = registerOrgSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const v = parsed.data;
  if (v.documentPaths.some((p) => !p.startsWith(`${viewer.id}/`))) return fail("Upload documents from this account.");

  const supabase = await createClient();
  if (v.documentPaths.length) {
    const { rejected } = await verifyUploadedFiles(supabase, "verification-documents", v.documentPaths);
    if (rejected.length) return fail("One of your documents isn't a real PDF, JPG or PNG file, so it was removed. Upload it again.", "invalid_file");
  }
  const { data, error } = await supabase.rpc("register_organization", {
    p_name: v.name, p_type: v.type, p_city: v.city, p_barangay: v.barangay, p_about: v.about,
    p_address: v.address, p_contact_name: v.contactName, p_contact_phone: v.contactPhone, p_document_paths: v.documentPaths,
  });
  if (error || !data) return fromDbError(error);

  (await cookies()).set(ACTIVE_ORG_COOKIE, data, { path: "/", sameSite: "lax", httpOnly: true });
  revalidatePath("/", "layout");
  return ok({ orgId: data, home: v.type === "recipient" ? "/recipient" : "/donor" });
}

/** Switch which of your organizations the dashboard shows. Membership is re-checked on every request. */
export async function setActiveOrganization(orgId: string) {
  const viewer = await requireViewer();
  if (!viewer.memberships.some((m) => m.org.id === orgId)) return;
  (await cookies()).set(ACTIVE_ORG_COOKIE, orgId, { path: "/", sameSite: "lax", httpOnly: true });
  revalidatePath("/", "layout");
}
