"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Loader2, MapPin, Soup, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrgAvatar, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { ClaimStatusBadge } from "@/components/shared/status-badge";
import { RecordQuantityDialog } from "@/components/claims/record-quantity-dialog";
import { cancelClaim, recordDistribution } from "@/server/actions/claims";
import { fmtDateTime, fmtQty } from "@/lib/format";
import type { ClaimRowData } from "@/components/claims/types";

export function RecipientClaimsTable({ rows }: { rows: ClaimRowData[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [, start] = useTransition();

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-dashed bg-white py-14 text-center text-sm text-muted-foreground">
        No requests yet. <Link href="/listings" className="font-semibold text-brand-700 hover:underline">Find food near you</Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-white">
      <Table>
        <THead><TR><TH>Listing</TH><TH>Donor</TH><TH>Quantity</TH><TH>Pickup window</TH><TH>Status</TH><TH className="text-right">Action</TH></TR></THead>
        <TBody>
          {rows.map(({ claim: c, donation: d, donor, pickup, distributions }) => {
            const collected = pickup?.quantity_picked_up ?? 0;
            const distributed = distributions.reduce((a, r) => a + Number(r.quantity_distributed), 0);
            const remaining = +(collected - distributed).toFixed(2);
            return (
              <TR key={c.id}>
                <TD>
                  <Link href={`/listings/${d.id}`} className="font-medium hover:text-brand-700">{d.title}</Link>
                  {c.status === "CONFIRMED" && <span className="mt-0.5 flex items-center gap-1 text-[11px] text-brand-700"><MapPin className="size-3" /> Pickup details on the listing</span>}
                </TD>
                <TD><div className="flex items-center gap-2"><OrgAvatar initials={donor.initials} color={donor.color} size={28} /><span className="text-xs">{donor.name}</span></div></TD>
                <TD className="whitespace-nowrap text-xs font-medium">
                  {pickup ? `${fmtQty(collected, d.unit)} collected` : fmtQty(c.approved_quantity ?? c.requested_quantity, d.unit)}
                  {distributed > 0 && <span className="block text-[11px] font-normal text-muted-foreground">{fmtQty(distributed, d.unit)} distributed</span>}
                </TD>
                <TD className="text-xs text-muted-foreground">{fmtDateTime(d.pickup_window_start)} – {fmtDateTime(d.pickup_deadline)}</TD>
                <TD><ClaimStatusBadge status={c.status} /></TD>
                <TD className="text-right">
                  {(c.status === "PENDING" || c.status === "CONFIRMED") && (
                    <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={busy === c.id}
                      onClick={() => { setBusy(c.id); start(async () => { const res = await cancelClaim({ claimId: c.id, reason: null }); setBusy(null); setErrors((e) => ({ ...e, [c.id]: res.ok ? "" : res.error })); }); }}>
                      {busy === c.id ? <Loader2 className="animate-spin" /> : <XCircle />} Cancel
                    </Button>
                  )}
                  {["PICKED_UP", "PARTIALLY_PICKED_UP", "DISTRIBUTED"].includes(c.status) && remaining > 0 && (
                    <RecordQuantityDialog
                      trigger={<Button size="sm"><Soup /> Record distribution</Button>}
                      title="Record distribution"
                      description={`You collected ${fmtQty(collected, d.unit)} of ${d.title}${distributed ? ` and recorded ${fmtQty(distributed, d.unit)} so far` : ""}. How much reached beneficiaries?`}
                      max={remaining}
                      unitLabel={d.unit}
                      confirmLabel="Save distribution"
                      withRecipientCount
                      onSubmit={(v) => recordDistribution({ claimId: c.id, quantity: v.quantity, recipientCount: v.recipientCount, notes: v.notes, idempotencyKey: v.idempotencyKey })}
                    />
                  )}
                  {errors[c.id] && <p className="mt-1 text-xs text-tomato" role="alert">{errors[c.id]}</p>}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    </div>
  );
}
