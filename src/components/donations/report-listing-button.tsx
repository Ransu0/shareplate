"use client";

import { useState, useTransition } from "react";
import { Flag, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label, NativeSelect, Textarea } from "@/components/ui/primitives";
import { reportListing } from "@/server/actions/donations";

export function ReportListingButton({ donationId }: { donationId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("unsafe-food");
  const [details, setDetails] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setMsg(null); }}>
      <DialogTrigger className="flex items-center gap-1.5 font-medium hover:text-tomato cursor-pointer"><Flag className="size-3.5" /> Report this listing</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this listing</DialogTitle>
          <DialogDescription>An administrator reviews every report. Unsafe food can be put on hold right away.</DialogDescription>
        </DialogHeader>
        {msg?.ok ? (
          <p className="rounded-lg bg-brand-50 p-4 text-sm text-brand-800">{msg.text}</p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rr">Reason</Label>
              <NativeSelect id="rr" value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="unsafe-food">Unsafe food</option>
                <option value="suspicious-listing">Suspicious listing</option>
                <option value="dispute">Dispute with the donor</option>
                <option value="no-show">No-show at pickup</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rd">What happened?</Label>
              <Textarea id="rd" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} />
            </div>
            {msg && !msg.ok && <p className="text-xs text-tomato" role="alert">{msg.text}</p>}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>{msg?.ok ? "Close" : "Cancel"}</Button>
          {!msg?.ok && (
            <Button
              disabled={pending}
              onClick={() => start(async () => {
                const res = await reportListing({ donationId, reason, details });
                setMsg(res.ok ? { ok: true, text: "Thanks. Your report was sent to the moderation team." } : { ok: false, text: res.error });
              })}
            >
              {pending && <Loader2 className="animate-spin" />} Send report
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
