import "server-only";
import { createClient } from "@/lib/supabase/server";
import { decorateOrg } from "@/lib/categories";
import type { CategorySlug, Claim, Donation, DonationPrivate, DonationView } from "@/types/domain";
import type { Tables } from "@/types/database";

type Client = Awaited<ReturnType<typeof createClient>>;
type DonationWithJoins = Donation & {
  organization: Tables<"organizations"> | null;
  donation_images: { storage_path: string; sort_order: number }[];
};

const SELECT = "*, organization:organizations!donations_donor_organization_id_fkey(*), donation_images(storage_path, sort_order)";

function publicImageUrl(supabase: Client, path: string | undefined) {
  if (!path) return null;
  return supabase.storage.from("donation-images").getPublicUrl(path).data.publicUrl;
}

async function toViews(supabase: Client, rows: DonationWithJoins[]): Promise<DonationView[]> {
  if (!rows.length) return [];
  const { data: avail } = await supabase.rpc("donation_availability", { p_ids: rows.map((r) => r.id) });
  const byId = new Map((avail ?? []).map((a) => [a.donation_id, a]));
  return rows
    .filter((r) => r.organization)
    .map(({ organization, donation_images, ...donation }) => {
      const a = byId.get(donation.id);
      const firstImage = [...(donation_images ?? [])].sort((x, y) => x.sort_order - y.sort_order)[0];
      return {
        donation,
        org: decorateOrg(organization!),
        available: Number(a?.available ?? donation.quantity_total),
        openRequests: a?.open_requests ?? 0,
        imageUrl: publicImageUrl(supabase, firstImage?.storage_path),
      };
    });
}

/** Listings accepting requests, soonest deadline first. Safe for anonymous visitors (RLS). */
export async function listOpenDonations(opts: { limit?: number; category?: CategorySlug } = {}) {
  const supabase = await createClient();
  let q = supabase
    .from("donations")
    .select(SELECT)
    .in("status", ["PUBLISHED", "PARTIALLY_RESERVED"])
    .is("closed_at", null)
    .gt("pickup_deadline", new Date().toISOString())
    .order("pickup_deadline", { ascending: true })
    .limit(opts.limit ?? 60);
  if (opts.category) q = q.eq("category", opts.category);
  const { data, error } = await q;
  if (error) throw error;
  return toViews(supabase, (data ?? []) as DonationWithJoins[]);
}

export async function listDonorDonations(orgId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("donations").select(SELECT).eq("donor_organization_id", orgId).order("created_at", { ascending: false }).limit(200);
  if (error) throw error;
  return toViews(supabase, (data ?? []) as DonationWithJoins[]);
}

export interface DonationDetail {
  view: DonationView;
  privateDetails: DonationPrivate | null;
  images: string[];
  myClaims: Claim[];
}

/** Returns null when the listing doesn't exist or this viewer may not see it. */
export async function getDonationDetail(id: string, viewerOrgIds: string[]): Promise<DonationDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("donations").select(SELECT).eq("id", id).maybeSingle();
  if (error || !data) return null;
  const [view] = await toViews(supabase, [data as DonationWithJoins]);
  if (!view) return null;

  const [privateRes, claimsRes] = await Promise.all([
    supabase.from("donation_private").select("*").eq("donation_id", id).maybeSingle(),
    viewerOrgIds.length
      ? supabase.from("claims").select("*").eq("donation_id", id).in("recipient_organization_id", viewerOrgIds).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Claim[] }),
  ]);
  const images = [...((data as DonationWithJoins).donation_images ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((i) => publicImageUrl(supabase, i.storage_path)!)
    .filter(Boolean);

  return { view, privateDetails: privateRes.data ?? null, images, myClaims: (claimsRes.data ?? []) as Claim[] };
}
