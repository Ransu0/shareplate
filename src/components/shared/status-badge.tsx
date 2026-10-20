import { Badge } from "@/components/ui/primitives";
import { CLAIM_STATUS_META, DONATION_STATUS_META } from "@/features/donations/lifecycle";
import type { ClaimStatus, DonationStatus, VerificationStatus } from "@/types/domain";
import { BadgeCheck, Clock3, ShieldAlert } from "lucide-react";

export function DonationStatusBadge({ status }: { status: DonationStatus }) {
  const m = DONATION_STATUS_META[status];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  const m = CLAIM_STATUS_META[status];
  return <Badge tone={m.tone}>{m.label}</Badge>;
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === "verified")
    return <Badge tone="green"><BadgeCheck className="size-3" /> Verified</Badge>;
  if (status === "pending")
    return <Badge tone="amber"><Clock3 className="size-3" /> Pending review</Badge>;
  return <Badge tone="red"><ShieldAlert className="size-3" /> {status[0].toUpperCase() + status.slice(1)}</Badge>;
}
