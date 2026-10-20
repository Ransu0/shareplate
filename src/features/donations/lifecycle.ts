/*
  Donation and claim lifecycle rules (plan §6), mirrored from the database
  functions in supabase/migrations/*_domain_functions.sql.
  The DATABASE is the authority: these pure functions only decide which
  buttons to show and give early feedback. Never rely on them for security.
*/
import type { ClaimStatus, DonationStatus, Organization } from "@/types/domain";

export type DonorAction = "publish" | "cancel" | "close" | "complete";

/** Donor-initiated transitions accepted by donor_update_donation_status(). */
export const DONOR_ACTIONS: Record<DonationStatus, DonorAction[]> = {
  DRAFT: ["publish", "cancel"],
  PUBLISHED: ["close", "cancel"],
  PARTIALLY_RESERVED: ["close", "cancel"],
  RESERVED: ["close", "cancel"],
  CONFIRMED: ["close", "cancel"],
  PARTIALLY_PICKED_UP: [],
  PICKED_UP: [],
  DISTRIBUTION_RECORDED: ["complete"],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
  FLAGGED_FOR_REVIEW: [],
};

export function canDonor(status: DonationStatus, action: DonorAction) {
  return DONOR_ACTIONS[status].includes(action);
}

/** Claim transitions and who may trigger them (enforced again in SQL). */
export const CLAIM_TRANSITIONS: Record<ClaimStatus, { to: ClaimStatus; by: "donor" | "recipient" }[]> = {
  PENDING: [
    { to: "CONFIRMED", by: "donor" },
    { to: "REJECTED", by: "donor" },
    { to: "CANCELLED", by: "recipient" },
  ],
  CONFIRMED: [
    { to: "PICKED_UP", by: "donor" },
    { to: "PARTIALLY_PICKED_UP", by: "donor" },
    { to: "PICKUP_FAILED", by: "donor" },
    { to: "CANCELLED", by: "recipient" },
  ],
  PARTIALLY_PICKED_UP: [{ to: "DISTRIBUTED", by: "recipient" }],
  PICKED_UP: [{ to: "DISTRIBUTED", by: "recipient" }],
  DISTRIBUTED: [],
  PICKUP_FAILED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransitionClaim(from: ClaimStatus, to: ClaimStatus, by?: "donor" | "recipient") {
  return CLAIM_TRANSITIONS[from].some((t) => t.to === to && (!by || t.by === by));
}

/** Which statuses a listing is visible and requestable in. */
export const OPEN_STATUSES: DonationStatus[] = ["PUBLISHED", "PARTIALLY_RESERVED"];

export type ClaimEligibility = { ok: true } | { ok: false; reason: string };

/** Mirrors the checks at the top of create_claim(). */
export function checkClaimEligibility(
  listing: { status: DonationStatus; closed_at: string | null; pickup_deadline: string; donor_organization_id: string },
  recipient: Pick<Organization, "id" | "organization_type" | "verification_status"> | null,
  available: number,
  requested: number,
  now: Date
): ClaimEligibility {
  if (!recipient) return { ok: false, reason: "Sign in with a recipient organization to request this donation." };
  if (recipient.organization_type === "donor") return { ok: false, reason: "Only recipient organizations can request donations." };
  if (recipient.verification_status !== "verified") return { ok: false, reason: "Your organization must be verified before it can submit claims." };
  if (recipient.id === listing.donor_organization_id) return { ok: false, reason: "You cannot request your own listing." };
  if (!OPEN_STATUSES.includes(listing.status) || listing.closed_at) return { ok: false, reason: "This listing is not accepting requests." };
  if (new Date(listing.pickup_deadline) <= now) return { ok: false, reason: "The pickup deadline has passed." };
  if (!Number.isFinite(requested) || requested <= 0) return { ok: false, reason: "Enter a quantity greater than zero." };
  if (requested > available) return { ok: false, reason: "Requested quantity exceeds what is still available." };
  return { ok: true };
}

/**
 * Quantity a claim holds against its listing — same rule as _claim_holding() in SQL:
 * pending = requested, confirmed = approved, after pickup = what was actually collected.
 */
export function claimHolding(c: { status: ClaimStatus; requested_quantity: number; approved_quantity: number | null }, pickedUp: number | null) {
  switch (c.status) {
    case "PENDING":
      return c.requested_quantity;
    case "CONFIRMED":
      return c.approved_quantity ?? 0;
    case "PICKED_UP":
    case "PARTIALLY_PICKED_UP":
    case "DISTRIBUTED":
      return pickedUp ?? 0;
    default:
      return 0;
  }
}

export const DONATION_STATUS_META: Record<DonationStatus, { label: string; tone: "green" | "amber" | "red" | "blue" | "gray" }> = {
  DRAFT: { label: "Draft", tone: "gray" },
  PUBLISHED: { label: "Available", tone: "green" },
  PARTIALLY_RESERVED: { label: "Partly reserved", tone: "blue" },
  RESERVED: { label: "Reserved", tone: "blue" },
  CONFIRMED: { label: "Confirmed", tone: "blue" },
  PARTIALLY_PICKED_UP: { label: "Partly picked up", tone: "amber" },
  PICKED_UP: { label: "Picked up", tone: "green" },
  DISTRIBUTION_RECORDED: { label: "Distributed", tone: "green" },
  COMPLETED: { label: "Completed", tone: "green" },
  CANCELLED: { label: "Cancelled", tone: "gray" },
  EXPIRED: { label: "Expired", tone: "red" },
  FLAGGED_FOR_REVIEW: { label: "On safety hold", tone: "red" },
};

export const CLAIM_STATUS_META: Record<ClaimStatus, { label: string; tone: "green" | "amber" | "red" | "blue" | "gray" }> = {
  PENDING: { label: "Pending", tone: "amber" },
  CONFIRMED: { label: "Confirmed", tone: "blue" },
  REJECTED: { label: "Declined", tone: "gray" },
  CANCELLED: { label: "Cancelled", tone: "gray" },
  PARTIALLY_PICKED_UP: { label: "Partly picked up", tone: "amber" },
  PICKED_UP: { label: "Picked up", tone: "green" },
  PICKUP_FAILED: { label: "Pickup failed", tone: "red" },
  DISTRIBUTED: { label: "Distributed", tone: "green" },
};
