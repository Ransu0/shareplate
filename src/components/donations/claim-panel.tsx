"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { CheckCircle2, Info, Loader2, Lock, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, NativeSelect, Progress, Textarea } from "@/components/ui/primitives";
import { ClaimStatusBadge } from "@/components/shared/status-badge";
import { checkClaimEligibility } from "@/features/donations/lifecycle";
import { createClaim } from "@/server/actions/claims";
import { fmtQty } from "@/lib/format";
import type { Claim, DonationPrivate, DonationView, Organization } from "@/types/domain";

export function ClaimPanel({
  view, nowIso, signedIn, recipientOrgs, myClaims, privateDetails,
}: {
  view: DonationView;
  nowIso: string;
  signedIn: boolean;
  recipientOrgs: Organization[];
  myClaims: Claim[];
  privateDetails: DonationPrivate | null;
}) {
  const { donation, available } = view;
  const [orgId, setOrgId] = useState(recipientOrgs[0]?.id ?? "");
  const [qty, setQty] = useState<number>(Math.max(1, Math.min(10, Math.floor(available))));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  // One key per form instance: a double-click or network retry cannot create two claims.
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  const org = recipientOrgs.find((o) => o.id === orgId) ?? null;
  const openClaim = myClaims.find((c) => ["PENDING", "CONFIRMED"].includes(c.status));
  const pct = donation.quantity_total > 0 ? ((donation.quantity_total - available) / donation.quantity_total) * 100 : 0;
  const elig = checkClaimEligibility(donation, org, available, qty, new Date(nowIso));

  const submit = () => {
    setError(null);
    if (!elig.ok) return setError(elig.reason);
    startTransition(async () => {
      const res = await createClaim({ donationId: donation.id, recipientOrgId: orgId, quantity: qty, note, idempotencyKey });
      if (res.ok) setSent(true);
      else setError(res.error);
    });
  };

  return (
    <Card className="overflow-hidden">
      <div className="bg-brand-50 px-5 py-4">
        <p className="text-xs font-medium text-brand-800">Still available</p>
        <p className="text-2xl font-bold text-brand-800">
          {fmtQty(available, donation.unit)} <span className="text-sm font-medium text-brand-700/70">of {donation.quantity_total}</span>
        </p>
        <Progress value={pct} className="mt-3 bg-white" />
        <p className="mt-1.5 text-[11px] text-brand-800/70">{Math.round(pct)}% already reserved</p>
      </div>

      {privateDetails && (privateDetails.pickup_address || privateDetails.contact_name) && (
        <div className="space-y-1.5 border-b px-5 py-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pickup details</p>
          {privateDetails.pickup_address && <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-600" />{privateDetails.pickup_address}</p>}
          {(privateDetails.contact_name || privateDetails.contact_phone) && (
            <p className="flex gap-2"><Phone className="mt-0.5 size-4 shrink-0 text-brand-600" />{[privateDetails.contact_name, privateDetails.contact_phone].filter(Boolean).join(" · ")}</p>
          )}
          {privateDetails.handling_notes && <p className="text-xs text-muted-foreground">{privateDetails.handling_notes}</p>}
        </div>
      )}

      {sent ? (
        <div className="space-y-3 p-5 text-center">
          <CheckCircle2 className="mx-auto size-10 text-brand-500" />
          <h3 className="font-semibold">Request sent</h3>
          <p className="text-sm text-muted-foreground">
            {org?.name} requested {fmtQty(qty, donation.unit)}. The donor will confirm or decline, and you&apos;ll get a notification either way.
          </p>
          <Button asChild variant="outline" className="w-full"><Link href="/recipient/claims">View my claims</Link></Button>
        </div>
      ) : openClaim ? (
        <div className="space-y-2 p-5">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold">Your request</p><ClaimStatusBadge status={openClaim.status} /></div>
          <p className="text-sm text-muted-foreground">{fmtQty(openClaim.approved_quantity ?? openClaim.requested_quantity, donation.unit)} requested.</p>
          <Button asChild variant="outline" className="w-full"><Link href="/recipient/claims">Manage in My Claims</Link></Button>
        </div>
      ) : !signedIn ? (
        <div className="space-y-3 p-5">
          <p className="text-sm text-muted-foreground">Verified community kitchens, shelters and NGOs can request this food.</p>
          <Button asChild className="w-full" size="lg"><Link href={`/login?next=/listings/${donation.id}`}>Sign in to request</Link></Button>
          <Button asChild variant="outline" className="w-full"><Link href="/register?type=recipient">Register your organization</Link></Button>
        </div>
      ) : !recipientOrgs.length ? (
        <p className="flex gap-2 p-5 text-sm text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" /> Only recipient organizations can request donations.</p>
      ) : (
        <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          {recipientOrgs.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="org">Request as</Label>
              <NativeSelect id="org" value={orgId} onChange={(e) => setOrgId(e.target.value)}>
                {recipientOrgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </NativeSelect>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="qty">Quantity to request ({donation.unit})</Label>
            <Input id="qty" type="number" min={1} max={available} step="any" value={Number.isNaN(qty) ? "" : qty} onChange={(e) => setQty(e.target.valueAsNumber)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note">Note to donor</Label>
            <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Who will collect, preferred time…" className="min-h-20" />
          </div>
          {(error || (!elig.ok && org?.verification_status !== "verified")) && (
            <p className="flex gap-2 rounded-lg bg-[#fff6e3] p-3 text-xs text-[#7a4f00]" role="alert">
              <Info className="mt-0.5 size-4 shrink-0" /> {error ?? (!elig.ok ? elig.reason : "")}
            </p>
          )}
          <Button type="submit" className="w-full" size="lg" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Request donation
          </Button>
          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
            <Lock className="mt-0.5 size-3 shrink-0" /> The exact address and contact person appear here once the donor confirms your request.
          </p>
        </form>
      )}
    </Card>
  );
}
