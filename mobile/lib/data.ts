import { supabase } from "@/lib/supabase";

export type DonationRow = {
  id: string;
  donor_organization_id: string;
  title: string;
  description: string;
  category: string;
  quantity_total: number;
  unit: string;
  pickup_deadline: string;
  pickup_area: string;
  status: string;
  closed_at: string | null;
  organization?: { name: string; city: string; barangay: string } | null;
  available?: number;
  imageUrl?: string | null;
  donation_images?: Array<{ storage_path: string; sort_order: number }> | null;
};

export type ClaimRow = {
  id: string;
  donation_id: string;
  recipient_organization_id: string;
  requested_quantity: number;
  approved_quantity: number | null;
  status: string;
  note: string;
  decision_reason: string | null;
  donation?: DonationRow | null;
  recipient?: { name: string } | null;
  pickup_records?: Array<{ quantity_picked_up: number; actual_pickup_at: string }> | null;
  distribution_records?: Array<{ quantity_distributed: number; distributed_at: string }> | null;
};

export type NotificationRow = {
  id: string;
  event_type: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

function firstImageUrl(row: DonationRow) {
  const image = [...(row.donation_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
  return image ? supabase.storage.from("donation-images").getPublicUrl(image.storage_path).data.publicUrl : null;
}

function withImage(row: DonationRow): DonationRow {
  return { ...row, imageUrl: firstImageUrl(row) };
}

function message(error: { message?: string; details?: string | null } | null) {
  return error?.details || error?.message || "Something went wrong.";
}

export async function listOpenDonations(): Promise<DonationRow[]> {
  const { data, error } = await supabase
    .from("donations")
    .select("id,donor_organization_id,title,description,category,quantity_total,unit,pickup_deadline,pickup_area,status,closed_at,organization:organizations!donations_donor_organization_id_fkey(name,city,barangay),donation_images(storage_path,sort_order)")
    .in("status", ["PUBLISHED", "PARTIALLY_RESERVED"])
    .is("closed_at", null)
    .gt("pickup_deadline", new Date().toISOString())
    .order("pickup_deadline", { ascending: true })
    .limit(100);
  if (error) throw new Error(message(error));
  const rows = (data ?? []) as unknown as DonationRow[];
  if (!rows.length) return rows;

  const { data: availability } = await supabase.rpc("donation_availability", { p_ids: rows.map((row) => row.id) });
  const byId = new Map<string, number>(
    (availability ?? []).map((row: any) => [String(row.donation_id), Number(row.available)] as [string, number]),
  );
  return rows.map((row) => withImage({ ...row, available: byId.get(row.id) ?? Number(row.quantity_total) }));
}

export async function listDonorDonations(orgId: string): Promise<DonationRow[]> {
  const { data, error } = await supabase
    .from("donations")
    .select("id,donor_organization_id,title,description,category,quantity_total,unit,pickup_deadline,pickup_area,status,closed_at,donation_images(storage_path,sort_order)")
    .eq("donor_organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(message(error));
  return ((data ?? []) as DonationRow[]).map(withImage);
}

export async function createQuickDonation(orgId: string, input: { title: string; quantity: number; pickupArea: string }) {
  const now = Date.now();
  const { data, error } = await supabase.rpc("create_donation", {
    p_org: orgId,
    p_title: input.title,
    p_description: "Created from SharePlate mobile.",
    p_category: "packaged",
    p_quantity: input.quantity,
    p_unit: "packs",
    p_prepared_at: new Date(now).toISOString(),
    p_window_start: new Date(now + 30 * 60_000).toISOString(),
    p_deadline: new Date(now + 4 * 60 * 60_000).toISOString(),
    p_storage: "room-temp",
    p_allergens: [],
    p_pickup_area: input.pickupArea,
    p_pickup_address: "",
    p_contact_name: "",
    p_contact_phone: "",
    p_handling_notes: "",
    p_publish: true,
  });
  if (error) throw new Error(message(error));
  return data as string;
}

export async function updateDonationStatus(donationId: string, action: "publish" | "cancel" | "close" | "complete") {
  const { data, error } = await supabase.rpc("donor_update_donation_status", {
    p_donation: donationId,
    p_action: action,
  });
  if (error) throw new Error(message(error));
  return data as string;
}

export async function listDonorClaims(orgId: string): Promise<ClaimRow[]> {
  const donations = await listDonorDonations(orgId);
  const ids = donations.map((d) => d.id);
  if (!ids.length) return [];
  const { data, error } = await supabase
    .from("claims")
    .select("*,donation:donations(*),recipient:organizations!claims_recipient_organization_id_fkey(name),pickup_records(quantity_picked_up,actual_pickup_at),distribution_records(quantity_distributed,distributed_at)")
    .in("donation_id", ids)
    .order("created_at", { ascending: false });
  if (error) throw new Error(message(error));
  return (data ?? []) as unknown as ClaimRow[];
}

export async function listRecipientClaims(orgId: string): Promise<ClaimRow[]> {
  const { data, error } = await supabase
    .from("claims")
    .select("*,donation:donations(*),pickup_records(quantity_picked_up,actual_pickup_at),distribution_records(quantity_distributed,distributed_at)")
    .eq("recipient_organization_id", orgId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(message(error));
  return (data ?? []) as unknown as ClaimRow[];
}

export async function requestDonation(donationId: string, recipientOrgId: string, quantity: number, note: string) {
  const { data, error } = await supabase.rpc("create_claim", {
    p_donation: donationId,
    p_recipient_org: recipientOrgId,
    p_quantity: quantity,
    p_note: note,
    p_idempotency_key: `mobile-claim-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  });
  if (error) throw new Error(message(error));
  return data;
}

export async function respondToClaim(claimId: string, accept: boolean, approvedQuantity?: number, reason?: string) {
  const { data, error } = await supabase.rpc("respond_to_claim", {
    p_claim: claimId,
    p_accept: accept,
    p_approved_quantity: approvedQuantity,
    p_reason: reason,
  });
  if (error) throw new Error(message(error));
  return data;
}

export async function recordPickup(claimId: string, quantity: number) {
  const { data, error } = await supabase.rpc("record_pickup", {
    p_claim: claimId,
    p_quantity: quantity,
    p_notes: "Recorded from SharePlate mobile.",
    p_idempotency_key: `mobile-pickup-${claimId}-${Date.now()}`,
  });
  if (error) throw new Error(message(error));
  return data;
}

export async function markPickupFailed(claimId: string, reason: string) {
  const { data, error } = await supabase.rpc("mark_pickup_failed", { p_claim: claimId, p_reason: reason });
  if (error) throw new Error(message(error));
  return data;
}

export async function recordDistribution(claimId: string, quantity: number, recipientCount?: number) {
  const { data, error } = await supabase.rpc("record_distribution", {
    p_claim: claimId,
    p_quantity: quantity,
    p_recipient_count: recipientCount,
    p_notes: "Recorded from SharePlate mobile.",
    p_idempotency_key: `mobile-distribution-${claimId}-${Date.now()}`,
    p_distributed_at: new Date().toISOString(),
  });
  if (error) throw new Error(message(error));
  return data;
}

export async function cancelClaim(claimId: string, reason = "Cancelled from SharePlate mobile.") {
  const { data, error } = await supabase.rpc("cancel_claim", { p_claim: claimId, p_reason: reason });
  if (error) throw new Error(message(error));
  return data;
}

export async function listNotifications(): Promise<NotificationRow[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id,event_type,title,body,read_at,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(message(error));
  return (data ?? []) as NotificationRow[];
}

export async function markNotificationRead(id: string) {
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(message(error));
}
