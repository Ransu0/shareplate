import { PageHeader } from "@/components/dashboard/widgets";
import { DonorClaimsTable } from "@/components/claims/donor-claims-table";
import { requireDonor } from "@/server/auth/context";
import { listClaimsForDonor } from "@/server/repositories/claims";

export default async function DonorClaimsPage() {
  const { org } = await requireDonor();
  const rows = await listClaimsForDonor(org.id);
  return (
    <>
      <PageHeader title="Claim requests" description="Confirm requests, then record the quantity actually handed over. Impact counts what was collected, not what was requested." />
      <DonorClaimsTable rows={rows} />
    </>
  );
}
