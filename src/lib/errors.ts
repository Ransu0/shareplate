/* Consistent result shape for Server Actions and mapping of database error codes. */
export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string; code?: string };

export const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (error: string, code?: string): ActionResult<never> => ({ ok: false, error, code });

/** Database functions raise stable codes (message) with a human detail. */
const FRIENDLY: Record<string, string> = {
  not_authenticated: "Please sign in again.",
  not_authorized: "You don't have permission to do that.",
  organization_not_verified: "Your organization must be verified first.",
  listing_not_open: "This listing is no longer accepting requests.",
  insufficient_quantity: "Not enough quantity left.",
  claim_already_open: "Your organization already has an open request for this listing.",
  rate_limited: "Too many requests. Please wait a bit and try again.",
  task_unavailable: "Another volunteer has already accepted this task.",
  invalid_delivery_transition: "This delivery task has already moved to another stage.",
  invalid_volunteer_profile: "Check your volunteer profile details and try again.",
};

export function fromDbError(err: { message?: string; details?: string | null; code?: string } | null | undefined): ActionResult<never> {
  if (!err) return fail("Something went wrong. Please try again.");
  const code = err.message ?? "";
  if (err.details && /^[a-z_]+$/.test(code)) return fail(err.details, code);
  if (FRIENDLY[code]) return fail(FRIENDLY[code], code);
  if (err.code === "42501") return fail("You don't have permission to do that.", "permission_denied");
  console.error("[db]", err);
  return fail("Something went wrong. Please try again.");
}
