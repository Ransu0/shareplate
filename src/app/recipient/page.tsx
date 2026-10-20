import Link from "next/link";
import { CalendarClock, HandHeart, MapPin, Soup, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, StatCard } from "@/components/dashboard/widgets";
import { DonationCard } from "@/components/donations/donation-card";
import { ClaimStatusBadge } from "@/components/shared/status-badge";
import { fmtDateTime, fmtQty } from "@/lib/format";
import { requireRecipient } from "@/server/auth/context";
import { listClaimsForRecipient } from "@/server/repositories/claims";
import { listOpenDonations } from "@/server/repositories/donations";
import { impactByUnit } from "@/server/repositories/platform";

export default async function RecipientOverview() {
  const { viewer, org } = await requireRecipient();
  const [claims, open, impact] = await Promise.all([listClaimsForRecipient(org.id), listOpenDonations({ limit: 30 }), impactByUnit(org.id)]);
  const upcoming = claims.filter((c) => ["CONFIRMED", "PENDING"].includes(c.claim.status));
  const requested = new Set(claims.map((c) => c.donation.id));
  const suggestions = open.filter((v) => !requested.has(v.donation.id) && v.donation.donor_organization_id !== org.id).slice(0, 3);
  const people = claims.flatMap((c) => c.distributions).reduce((a, d) => a + (d.recipient_count ?? 0), 0);
  const withDistribution = impact.filter((r) => r.distributed > 0);
  const nowIso = new Date().toISOString();

  return (
    <>
      <PageHeader
        title={`Hello, ${viewer.displayName.split(" ")[0]}`}
        description={`${org.name} · ${org.barangay}, ${org.city}`}
        actions={<Button asChild><Link href="/listings"><HandHeart /> Find food</Link></Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={HandHeart} label="Open requests" value={upcoming.length} tone="amber" hint={`${upcoming.filter((c) => c.claim.status === "PENDING").length} waiting for the donor`} />
        <StatCard icon={CalendarClock} label="Confirmed pickups" value={upcoming.filter((c) => c.claim.status === "CONFIRMED").length} tone="blue" hint="Bring containers and an insulated box" />
        <StatCard
          icon={Soup}
          label="Distributed"
          value={withDistribution[0] ? fmtQty(withDistribution[0].distributed, withDistribution[0].unit) : "0"}
          hint={withDistribution.length > 1 ? `+ ${withDistribution.slice(1).map((r) => fmtQty(r.distributed, r.unit)).join(", ")}` : "From your distribution records"}
        />
        <StatCard icon={Users} label="People served" value={people.toLocaleString()} hint="Where you recorded a head count" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Panel title="Upcoming pickups" action={<Link href="/recipient/claims" className="text-xs font-semibold text-brand-700 hover:underline">All claims</Link>}>
          {upcoming.length ? (
            <ul className="divide-y">
              {upcoming.slice(0, 6).map(({ claim: c, donation: d, donor }) => (
                <li key={c.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="w-20 shrink-0 rounded-lg bg-brand-50 py-2 text-center">
                    <p className="text-[10px] font-semibold uppercase text-brand-700">Opens</p>
                    <p className="text-[11px] font-bold text-brand-800">{fmtDateTime(d.pickup_window_start)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/listings/${d.id}`} className="block truncate text-sm font-semibold hover:text-brand-700">{d.title}</Link>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="size-3" /> {donor.name} · {fmtQty(c.approved_quantity ?? c.requested_quantity, d.unit)}</p>
                  </div>
                  <ClaimStatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No open requests.</p>
          )}
        </Panel>
        <Panel title="Fulfillment" description="Collected ÷ confirmed, by unit">
          <div className="space-y-5 p-5">
            {impact.filter((r) => r.rescued > 0 || r.reserved > 0).map((r) => {
              const confirmed = r.rescued + r.reserved;
              const pct = confirmed ? (r.rescued / confirmed) * 100 : 0;
              return (
                <div key={r.unit}>
                  <div className="mb-1.5 flex justify-between text-xs"><span className="font-medium capitalize">{r.unit}</span><span className="text-muted-foreground">{fmtQty(r.rescued, r.unit)} collected · {fmtQty(r.reserved, r.unit)} still reserved</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
            {!impact.some((r) => r.rescued > 0 || r.reserved > 0) && <p className="text-sm text-muted-foreground">Once you collect food, progress shows here.</p>}
            <p className="text-[11px] text-muted-foreground">Units are reported separately. Kilograms and servings are never added together.</p>
          </div>
        </Panel>
      </div>

      <section className="mt-10">
        <div className="mb-5 flex items-end justify-between">
          <div><h2 className="text-lg font-semibold">Available near you</h2><p className="text-xs text-muted-foreground">Listings you haven&apos;t requested yet</p></div>
          <Link href="/listings" className="text-xs font-semibold text-brand-700 hover:underline">Browse all</Link>
        </div>
        {suggestions.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.map((v, i) => <DonationCard key={v.donation.id} view={v} nowIso={nowIso} index={i} />)}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed bg-white py-10 text-center text-sm text-muted-foreground">Nothing new right now.</p>
        )}
      </section>
    </>
  );
}
