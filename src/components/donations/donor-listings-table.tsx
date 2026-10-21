"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CheckCircle2, MoreHorizontal, Pause, Pencil, Send, XCircle } from "lucide-react";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Tabs, TabsListLine, TabsTriggerLine } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DonationStatusBadge } from "@/components/shared/status-badge";
import { FoodArt } from "@/components/shared/food-art";
import { canDonor, type DonorAction } from "@/features/donations/lifecycle";
import { updateDonationStatus } from "@/server/actions/donations";
import { categoryBySlug } from "@/lib/categories";
import { fmtDateTime, fmtQty } from "@/lib/format";
import type { DonationStatus, DonationView } from "@/types/domain";

const GROUPS: Record<string, DonationStatus[] | null> = {
  all: null,
  active: ["PUBLISHED", "PARTIALLY_RESERVED", "RESERVED", "CONFIRMED", "PARTIALLY_PICKED_UP"],
  drafts: ["DRAFT"],
  done: ["PICKED_UP", "DISTRIBUTION_RECORDED", "COMPLETED"],
  closed: ["CANCELLED", "EXPIRED", "FLAGGED_FOR_REVIEW"],
};

const ACTION_UI: Record<DonorAction, { label: string; icon: typeof Send; danger?: boolean }> = {
  publish: { label: "Publish", icon: Send },
  close: { label: "Stop new requests", icon: Pause },
  complete: { label: "Mark completed", icon: CheckCircle2 },
  cancel: { label: "Cancel listing", icon: XCircle, danger: true },
};

export function DonorListingsTable({ views }: { views: DonationView[] }) {
  const [tab, setTab] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rows = views.filter((v) => !GROUPS[tab] || GROUPS[tab]!.includes(v.donation.status));

  const run = (id: string, action: DonorAction) => {
    setError(null);
    start(async () => {
      const res = await updateDonationStatus({ donationId: id, action });
      if (!res.ok) setError(res.error);
    });
  };

  return (
    <div className="rounded-xl border bg-white">
      <Tabs value={tab} onValueChange={setTab} className="px-5 pt-4">
        <TabsListLine>
          {[["all", "All"], ["active", "Active"], ["drafts", "Drafts"], ["done", "Picked up"], ["closed", "Closed"]].map(([v, l]) => (
            <TabsTriggerLine key={v} value={v}>
              {l} <span className="ml-1 text-[11px] text-muted-foreground">{views.filter((x) => !GROUPS[v] || GROUPS[v]!.includes(x.donation.status)).length}</span>
            </TabsTriggerLine>
          ))}
        </TabsListLine>
      </Tabs>
      {error && <p className="mx-5 mt-3 rounded-lg bg-[#fdeeea] p-3 text-sm text-[#8f2f1a]" role="alert">{error}</p>}
      <Table className={pending ? "opacity-60" : undefined}>
        <THead><TR><TH>Listing</TH><TH>Category</TH><TH>Status</TH><TH>Available</TH><TH>Pickup deadline</TH><TH className="w-10"><span className="sr-only">Actions</span></TH></TR></THead>
        <TBody>
          {rows.map(({ donation: d, available, imageUrl }) => {
            const cat = categoryBySlug(d.category);
            const actions = (["publish", "close", "complete", "cancel"] as DonorAction[]).filter((a) => canDonor(d.status, a));
            return (
              <TR key={d.id}>
                <TD>
                  <div className="flex items-center gap-3">
                    <span className="relative block size-10 shrink-0 overflow-hidden rounded-lg">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {imageUrl ? <img src={imageUrl} alt="" className="size-full object-cover" /> : <FoodArt category={d.category} title={d.title} />}
                    </span>
                    <Link href={`/listings/${d.id}`} className="font-medium hover:text-brand-700">{d.title}</Link>
                  </div>
                </TD>
                <TD><span className="text-xs font-medium" style={{ color: cat.color }}>{cat.name}</span></TD>
                <TD><DonationStatusBadge status={d.status} /></TD>
                <TD className="whitespace-nowrap text-xs">{fmtQty(available, d.unit)} / {d.quantity_total}</TD>
                <TD className="whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(d.pickup_deadline)}</TD>
                <TD>
                  <DropdownMenu>
                    <DropdownMenuTrigger className="rounded-md p-1.5 hover:bg-muted cursor-pointer" aria-label={`Actions for ${d.title}`}><MoreHorizontal className="size-4" /></DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild><Link href={`/listings/${d.id}`}><Pencil /> View listing</Link></DropdownMenuItem>
                      {actions.map((a) => {
                        const ui = ACTION_UI[a];
                        return (
                          <DropdownMenuItem key={a} className={ui.danger ? "text-tomato" : undefined} onSelect={() => run(d.id, a)}>
                            <ui.icon /> {ui.label}
                          </DropdownMenuItem>
                        );
                      })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TD>
              </TR>
            );
          })}
          {!rows.length && <TR><TD colSpan={6} className="py-10 text-center text-sm text-muted-foreground">Nothing here yet.</TD></TR>}
        </TBody>
      </Table>
    </div>
  );
}
