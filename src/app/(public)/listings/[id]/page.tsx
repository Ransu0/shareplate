import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { AlertTriangle, CalendarClock, ChefHat, ChevronRight, MapPin, Package, ShieldCheck, Snowflake } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { FoodArt } from "@/components/shared/food-art";
import { DonationStatusBadge, VerificationBadge } from "@/components/shared/status-badge";
import { ClaimPanel } from "@/components/donations/claim-panel";
import { ReportListingButton } from "@/components/donations/report-listing-button";
import { Badge, Card, OrgAvatar } from "@/components/ui/primitives";
import { categoryBySlug } from "@/lib/categories";
import { fmtDateTime, fmtQty, hoursBetween, timeLeftLabel } from "@/lib/format";
import { getViewer, recipientMemberships } from "@/server/auth/context";
import { getDonationDetail } from "@/server/repositories/donations";

export const dynamic = "force-dynamic";

const STORAGE_LABEL = { "room-temp": "Room temperature", chilled: "Keep chilled (0–5 °C)", frozen: "Frozen", "hot-holding": "Hot holding (above 60 °C)" } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const viewer = await getViewer();
  const recipientOrgs = viewer ? recipientMemberships(viewer).map((m) => m.org) : [];
  const detail = await getDonationDetail(id, recipientOrgs.map((o) => o.id));
  if (!detail) notFound();

  const { view, privateDetails, images, myClaims } = detail;
  const { donation: d, org } = view;
  const cat = categoryBySlug(d.category);
  const now = new Date();
  const facts = [
    { icon: Package, label: "Total listed", value: fmtQty(d.quantity_total, d.unit) },
    { icon: CalendarClock, label: "Pickup window", value: `${fmtDateTime(d.pickup_window_start)} – ${fmtDateTime(d.pickup_deadline)}` },
    { icon: Snowflake, label: "Storage", value: STORAGE_LABEL[d.storage_requirements] },
    { icon: ChefHat, label: "Prepared / packed", value: d.prepared_at ? fmtDateTime(d.prepared_at) : "Not applicable" },
    { icon: MapPin, label: "Pickup area", value: d.pickup_area },
  ];

  return (
    <>
      <SiteHeader />
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <nav className="mb-6 flex items-center gap-1 text-xs text-muted-foreground">
          <Link href="/listings" className="hover:text-foreground">Find Food</Link>
          <ChevronRight className="size-3" />
          <span>{cat.name}</span>
          <ChevronRight className="size-3" />
          <span className="truncate text-foreground">{d.title}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="min-w-0 space-y-6">
            <div className="relative h-72 overflow-hidden rounded-2xl sm:h-96">
              {images[0] ? <Image src={images[0]} alt={d.title} fill sizes="(min-width: 1024px) 66vw, 100vw" className="object-cover" priority /> : <FoodArt category={d.category} title={d.title} />}
              <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold shadow-sm" style={{ color: cat.color }}>{cat.name}</span>
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto">
                {images.slice(1).map((src) => (
                  <span key={src} className="relative block size-20 shrink-0 overflow-hidden rounded-lg"><Image src={src} alt="" fill sizes="80px" className="object-cover" /></span>
                ))}
              </div>
            )}

            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <DonationStatusBadge status={d.status} />
                <Badge tone={hoursBetween(now, d.pickup_deadline) < 6 ? "red" : "gray"}>{timeLeftLabel(now, d.pickup_deadline)}</Badge>
              </div>
              <h1 className="text-3xl font-bold">{d.title}</h1>
              {d.description && <p className="mt-3 max-w-2xl whitespace-pre-line leading-relaxed text-muted-foreground">{d.description}</p>}
            </div>

            {d.status === "FLAGGED_FOR_REVIEW" && (
              <div className="flex gap-3 rounded-xl border border-[#f5c6b9] bg-[#fdeeea] p-4 text-sm text-[#8f2f1a]">
                <AlertTriangle className="size-5 shrink-0" /> This listing is on a safety hold while an administrator reviews a report. Requests are paused.
              </div>
            )}

            <Card>
              <dl className="grid divide-y sm:grid-cols-2 sm:divide-y-0">
                {facts.map((f) => (
                  <div key={f.label} className="flex gap-3 p-4 sm:border-b">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><f.icon className="size-4" /></span>
                    <div>
                      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{f.label}</dt>
                      <dd className="text-sm font-medium">{f.value}</dd>
                    </div>
                  </div>
                ))}
                <div className="flex gap-3 p-4 sm:border-b">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#fdeeea] text-tomato"><AlertTriangle className="size-4" /></span>
                  <div>
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Allergens (as declared)</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {d.allergens.length ? d.allergens.map((a) => <Badge key={a} tone="red" className="capitalize">{a}</Badge>) : <span className="text-sm font-medium">None declared</span>}
                    </dd>
                  </div>
                </div>
              </dl>
            </Card>

            <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <OrgAvatar initials={org.initials} color={org.color} size={56} />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{org.name}</h3>
                  <VerificationBadge status={org.verification_status} />
                </div>
                {org.about && <p className="text-sm text-muted-foreground">{org.about}</p>}
                <p className="mt-1 text-xs text-muted-foreground">{org.barangay}, {org.city}</p>
              </div>
            </Card>

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-brand-500" /> Facts are provided by the donor. Food safety is never certified by AI.</span>
              {viewer && <ReportListingButton donationId={d.id} />}
            </div>
          </div>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <ClaimPanel
              view={view}
              nowIso={now.toISOString()}
              signedIn={Boolean(viewer)}
              recipientOrgs={recipientOrgs}
              myClaims={myClaims}
              privateDetails={privateDetails}
            />
          </div>
        </div>
      </div>
    </>
  );
}
