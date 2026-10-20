"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, PackageCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrgAvatar, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Tabs, TabsListLine, TabsTriggerLine } from "@/components/ui/tabs";
import { ClaimStatusBadge } from "@/components/shared/status-badge";
import { RecordQuantityDialog } from "@/components/claims/record-quantity-dialog";
import { markPickupFailed, recordPickup, respondToClaim } from "@/server/actions/claims";
import { fmtDateTime, fmtQty } from "@/lib/format";
import type { ClaimStatus } from "@/types/domain";
import type { ClaimRowData } from "@/components/claims/types";

const GROUPS: Record<string, ClaimStatus[]> = {
  pending: ["PENDING"],
  confirmed: ["CONFIRMED"],
  history: ["PICKED_UP", "PARTIALLY_PICKED_UP", "DISTRIBUTED", "REJECTED", "CANCELLED", "PICKUP_FAILED"],
};

export function DonorClaimsTable({ rows }: { rows: ClaimRowData[] }) {
  const [tab, setTab] = useState(rows.some((r) => r.claim.status === "PENDING") ? "pending" : "confirmed");
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [, start] = useTransition();
  const shown = rows.filter((r) => GROUPS[tab].includes(r.claim.status));

  const run = (id: string, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(id);
    start(async () => {
      const res = await fn();
      setBusy(null);
      setErrors((e) => ({ ...e, [id]: res.ok ? "" : (res.error ?? "Something went wrong.") }));
    });
  };

  return (
    <div className="rounded-xl border bg-white">
      <Tabs value={tab} onValueChange={setTab} className="px-5 pt-4">
        <TabsListLine>
          {[["pending", "Pending"], ["confirmed", "Awaiting pickup"], ["history", "History"]].map(([v, l]) => (
            <TabsTriggerLine key={v} value={v}>{l} <span className="ml-1 text-[11px] text-muted-foreground">{rows.filter((r) => GROUPS[v].includes(r.claim.status)).length}</span></TabsTriggerLine>
          ))}
        </TabsListLine>
      </Tabs>
      <Table>
        <THead><TR><TH>Recipient</TH><TH>Listing</TH><TH>Quantity</TH><TH>Requested</TH><TH>Status</TH><TH className="text-right">Action</TH></TR></THead>
        <TBody>
          {shown.map(({ claim: c, donation: d, recipient: r, pickup }) => {
            const qty = c.approved_quantity ?? c.requested_quantity;
            return (
              <TR key={c.id}>
                <TD><div className="flex items-center gap-2.5"><OrgAvatar initials={r.initials} color={r.color} size={32} /><span className="font-medium">{r.name}</span></div></TD>
                <TD className="text-xs">{d.title}</TD>
                <TD className="whitespace-nowrap text-xs font-medium">{pickup ? `${fmtQty(pickup.quantity_picked_up, d.unit)} picked up` : fmtQty(qty, d.unit)}</TD>
                <TD className="whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(c.created_at)}</TD>
                <TD><ClaimStatusBadge status={c.status} /></TD>
                <TD className="text-right">
                  {c.status === "PENDING" && (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => run(c.id, () => respondToClaim({ claimId: c.id, accept: false, approvedQuantity: null, reason: null }))}><X /> Decline</Button>
                      <Button size="sm" disabled={busy === c.id} onClick={() => run(c.id, () => respondToClaim({ claimId: c.id, accept: true, approvedQuantity: null, reason: null }))}>
                        {busy === c.id ? <Loader2 className="animate-spin" /> : <Check />} Confirm
                      </Button>
                    </div>
                  )}
                  {c.status === "CONFIRMED" && (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" className="text-tomato" disabled={busy === c.id} onClick={() => run(c.id, () => markPickupFailed({ claimId: c.id, reason: "Recipient did not arrive" }))}>No-show</Button>
                      <RecordQuantityDialog
                        trigger={<Button size="sm"><PackageCheck /> Confirm handover</Button>}
                        title="Confirm handover"
                        description={`${r.name} is collecting ${d.title}. Record the quantity actually handed over.`}
                        max={qty}
                        unitLabel={d.unit}
                        confirmLabel="Record pickup"
                        onSubmit={(v) => recordPickup({ claimId: c.id, quantity: v.quantity, notes: v.notes, idempotencyKey: v.idempotencyKey })}
                      />
                    </div>
                  )}
                  {errors[c.id] && <p className="mt-1 text-xs text-tomato" role="alert">{errors[c.id]}</p>}
                </TD>
              </TR>
            );
          })}
          {!shown.length && <TR><TD colSpan={6} className="py-10 text-center text-sm text-muted-foreground">No requests in this view.</TD></TR>}
        </TBody>
      </Table>
    </div>
  );
}
