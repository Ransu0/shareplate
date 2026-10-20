"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import type { ActionResult } from "@/lib/errors";

export interface QuantitySubmission { quantity: number; notes: string; recipientCount: number | null; idempotencyKey: string }

/* Shared dialog for recording a pickup (donor) or a distribution (recipient).
   The idempotency key is fixed for the dialog's lifetime, so a retry after a
   network hiccup cannot create a second record. The server re-validates. */
export function RecordQuantityDialog({
  trigger, title, description, max, unitLabel, confirmLabel, withRecipientCount, onSubmit,
}: {
  trigger: React.ReactNode;
  title: string;
  description: string;
  max: number;
  unitLabel: string;
  confirmLabel: string;
  withRecipientCount?: boolean;
  onSubmit: (v: QuantitySubmission) => Promise<ActionResult<unknown>>;
}) {
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState(max);
  const [notes, setNotes] = useState("");
  const [people, setPeople] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const key = useMemo(() => crypto.randomUUID(), []);
  const invalid = !Number.isFinite(qty) || qty <= 0 || qty > max;

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(null); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="rq">Quantity ({unitLabel})</Label>
            <Input id="rq" type="number" min={0} step="any" max={max} value={Number.isNaN(qty) ? "" : qty} onChange={(e) => setQty(e.target.valueAsNumber)} />
            <p className={invalid ? "text-xs text-tomato" : "text-xs text-muted-foreground"}>
              {invalid ? `Enter more than 0 and up to ${max}.` : qty < max ? `Partial: ${+(max - qty).toFixed(2)} ${unitLabel} not included.` : `Up to ${max} ${unitLabel} eligible.`}
            </p>
          </div>
          {withRecipientCount && (
            <div className="space-y-1.5">
              <Label htmlFor="rx">People served (optional)</Label>
              <Input id="rx" type="number" min={0} placeholder="e.g. 60" value={people ?? ""} onChange={(e) => setPeople(Number.isNaN(e.target.valueAsNumber) ? null : e.target.valueAsNumber)} />
            </div>
          )}
          <div className="space-y-1.5"><Label htmlFor="rn">Notes</Label><Textarea id="rn" className="min-h-16" placeholder="Optional" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          {error && <p className="text-sm text-tomato" role="alert">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            disabled={invalid || pending}
            onClick={() => start(async () => {
              const res = await onSubmit({ quantity: qty, notes, recipientCount: people, idempotencyKey: key });
              if (res.ok) setOpen(false);
              else setError(res.error);
            })}
          >
            {pending && <Loader2 className="animate-spin" />} {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
