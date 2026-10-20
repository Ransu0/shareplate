"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Ban, Check, Eye, FileText, Loader2, PlayCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Label, OrgAvatar, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DonationStatusBadge, VerificationBadge } from "@/components/shared/status-badge";
import { decideVerification, getDocumentLink, moderateReport } from "@/server/actions/admin";
import { fmtDateTime } from "@/lib/format";
import type { Donation, ModerationReport, Organization, VerificationApplication } from "@/types/domain";

export interface VerificationItem { app: VerificationApplication; org: Organization; submitter: string }

function ReviewDialog({ item }: { item: VerificationItem }) {
  const { app, org } = item;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const decide = (approve: boolean) => start(async () => {
    setError(null);
    const res = await decideVerification({ applicationId: app.id, approve, reason: reason || null });
    if (res.ok) setOpen(false);
    else setError(res.error);
  });
  const openDoc = (path: string) => start(async () => {
    const res = await getDocumentLink(path);
    if (res.ok) window.open(res.data.url, "_blank", "noopener,noreferrer");
    else setError(res.error);
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(null); }}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><Eye /> Review</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Review {org.name}</DialogTitle>
          <DialogDescription>{[org.about, `${org.barangay}, ${org.city}`].filter(Boolean).join(" · ")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Documents (private)</p>
            {app.document_paths.length ? (
              <ul className="space-y-2">
                {app.document_paths.map((p) => (
                  <li key={p}>
                    <button onClick={() => openDoc(p)} className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm hover:bg-muted cursor-pointer">
                      <span className="flex min-w-0 items-center gap-2"><FileText className="size-4 shrink-0 text-brand-600" /><span className="truncate">{p.split("/").pop()?.replace(/^[0-9a-f-]{36}-/, "")}</span></span>
                      <span className="shrink-0 text-xs font-medium text-brand-700">Open · 5 min link</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No documents uploaded. Ask for them before approving.</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`r-${app.id}`}>Decision reason</Label>
            <Textarea id={`r-${app.id}`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Required when rejecting" className="min-h-16" maxLength={1000} />
          </div>
          {error && <p className="text-sm text-tomato" role="alert">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={pending || !reason.trim()} onClick={() => decide(false)}><X /> Reject</Button>
          <Button disabled={pending} onClick={() => decide(true)}>{pending ? <Loader2 className="animate-spin" /> : <Check />} Approve</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function VerificationQueue({ items }: { items: VerificationItem[] }) {
  if (!items.length) return <p className="px-5 py-10 text-center text-sm text-muted-foreground">Nothing waiting for review.</p>;
  return (
    <ul className="divide-y">
      {items.map((item) => {
        const { app, org, submitter } = item;
        return (
          <li key={app.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
            <OrgAvatar initials={org.initials} color={org.color} size={40} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold">{org.name}</p>
                <Badge tone="gray" className="capitalize">{org.organization_type}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Submitted by {submitter} · {fmtDateTime(app.submitted_at)} · {app.document_paths.length} document{app.document_paths.length === 1 ? "" : "s"}
              </p>
              {app.decision_reason && <p className="mt-1 text-xs italic text-muted-foreground">&ldquo;{app.decision_reason}&rdquo;</p>}
            </div>
            {app.status === "pending" ? <ReviewDialog item={item} /> : <VerificationBadge status={app.status === "approved" ? "verified" : "rejected"} />}
          </li>
        );
      })}
    </ul>
  );
}

export interface ReportItem { report: ModerationReport; donation: Donation; donor: Organization; reporter: string }

const REASON_LABEL = { "unsafe-food": "Unsafe food", "suspicious-listing": "Suspicious listing", dispute: "Dispute", "no-show": "No-show" } as const;

export function ReportQueue({ items }: { items: ReportItem[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [, start] = useTransition();

  if (!items.length) return <p className="px-5 py-10 text-center text-sm text-muted-foreground">No open reports.</p>;

  const act = (id: string, action: "hold" | "release" | "cancel" | "dismiss") => {
    setBusy(id + action);
    start(async () => {
      const res = await moderateReport({ reportId: id, action, note: null });
      setBusy(null);
      setErrors((e) => ({ ...e, [id]: res.ok ? "" : res.error }));
    });
  };

  return (
    <ul className="divide-y">
      {items.map(({ report: r, donation: d, donor, reporter }) => {
        const onHold = d.status === "FLAGGED_FOR_REVIEW";
        return (
          <li key={r.id} className="px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={r.reason === "unsafe-food" ? "red" : "amber"}>{REASON_LABEL[r.reason]}</Badge>
              <Link href={`/listings/${d.id}`} className="text-sm font-semibold hover:text-brand-700">{d.title}</Link>
              <span className="text-xs text-muted-foreground">by {donor.name}</span>
              <DonationStatusBadge status={d.status} />
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">&ldquo;{r.details}&rdquo;</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Reported by {reporter} · {fmtDateTime(r.created_at)}</p>
            {r.status !== "open" ? (
              <p className="mt-3 text-xs font-semibold text-brand-700">{r.status === "resolved" ? "Resolved" : "Dismissed"}{r.resolution ? `: ${r.resolution}` : ""}</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {!onHold && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => act(r.id, "hold")}>{busy === r.id + "hold" ? <Loader2 className="animate-spin" /> : <Ban />} Place safety hold</Button>}
                {onHold && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => act(r.id, "release")}>{busy === r.id + "release" ? <Loader2 className="animate-spin" /> : <PlayCircle />} Release listing</Button>}
                <Button size="sm" variant="ghost" className="text-tomato" disabled={!!busy} onClick={() => act(r.id, "cancel")}><X /> Cancel listing</Button>
                <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => act(r.id, "dismiss")}>Dismiss</Button>
              </div>
            )}
            {errors[r.id] && <p className="mt-2 text-xs text-tomato" role="alert">{errors[r.id]}</p>}
          </li>
        );
      })}
    </ul>
  );
}
