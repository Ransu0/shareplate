import { PageHeader, Panel } from "@/components/dashboard/widgets";
import { ReportQueue } from "@/components/dashboard/admin-queues";
import { listReports } from "@/server/repositories/platform";

export default async function ModerationPage() {
  const reports = await listReports(false);
  return (
    <>
      <PageHeader title="Moderation" description="Reports of unsafe food, suspicious listings and disputes. A safety hold pauses all new requests." />
      <div className="space-y-6">
        <Panel title="Open"><ReportQueue items={reports.filter((r) => r.report.status === "open")} /></Panel>
        <Panel title="Closed"><ReportQueue items={reports.filter((r) => r.report.status !== "open").slice(0, 20)} /></Panel>
      </div>
    </>
  );
}
