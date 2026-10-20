import "server-only";
import { createClient } from "@/lib/supabase/server";
import { decorateOrg } from "@/lib/categories";
import type { Claim, DistributionRecord, Donation, Organization, PickupRecord } from "@/types/domain";
import type { Tables } from "@/types/database";

export interface ClaimRow {
  claim: Claim;
  donation: Donation;
  recipient: Organization;
  donor: Organization;
  pickup: PickupRecord | null;
  distributions: DistributionRecord[];
}

type Raw = Claim & {
  donation: (Donation & { organization: Tables<"organizations"> | null }) | null;
  recipient: Tables<"organizations"> | null;
  pickup: PickupRecord | PickupRecord[] | null;
  distributions: DistributionRecord[] | null;
};

const SELECT =
  "*, donation:donations!inner(*, organization:organizations!donations_donor_organization_id_fkey(*)), recipient:organizations!claims_recipient_organization_id_fkey(*), pickup:pickup_records(*), distributions:distribution_records(*)";

/* Organizations that are still pending are hidden from other orgs by RLS; show a placeholder. */
function orgOrPlaceholder(row: Tables<"organizations"> | null, id: string): Organization {
  return decorateOrg(
    row ?? {
      id, name: "Organization", organization_type: "recipient", verification_status: "pending", city: "", barangay: "",
      about: "", created_by: null, created_at: "", updated_at: "",
    }
  );
}

function shape(rows: Raw[]): ClaimRow[] {
  return rows
    .filter((r) => r.donation)
    .map(({ donation, recipient, pickup, distributions, ...claim }) => {
      const { organization, ...d } = donation!;
      return {
        claim,
        donation: d,
        recipient: orgOrPlaceholder(recipient, claim.recipient_organization_id),
        donor: orgOrPlaceholder(organization, d.donor_organization_id),
        pickup: Array.isArray(pickup) ? (pickup[0] ?? null) : pickup,
        distributions: distributions ?? [],
      };
    });
}

export async function listClaimsForDonor(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("claims")
    .select(SELECT)
    .eq("donation.donor_organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return shape((data ?? []) as unknown as Raw[]);
}

export async function listClaimsForRecipient(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("claims")
    .select(SELECT)
    .eq("recipient_organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw error;
  return shape((data ?? []) as unknown as Raw[]);
}
