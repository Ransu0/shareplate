import { PageHeader, Panel } from "@/components/dashboard/widgets";
import { VerificationQueue } from "@/components/dashboard/admin-queues";
import { listVerificationApplications } from "@/server/repositories/platform";

export default async function VerificationsPage() {
  const [pending, decided] = await Promise.all([listVerificationApplications("pending"), listVerificationApplications("decided")]);
  return (
    <>
      <PageHeader title="Organization verification" description="Only verified, active recipients can submit claims. Documents open through short-lived signed links." />
      <div className="space-y-6">
        <Panel title="Waiting for review"><VerificationQueue items={pending} /></Panel>
        <Panel title="Recently decided"><VerificationQueue items={decided.slice(0, 20)} /></Panel>
      </div>
    </>
  );
}
