import Link from "next/link";
import { PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/widgets";
import { DonorListingsTable } from "@/components/donations/donor-listings-table";
import { requireDonor } from "@/server/auth/context";
import { listDonorDonations } from "@/server/repositories/donations";

export default async function DonorListingsPage() {
  const { org } = await requireDonor();
  const views = await listDonorDonations(org.id);
  return (
    <>
      <PageHeader
        title="My listings"
        description="Publish, stop new requests, or cancel. Completed donations can't be edited."
        actions={<Button asChild><Link href="/donor/listings/new"><PackagePlus /> New listing</Link></Button>}
      />
      <DonorListingsTable views={views} />
    </>
  );
}
