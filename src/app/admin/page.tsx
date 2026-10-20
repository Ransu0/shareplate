import Link from "next/link";
import { AlarmClock, Building2, ClipboardCheck, Flag } from "lucide-react";
import { BarChart, PageHeader, Panel, StatCard } from "@/components/dashboard/widgets";
import { ReportQueue, VerificationQueue } from "@/components/dashboard/admin-queues";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { adminCounts, impactByUnit, listReports, listVerificationApplications, rescuedByMonth } from "@/server/repositories/platform";

const UNIT_LABEL = { servings: "Servings", kg: "Kilograms", packs: "Packs", liters: "Liters", pieces: "Pieces" } as const;
const MONTH = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "UTC" });

export default async function AdminOverview() {
  const [counts, impact, pending, reports, series] = await Promise.all([
    adminCounts(), impactByUnit(null), listVerificationApplications("pending"), listReports(true), rescuedByMonth(null, "servings", 6),
  ]);

  return (
    <>
      <PageHeader title="Platform overview" description="Verification, safety and impact across all organizations." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardCheck} label="Pending verifications" value={counts.pendingVerifications} tone="amber" hint="Organizations waiting for review" />
        <StatCard icon={Flag} label="Open reports" value={counts.openReports} tone="red" hint={`${reports.filter((r) => r.report.reason === "unsafe-food").length} about food safety`} />
        <StatCard icon={AlarmClock} label="Expiring within 6 hrs" value={counts.expiringSoon} tone="blue" hint="Open listings near their deadline" />
        <StatCard icon={Building2} label="Verified organizations" value={counts.verifiedOrgs} hint={`${counts.totalOrgs} registered`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Panel title="Servings rescued per month" description="From confirmed pickup records">
          <div className="p-5"><BarChart unit="servings" data={series.map((s) => ({ label: MONTH.format(new Date(s.month + "T00:00:00Z")), value: s.value }))} height={200} /></div>
        </Panel>
        <Panel title="Impact by unit" description="All time · never summed across units">
          <Table>
            <THead><TR><TH>Unit</TH><TH className="text-right">Listed</TH><TH className="text-right">Rescued</TH><TH className="text-right">Rate</TH></TR></THead>
            <TBody>
              {impact.map((r) => (
                <TR key={r.unit}>
                  <TD className="font-medium">{UNIT_LABEL[r.unit]}</TD>
                  <TD className="text-right text-xs tabular-nums">{r.listed.toLocaleString()}</TD>
                  <TD className="text-right text-xs tabular-nums">{r.rescued.toLocaleString()}</TD>
                  <TD className="text-right text-xs font-semibold tabular-nums text-brand-700">{r.listed ? `${Math.round((r.rescued / r.listed) * 100)}%` : "—"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Verification queue" action={<Link href="/admin/verifications" className="text-xs font-semibold text-brand-700 hover:underline">Open queue</Link>}>
          <VerificationQueue items={pending.slice(0, 5)} />
        </Panel>
        <Panel title="Open reports" action={<Link href="/admin/moderation" className="text-xs font-semibold text-brand-700 hover:underline">Moderation</Link>}>
          <ReportQueue items={reports.slice(0, 5)} />
        </Panel>
      </div>
    </>
  );
}
