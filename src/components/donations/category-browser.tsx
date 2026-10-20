"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DonationCard } from "@/components/donations/donation-card";
import { CATEGORIES } from "@/lib/categories";
import type { DonationView } from "@/types/domain";
import { Leaf } from "lucide-react";

export function CategoryBrowser({ views, nowIso }: { views: DonationView[]; nowIso: string }) {
  const trending = [...views].sort((a, b) => a.donation.pickup_deadline.localeCompare(b.donation.pickup_deadline)).slice(0, 3);
  const tabs = [
    { slug: "trending", name: "Trending", items: trending },
    ...CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, items: views.filter((v) => v.donation.category === c.slug).slice(0, 3) })),
  ];

  return (
    <Tabs defaultValue="trending" className="w-full">
      <TabsList>
        {tabs.map((t) => (
          <TabsTrigger key={t.slug} value={t.slug}>{t.name}</TabsTrigger>
        ))}
      </TabsList>
      {tabs.map((t) => (
        <TabsContent key={t.slug} value={t.slug} className="mt-8 focus-visible:outline-none">
          {t.items.length ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {t.items.map((v, i) => <DonationCard key={v.donation.id} view={v} nowIso={nowIso} index={i} />)}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-14 text-center text-sm text-muted-foreground">
              <Leaf className="size-6 text-brand-400" />
              No open {t.name.toLowerCase()} listings right now. Check back this evening.
            </div>
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}
