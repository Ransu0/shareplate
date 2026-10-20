"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { DonationCard } from "@/components/donations/donation-card";
import { Input, NativeSelect } from "@/components/ui/primitives";
import { CATEGORIES } from "@/lib/categories";
import type { CategorySlug, DonationView } from "@/types/domain";
import { cn } from "@/lib/utils";

type Sort = "deadline" | "newest" | "quantity";

export function ListingsExplorer({ views, nowIso }: { views: DonationView[]; nowIso: string }) {
  const [q, setQ] = useState("");
  const [cats, setCats] = useState<CategorySlug[]>([]);
  const [storage, setStorage] = useState<string>("any");
  const [city, setCity] = useState<string>("any");
  const [sort, setSort] = useState<Sort>("deadline");

  const cities = useMemo(() => Array.from(new Set(views.map((v) => v.org.city))).sort(), [views]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = views.filter(({ donation: d, org }) =>
      (!term || d.title.toLowerCase().includes(term) || d.description.toLowerCase().includes(term)) &&
      (!cats.length || cats.includes(d.category)) &&
      (storage === "any" || d.storage_requirements === storage) &&
      (city === "any" || org.city === city)
    );
    return list.sort((a, b) =>
      sort === "deadline"
        ? a.donation.pickup_deadline.localeCompare(b.donation.pickup_deadline)
        : sort === "newest"
          ? b.donation.created_at.localeCompare(a.donation.created_at)
          : b.available - a.available
    );
  }, [views, q, cats, storage, city, sort]);

  const toggle = (c: CategorySlug) => setCats((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <div className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="size-4" /> Filters</div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Category</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.slug}
                onClick={() => toggle(c.slug)}
                aria-pressed={cats.includes(c.slug)}
                className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer", cats.includes(c.slug) ? "border-brand-500 bg-brand-500 text-white" : "bg-white hover:bg-muted")}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Storage</p>
          <NativeSelect value={storage} onChange={(e) => setStorage(e.target.value)} aria-label="Storage">
            <option value="any">Any</option>
            <option value="room-temp">Room temperature</option>
            <option value="chilled">Chilled</option>
            <option value="frozen">Frozen</option>
            <option value="hot-holding">Hot holding</option>
          </NativeSelect>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">City</p>
          <NativeSelect value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
            <option value="any">All cities</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </NativeSelect>
        </div>
        {(cats.length > 0 || storage !== "any" || city !== "any" || q) && (
          <button className="text-xs font-semibold text-brand-700 hover:underline cursor-pointer" onClick={() => { setCats([]); setStorage("any"); setCity("any"); setQ(""); }}>
            Clear all filters
          </button>
        )}
      </aside>

      <div>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search rice, bread, vegetables…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" aria-label="Search listings" />
          </div>
          <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="sm:w-52" aria-label="Sort">
            <option value="deadline">Pickup deadline: soonest</option>
            <option value="newest">Newest first</option>
            <option value="quantity">Most available</option>
          </NativeSelect>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">{filtered.length} listing{filtered.length === 1 ? "" : "s"} accepting requests</p>
        {filtered.length ? (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((v, i) => <DonationCard key={v.donation.id} view={v} nowIso={nowIso} index={i} />)}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed py-16 text-center text-sm text-muted-foreground">
            {views.length ? "No listings match these filters." : "No food is listed right now. Donors usually post in the late afternoon."}
          </div>
        )}
      </div>
    </div>
  );
}
