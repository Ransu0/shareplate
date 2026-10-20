import { PageHeader } from "@/components/dashboard/widgets";
import { ListingForm } from "@/components/donations/listing-form";
import { createClient } from "@/lib/supabase/server";
import { requireDonor } from "@/server/auth/context";

export default async function NewListingPage() {
  const { org } = await requireDonor();
  const supabase = await createClient();
  const { data: contact } = await supabase.from("organization_contacts").select("*").eq("organization_id", org.id).maybeSingle();
  return (
    <>
      <PageHeader title="New listing" description="Share what's left. Verified recipients nearby can request it as soon as you publish." />
      <ListingForm
        defaults={{
          orgId: org.id, orgName: org.name, verified: org.verification_status === "verified",
          pickupArea: `${org.barangay}, ${org.city}`, address: contact?.address_line ?? "",
          contactName: contact?.contact_name ?? "", contactPhone: contact?.contact_phone ?? "",
        }}
      />
    </>
  );
}
