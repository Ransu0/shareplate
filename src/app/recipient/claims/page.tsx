import { PageHeader } from "@/components/dashboard/widgets";
import { RecipientClaimsTable } from "@/components/claims/recipient-claims-table";
import { requireRecipient } from "@/server/auth/context";
import { listClaimsForRecipient } from "@/server/repositories/claims";

export default async function RecipientClaimsPage() {
  const { org } = await requireRecipient();
  const rows = await listClaimsForRecipient(org.id);
  return (
    <>
      <PageHeader title="My claims & pickups" description="Track requests and pickup windows, then record what you distributed after collection." />
      <RecipientClaimsTable rows={rows} />
    </>
  );
}
