"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, fromDbError, ok, type ActionResult } from "@/lib/errors";
import { deliveryTaskUpdateSchema, firstIssue, volunteerProfileSchema } from "@/lib/validation/schemas";
import { requireViewer, requireVolunteer } from "@/server/auth/context";

export async function registerVolunteer(input: unknown): Promise<ActionResult> {
  await requireViewer();
  const parsed = volunteerProfileSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.rpc("register_volunteer", {
    p_city: parsed.data.city,
    p_barangay: parsed.data.barangay,
    p_availability: parsed.data.availability,
  });
  if (error) return fromDbError(error);
  revalidatePath("/", "layout");
  return ok(null);
}

export async function acceptDeliveryTask(taskId: string): Promise<ActionResult> {
  await requireVolunteer();
  const parsed = deliveryTaskUpdateSchema.shape.taskId.safeParse(taskId);
  if (!parsed.success) return fail("Invalid delivery task.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_delivery_task", { p_task: parsed.data });
  if (error) return fromDbError(error);
  revalidatePath("/volunteer");
  return ok(null);
}

export async function updateDeliveryTask(input: unknown): Promise<ActionResult> {
  await requireVolunteer();
  const parsed = deliveryTaskUpdateSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_delivery_task", {
    p_task: parsed.data.taskId,
    p_status: parsed.data.status,
    p_notes: parsed.data.notes,
  });
  if (error) return fromDbError(error);
  revalidatePath("/volunteer");
  return ok(null);
}
