import Link from "next/link";
import { ArrowRight, BadgeCheck, ClipboardList, HandHeart, PackageCheck, Truck, Users, Utensils } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { HeroLettuce, HeroPlate } from "@/components/shared/food-art";
import { Button } from "@/components/ui/button";
import { DonationCard } from "@/components/donations/donation-card";
import { CategoryBrowser } from "@/components/donations/category-browser";
import { fmtQty } from "@/lib/format";
import { listOpenDonations } from "@/server/repositories/donations";
import { countVerifiedOrganizations, publicImpact } from "@/server/repositories/platform";

export const dynamic = "force-dynamic";

function FeatureIcon({ icon: Icon, accent: Accent }: { icon: typeof Users; accent: typeof Users }) {
  /* Outline "illustration" icon, like the reference's line drawings */
  return (
    <div className="relative mx-auto mb-4 size-16">
      <div className="absolute inset-0 rounded-xl border-2 border-[#8aa3ad] bg-white" />
      <Icon className="absolute left-3 top-3 size-10 text-[#5f7c88]" strokeWidth={1.4} />
      <span className="absolute -bottom-2 -right-2 flex size-8 items-center justify-center rounded-lg border-2 border-[#8aa3ad] bg-brand-50">
        <Accent className="size-4 text-brand-600" strokeWidth={2} />
      </span>
    </div>
  );
}

export default async function HomePage() {
  const [open, impact, partners] = await Promise.all([listOpenDonations({ limit: 40 }), publicImpact(), countVerifiedOrganizations()]);
  const nowIso = new Date().toISOString();
  const latest = [...open].sort((a, b) => (b.donation.published_at ?? "").localeCompare(a.donation.published_at ?? "")).slice(0, 3);
  const impactShown = impact.filter((m) => m.unit !== "pieces");
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-brand-500">
        <SiteHeader overlay />
        <div className="pointer-events-none absolute -bottom-44 -right-24 w-[400px] max-w-none sm:-right-16 md:bottom-auto md:-right-40 md:top-24 md:w-[620px] lg:-right-10 xl:right-[max(-2.5rem,calc((100vw-72rem)/2-9rem))]">
          <HeroPlate className="w-full drop-shadow-2xl" />
        </div>
        <HeroLettuce className="pointer-events-none absolute -bottom-6 left-[18%] hidden w-[420px] md:block" />
        <div className="relative z-10 mx-auto flex min-h-[600px] max-w-6xl items-start px-4 pb-72 pt-28 md:items-center md:pb-24 sm:px-6">
          <div className="max-w-[520px]">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white ring-1 ring-white/30">
              <BadgeCheck className="size-3.5" /> {partners} verified {partners === 1 ? "partner" : "partners"} in Davao Region
            </span>
            <h1 className="text-4xl font-bold leading-tight text-white sm:text-5xl">Rescue Every Plate!</h1>
            <p className="mt-3 text-lg font-medium leading-snug text-brand-50 sm:text-xl">
              Share surplus food with verified community kitchens — before it goes to waste.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="white" size="pill">
                <Link href="/register">Get Started!</Link>
              </Button>
              <Button asChild variant="ghost" size="pill" className="text-white hover:bg-white/15">
                <Link href="/listings">Find food near you <ArrowRight /></Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE ROW */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-4xl gap-10 px-4 py-14 text-center sm:grid-cols-3 sm:px-6">
          {[
            { icon: ClipboardList, accent: BadgeCheck, t: "Verified Partners", d: "Every donor and recipient organization is reviewed before food changes hands." },
            { icon: Truck, accent: PackageCheck, t: "Fast Pickup", d: "Request, confirm and coordinate handover within the pickup window." },
            { icon: Users, accent: HandHeart, t: "Real Impact", d: "See food rescued and meals shared — counted once, by unit." },
          ].map((f) => (
            <div key={f.t}>
              <FeatureIcon icon={f.icon} accent={f.accent} />
              <h3 className="text-sm font-semibold">{f.t}</h3>
              <p className="mx-auto mt-1 max-w-[220px] text-xs leading-relaxed text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* LATEST */}
      <section className="bg-[#fafbfa]">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-semibold">Latest donations from the community</h2>
            <p className="mt-1 text-xs text-muted-foreground">Newly listed surplus food for your kitchen</p>
          </div>
          {latest.length ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {latest.map((v, i) => <DonationCard key={v.donation.id} view={v} nowIso={nowIso} index={i} />)}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed py-14 text-center text-sm text-muted-foreground">No food is listed right now. Donors usually post in the late afternoon.</p>
          )}
          <div className="mt-10 text-center">
            <Button asChild variant="muted" size="pill" className="h-10 px-6 text-xs">
              <Link href="/listings">Find Out More</Link>
            </Button>
          </div>
          <div className="mt-16 h-px bg-border" />
          <div className="mb-8 mt-14 text-center">
            <h2 className="text-2xl font-semibold">Browse donations by category</h2>
            <p className="mt-1 text-xs text-muted-foreground">Find what your kitchen needs with ease</p>
          </div>
          <CategoryBrowser views={open} nowIso={nowIso} />
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-20 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-semibold">How SharePlate works</h2>
            <p className="mt-1 text-xs text-muted-foreground">From surplus to served in four steps</p>
          </div>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Utensils, t: "List surplus", d: "Donors post what's left, with quantity, allergens and a pickup deadline." },
              { icon: HandHeart, t: "Request", d: "Verified recipients request the quantity they can use." },
              { icon: Truck, t: "Pick up", d: "Both sides confirm the handover and the actual quantity collected." },
              { icon: Users, t: "Distribute", d: "Recipients record what was shared, so impact is counted once." },
            ].map((s, i) => (
              <li key={s.t} className="relative rounded-xl border bg-card p-5">
                <span className="absolute right-4 top-4 text-3xl font-bold text-brand-100">{i + 1}</span>
                <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-brand-500 text-white"><s.icon className="size-5" /></span>
                <h3 className="text-sm font-semibold">{s.t}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* IMPACT */}
      <section id="impact" className="scroll-mt-20 bg-brand-50">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-semibold">Food rescued so far</h2>
            <p className="mt-1 text-xs text-muted-foreground">Totals come from confirmed pickup records, grouped by unit — never mixed</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {impactShown.map((m) => (
              <div key={m.unit} className="rounded-xl bg-white p-5 text-center shadow-sm">
                <p className="text-3xl font-bold text-brand-700">{m.rescued.toLocaleString()}</p>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{m.unit} rescued</p>
                <p className="mt-2 text-[11px] text-muted-foreground">{fmtQty(m.distributed, m.unit)} distributed</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl bg-brand-600 px-8 py-10 text-white sm:px-12">
            <div className="absolute -right-10 -top-10 size-48 rounded-full bg-white/10" />
            <div className="absolute -bottom-16 right-24 size-40 rounded-full bg-lime/30" />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <h2 className="text-2xl font-semibold">Have surplus food today?</h2>
                <p className="mt-1 text-sm text-brand-100">List it in two minutes. Verified partners nearby get notified right away.</p>
              </div>
              <div className="flex gap-3">
                <Button asChild variant="white" size="pill"><Link href="/donor/listings/new">Donate Food</Link></Button>
                <Button asChild variant="ghost" size="pill" className="text-white ring-1 ring-white/40 hover:bg-white/10"><Link href="/register?type=recipient">I run a kitchen</Link></Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
