import { Soup, Users } from "lucide-react";
import { PageHeader, Panel, StatCard } from "@/components/dashboard/widgets";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { fmtDate, fmtQty } from "@/lib/format";
import { requireRecipient } from "@/server/auth/context";
import { listClaimsForRecipient } from "@/server/repositories/claims";
import type { Unit } from "@/types/domain";

export default async function DistributionsPage() {
  const { org } = await requireRecipient();
  const claims = await listClaimsForRecipient(org.id);
  const rows = claims
    .flatMap((c) => c.distributions.map((d) => ({ dist: d, donation: c.donation, donor: c.donor })))
    .sort((a, b) => b.dist.distributed_at.localeCompare(a.dist.distributed_at));
  const byUnit = new Map<Unit, number>();
  rows.forEach((r) => byUnit.set(r.donation.unit, (byUnit.get(r.donation.unit) ?? 0) + Number(r.dist.quantity_distributed)));
  const people = rows.reduce((a, r) => a + (r.dist.recipient_count ?? 0), 0);

  return (
    <>
      <PageHeader title="Distributions" description="Recorded after pickup. Each record counts once toward your impact." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[...byUnit.entries()].slice(0, 2).map(([unit, total]) => (
          <StatCard key={unit} icon={Soup} label={`Distributed (${unit})`} value={fmtQty(total, unit)} />
        ))}
        <StatCard icon={Users} label="People served" value={people.toLocaleString()} tone="blue" />
      </div>
      <Panel title="History">
        {rows.length ? (
          <Table>
            <THead><TR><TH>Date</TH><TH>Item</TH><TH>Donor</TH><TH>Quantity</TH><TH>People served</TH><TH>Notes</TH></TR></THead>
            <TBody>
              {rows.map(({ dist, donation, donor }) => (
                <TR key={dist.id}>
                  <TD className="whitespace-nowrap text-xs text-muted-foreground">{fmtDate(dist.distributed_at)}</TD>
                  <TD className="font-medium">{donation.title}</TD>
                  <TD className="text-xs">{donor.name}</TD>
                  <TD className="whitespace-nowrap text-xs font-medium">{fmtQty(Number(dist.quantity_distributed), donation.unit)}</TD>
                  <TD className="text-xs">{dist.recipient_count ?? "—"}</TD>
                  <TD className="text-xs text-muted-foreground">{dist.notes || "—"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No distributions recorded yet. Record them from My Claims after a pickup.</p>
        )}
      </Panel>
    </>
  );
}
