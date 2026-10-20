"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrgAvatar } from "@/components/ui/primitives";
import { VerificationBadge } from "@/components/shared/status-badge";
import { respondToClaim } from "@/server/actions/claims";
import { fmtDateTime, fmtQty } from "@/lib/format";
import type { Claim, Donation, Organization } from "@/types/domain";

export interface PendingRequest { claim: Claim; donation: Donation; recipient: Organization }

/* Donor-side review of incoming requests. Confirm/decline call the database function,
   which re-checks membership, listing state and availability inside a transaction. */
export function ClaimRequestList({ rows, compact = false }: { rows: PendingRequest[]; compact?: boolean }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [, start] = useTransition();

  const act = (claimId: string, accept: boolean) => {
    setBusy(claimId + accept);
    start(async () => {
      const res = await respondToClaim({ claimId, accept, approvedQuantity: null, reason: null });
      setBusy(null);
      setErrors((e) => ({ ...e, [claimId]: res.ok ? "" : res.error }));
    });
  };

  if (!rows.length) return <p className="px-5 py-10 text-center text-sm text-muted-foreground">No requests waiting.</p>;

  return (
    <ul className="divide-y">
      {rows.map(({ claim: c, donation: d, recipient: org }) => (
        <li key={c.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
          <OrgAvatar initials={org.initials} color={org.color} size={40} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold">{org.name}</p>
              {!compact && <VerificationBadge status={org.verification_status} />}
            </div>
            <p className="text-xs text-muted-foreground">
              Requests <span className="font-semibold text-foreground">{fmtQty(c.requested_quantity, d.unit)}</span> of {d.title} · {fmtDateTime(c.created_at)}
            </p>
            {c.note && <p className="mt-1 text-xs italic text-muted-foreground">&ldquo;{c.note}&rdquo;</p>}
            {errors[c.id] && <p className="mt-1 text-xs text-tomato" role="alert">{errors[c.id]}</p>}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => act(c.id, false)}>{busy === c.id + "false" ? <Loader2 className="animate-spin" /> : <X />} Decline</Button>
            <Button size="sm" disabled={!!busy} onClick={() => act(c.id, true)}>{busy === c.id + "true" ? <Loader2 className="animate-spin" /> : <Check />} Confirm</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
