import { describe, expect, it } from "vitest";
import {
  CLAIM_TRANSITIONS,
  DONOR_ACTIONS,
  canDonor,
  canTransitionClaim,
  checkClaimEligibility,
  claimHolding,
} from "@/features/donations/lifecycle";

const NOW = new Date("2026-10-21T02:00:00Z");
const listing = {
  status: "PUBLISHED" as const,
  closed_at: null,
  pickup_deadline: "2026-10-21T08:00:00Z",
  donor_organization_id: "donor-1",
};
const verifiedRecipient = { id: "rec-1", organization_type: "recipient" as const, verification_status: "verified" as const };

describe("donor actions", () => {
  it("only drafts can be published", () => {
    expect(canDonor("DRAFT", "publish")).toBe(true);
    expect(canDonor("PUBLISHED", "publish")).toBe(false);
  });
  it("completed, cancelled and expired listings are final", () => {
    for (const s of ["COMPLETED", "CANCELLED", "EXPIRED"] as const) expect(DONOR_ACTIONS[s]).toEqual([]);
  });
  it("listings with a pickup recorded cannot be cancelled", () => {
    expect(canDonor("PARTIALLY_PICKED_UP", "cancel")).toBe(false);
    expect(canDonor("PICKED_UP", "cancel")).toBe(false);
  });
  it("completion only follows a recorded distribution", () => {
    expect(canDonor("DISTRIBUTION_RECORDED", "complete")).toBe(true);
    expect(canDonor("PICKED_UP", "complete")).toBe(false);
  });
});

describe("claim transitions", () => {
  it("donor confirms, recipient cannot", () => {
    expect(canTransitionClaim("PENDING", "CONFIRMED", "donor")).toBe(true);
    expect(canTransitionClaim("PENDING", "CONFIRMED", "recipient")).toBe(false);
  });
  it("recipient records distribution only after pickup", () => {
    expect(canTransitionClaim("PICKED_UP", "DISTRIBUTED", "recipient")).toBe(true);
    expect(canTransitionClaim("CONFIRMED", "DISTRIBUTED", "recipient")).toBe(false);
  });
  it("terminal claim states have no exits", () => {
    for (const s of ["REJECTED", "CANCELLED", "PICKUP_FAILED", "DISTRIBUTED"] as const) expect(CLAIM_TRANSITIONS[s]).toEqual([]);
  });
});

describe("claim eligibility (mirrors create_claim)", () => {
  it("accepts a verified recipient within availability", () => {
    expect(checkClaimEligibility(listing, verifiedRecipient, 10, 4, NOW)).toEqual({ ok: true });
  });
  it("rejects signed-out viewers", () => {
    expect(checkClaimEligibility(listing, null, 10, 1, NOW).ok).toBe(false);
  });
  it("rejects unverified recipients", () => {
    const r = checkClaimEligibility(listing, { ...verifiedRecipient, verification_status: "pending" }, 10, 1, NOW);
    expect(r).toEqual({ ok: false, reason: expect.stringMatching(/verified/) });
  });
  it("rejects donor-only organizations", () => {
    expect(checkClaimEligibility(listing, { ...verifiedRecipient, organization_type: "donor" }, 10, 1, NOW).ok).toBe(false);
  });
  it("rejects claims on your own listing", () => {
    expect(checkClaimEligibility(listing, { ...verifiedRecipient, id: "donor-1", organization_type: "both" }, 10, 1, NOW).ok).toBe(false);
  });
  it("rejects over-requests", () => {
    expect(checkClaimEligibility(listing, verifiedRecipient, 3, 4, NOW).ok).toBe(false);
  });
  it("rejects zero, negative and NaN quantities", () => {
    for (const q of [0, -1, Number.NaN]) expect(checkClaimEligibility(listing, verifiedRecipient, 10, q, NOW).ok).toBe(false);
  });
  it("rejects after the deadline, on hold, or closed", () => {
    expect(checkClaimEligibility({ ...listing, pickup_deadline: "2026-10-21T01:00:00Z" }, verifiedRecipient, 10, 1, NOW).ok).toBe(false);
    expect(checkClaimEligibility({ ...listing, status: "FLAGGED_FOR_REVIEW" }, verifiedRecipient, 10, 1, NOW).ok).toBe(false);
    expect(checkClaimEligibility({ ...listing, closed_at: "2026-10-21T00:00:00Z" }, verifiedRecipient, 10, 1, NOW).ok).toBe(false);
  });
});

describe("claim holding (mirrors _claim_holding)", () => {
  const base = { requested_quantity: 6, approved_quantity: 5 };
  it("pending holds the requested quantity", () => expect(claimHolding({ ...base, status: "PENDING" }, null)).toBe(6));
  it("confirmed holds the approved quantity", () => expect(claimHolding({ ...base, status: "CONFIRMED" }, null)).toBe(5));
  it("after pickup holds only what was collected", () => expect(claimHolding({ ...base, status: "PARTIALLY_PICKED_UP" }, 3)).toBe(3));
  it("rejected and cancelled hold nothing", () => {
    expect(claimHolding({ ...base, status: "REJECTED" }, null)).toBe(0);
    expect(claimHolding({ ...base, status: "CANCELLED" }, null)).toBe(0);
  });
});
