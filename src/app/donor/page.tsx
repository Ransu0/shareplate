import Link from "next/link";
import { CalendarClock, ListChecks, PackageCheck, PackagePlus, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { BarChart, PageHeader, Panel, StatCard } from "@/components/dashboard/widgets";
import { ClaimRequestList } from "@/components/claims/claim-request-list";
import { DonationStatusBadge } from "@/components/shared/status-badge";
import { FoodArt } from "@/components/shared/food-art";
import { fmtQty, fmtTime, timeLeftLabel } from "@/lib/format";
import { requireDonor } from "@/server/auth/context";
import { listClaimsForDonor } from "@/server/repositories/claims";
import { listDonorDonations } from "@/server/repositories/donations";
import { impactByUnit, rescuedByMonth } from "@/server/repositories/platform";

const ACTIVE = ["PUBLISHED", "PARTIALLY_RESERVED", "RESERVED", "CONFIRMED", "PARTIALLY_PICKED_UP"];
const MONTH = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "UTC" });

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-PH", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Manila" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function DonorOverview() {
  const { viewer, org } = await requireDonor();
  const [views, claims, impact] = await Promise.all([listDonorDonations(org.id), listClaimsForDonor(org.id), impactByUnit(org.id)]);
  const pending = claims.filter((c) => c.claim.status === "PENDING");
  const confirmed = claims.filter((c) => c.claim.status === "CONFIRMED");
  const active = views.filter((v) => ACTIVE.includes(v.donation.status));
  const drafts = views.filter((v) => v.donation.status === "DRAFT").length;
  const topUnit = [...impact].sort((a, b) => b.rescued - a.rescued)[0];
  const chartUnit = topUnit && topUnit.rescued > 0 ? topUnit.unit : (views[0]?.donation.unit ?? "servings");
  const series = await rescuedByMonth(org.id, chartUnit, 6);
  const others = impact.filter((r) => r.unit !== chartUnit && r.rescued > 0);
  const now = new Date();

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${viewer.displayName.split(" ")[0]}`}
        description={`Here's what's happening at ${org.name}.`}
        actions={<Button asChild><Link href="/donor/listings/new"><PackagePlus /> New listing</Link></Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Store} label="Active listings" value={active.length} hint={drafts ? `${drafts} draft${drafts > 1 ? "s" : ""} not published` : "Listings visible to recipients"} />
        <StatCard icon={ListChecks} label="Requests to review" value={pending.length} tone="amber" hint="Respond before the pickup window opens" />
        <StatCard icon={CalendarClock} label="Pickups to hand over" value={confirmed.length} tone="blue" hint="Confirmed and waiting" />
        <StatCard
          icon={PackageCheck}
          label="Rescued so far"
          value={fmtQty(impact.find((r) => r.unit === chartUnit)?.rescued ?? 0, chartUnit)}
          hint={others.length ? `+ ${others.map((o) => fmtQty(o.rescued, o.unit)).join(", ")}` : "From confirmed pickups"}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Requests awaiting you" description="Confirm the quantity you can hand over" action={<Link href="/donor/claims" className="text-xs font-semibold text-brand-700 hover:underline">View all</Link>}>
          <ClaimRequestList rows={pending.slice(0, 5).map((r) => ({ claim: r.claim, donation: r.donation, recipient: r.recipient }))} compact />
        </Panel>
        <Panel title="Pickups to hand over" description="Have items ready at the counter">
          {confirmed.length ? (
            <ul className="space-y-4 p-5">
              {confirmed.slice(0, 5).map(({ claim: c, donation: d, recipient: r }) => (
                <li key={c.id} className="flex gap-3">
                  <span className="h-fit rounded-md bg-brand-50 px-2 py-1 text-[11px] font-bold text-brand-700">{fmtTime(d.pickup_window_start)}</span>
                  <div>
                    <p className="text-sm font-semibold">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{fmtQty(c.approved_quantity ?? 0, d.unit)} · {d.title}</p>
                    <Button size="sm" variant="outline" className="mt-2" asChild><Link href="/donor/claims">Confirm handover</Link></Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No confirmed pickups waiting.</p>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel title="Active listings" action={<Link href="/donor/listings" className="text-xs font-semibold text-brand-700 hover:underline">Manage</Link>}>
          {active.length ? (
            <Table>
              <THead><TR><TH>Listing</TH><TH>Status</TH><TH className="w-40">Reserved</TH><TH>Deadline</TH></TR></THead>
              <TBody>
                {active.map(({ donation: d, available }) => (
                  <TR key={d.id}>
                    <TD>
                      <Link href={`/listings/${d.id}`} className="flex items-center gap-3">
                        <span className="block size-10 shrink-0 overflow-hidden rounded-lg"><FoodArt category={d.category} title={d.title} /></span>
                        <span className="font-medium hover:text-brand-700">{d.title}</span>
                      </Link>
                    </TD>
                    <TD><DonationStatusBadge status={d.status} /></TD>
                    <TD>
                      <Progress value={((d.quantity_total - available) / d.quantity_total) * 100} />
                      <span className="mt-1 block text-[11px] text-muted-foreground">{fmtQty(available, d.unit)} left of {d.quantity_total}</span>
                    </TD>
                    <TD className="whitespace-nowrap text-xs text-muted-foreground">{timeLeftLabel(now, d.pickup_deadline)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">
              No active listings. <Link href="/donor/listings/new" className="font-semibold text-brand-700 hover:underline">List surplus food</Link>
            </div>
          )}
        </Panel>
        <Panel title={`${chartUnit[0].toUpperCase() + chartUnit.slice(1)} rescued per month`} description="Confirmed pickups only">
          <div className="p-5">
            <BarChart unit={chartUnit} data={series.map((s) => ({ label: MONTH.format(new Date(s.month + "T00:00:00Z")), value: s.value }))} />
          </div>
        </Panel>
      </div>
    </>
  );
}
