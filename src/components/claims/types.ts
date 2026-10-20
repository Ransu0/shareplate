import type { Claim, DistributionRecord, Donation, Organization, PickupRecord } from "@/types/domain";

/** Serializable claim row passed from server pages to client tables. */
export interface ClaimRowData {
  claim: Claim;
  donation: Donation;
  recipient: Organization;
  donor: Organization;
  pickup: PickupRecord | null;
  distributions: DistributionRecord[];
}
