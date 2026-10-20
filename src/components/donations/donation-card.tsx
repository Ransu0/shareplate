import Link from "next/link";
import Image from "next/image";
import { Clock3, Package, Users } from "lucide-react";
import { FoodArt } from "@/components/shared/food-art";
import { OrgAvatar } from "@/components/ui/primitives";
import { categoryBySlug } from "@/lib/categories";
import { fmtQty, hoursBetween, timeLeftLabel } from "@/lib/format";
import type { DonationView } from "@/types/domain";
import { cn } from "@/lib/utils";

/* Layout follows the reference "Latest Recipes" card: photo on top, slim stat rail
   on the left, the poster's avatar overlapping the photo. `nowIso` comes from the
   server so countdowns render identically on server and client. */
export function DonationCard({ view, nowIso, index = 0 }: { view: DonationView; nowIso: string; index?: number }) {
  const { donation, org, available, openRequests, imageUrl } = view;
  const cat = categoryBySlug(donation.category);
  const now = new Date(nowIso);
  const urgent = hoursBetween(now, donation.pickup_deadline) < 6;

  return (
    <article className="group overflow-hidden rounded-xl border bg-card shadow-[0_1px_3px_rgba(16,40,24,0.06)] transition-shadow hover:shadow-lg">
      <Link href={`/listings/${donation.id}`} className="relative block h-44 overflow-hidden" tabIndex={-1} aria-hidden>
        {imageUrl ? (
          <Image src={imageUrl} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <FoodArt category={donation.category} variant={index} className="transition-transform duration-500 group-hover:scale-105" />
        )}
        <span className={cn("absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm", urgent ? "bg-tomato text-white" : "bg-white/95 text-foreground")}>
          <Clock3 className="size-3" /> {timeLeftLabel(now, donation.pickup_deadline)}
        </span>
      </Link>
      <div className="flex">
        <div className="flex w-12 shrink-0 flex-col items-center gap-4 border-r bg-muted/60 pt-10 pb-4 text-[11px] text-muted-foreground">
          <span className="flex flex-col items-center gap-0.5" title="Available quantity">
            <Package className="size-4 text-tomato" />
            {available}
          </span>
          <span className="flex flex-col items-center gap-0.5" title="Open requests">
            <Users className="size-4 text-sky" />
            {openRequests}
          </span>
        </div>
        <div className="relative min-w-0 flex-1 px-4 pb-4 pt-3">
          <div className="-mt-9 mb-2 flex items-end gap-2">
            <OrgAvatar initials={org.initials} color={org.color} size={48} ring />
            <p className="truncate pb-0.5 text-[11px] text-muted-foreground">
              Posted by <span className="font-medium text-brand-700">{org.name}</span>
            </p>
          </div>
          <h3 className="truncate text-[15px] font-semibold">
            <Link href={`/listings/${donation.id}`} className="hover:text-brand-700">{donation.title}</Link>
          </h3>
          <p className="mb-2 text-[11px] font-medium" style={{ color: cat.color }}>
            {cat.name} · {fmtQty(available, donation.unit)} left
          </p>
          <p className="line-clamp-2 min-h-8 text-xs leading-relaxed text-muted-foreground">{donation.description}</p>
          <Link href={`/listings/${donation.id}`} className="mt-3 inline-block text-xs font-semibold text-[#4f7d93] hover:text-brand-700">
            View Listing &gt;&gt;
          </Link>
        </div>
      </div>
    </article>
  );
}
