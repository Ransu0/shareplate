import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { ListingsExplorer } from "@/components/donations/listings-explorer";
import { listOpenDonations } from "@/server/repositories/donations";

export const metadata: Metadata = { title: "Find Food" };
export const dynamic = "force-dynamic";

export default async function ListingsPage() {
  /* Only listings accepting requests are public (RLS: PUBLISHED / PARTIALLY_RESERVED). */
  const views = await listOpenDonations({ limit: 120 });
  return (
    <>
      <SiteHeader />
      <section className="relative overflow-hidden bg-brand-500">
        <div className="absolute -right-16 -top-20 size-72 rounded-full bg-white/10" />
        <div className="absolute bottom-[-6rem] right-48 size-56 rounded-full bg-lime/25" />
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h1 className="text-3xl font-bold text-white">Find Food</h1>
          <p className="mt-1 text-sm text-brand-50">Surplus food from verified donors, sorted by pickup deadline.</p>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <ListingsExplorer views={views} nowIso={new Date().toISOString()} />
      </div>
    </>
  );
}
