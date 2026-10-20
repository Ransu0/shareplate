import type { Metadata } from "next";
import { BadgeCheck, FileLock2, Scale, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <section className="bg-brand-500">
        <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
          <h1 className="text-3xl font-bold text-white">Less waste. More full plates.</h1>
          <p className="mx-auto mt-3 max-w-2xl text-brand-50">
            SharePlate connects bakeries, restaurants, canteens, supermarkets and event organizers with verified charities, shelters, community kitchens and NGOs.
          </p>
        </div>
      </section>
      <div className="mx-auto grid max-w-4xl gap-6 px-4 py-14 sm:grid-cols-2 sm:px-6">
        {[
          { icon: BadgeCheck, id: "verification", t: "Verification first", d: "Organizations submit registration documents. An administrator reviews them before any claim can be made." },
          { icon: FileLock2, t: "Private by default", d: "Verification files live in private storage. Exact pickup addresses and contacts are shared only after a claim is confirmed." },
          { icon: Scale, t: "Honest numbers", d: "Impact is counted once from pickup and distribution records, and reported by unit — kilograms, servings, packs and liters are never mixed." },
          { icon: ShieldCheck, t: "People decide on safety", d: "AI can help draft a listing description, but only donors confirm facts and only policy rules decide eligibility." },
        ].map((f) => (
          <div key={f.t} id={f.id} className="scroll-mt-24 rounded-xl border bg-card p-6">
            <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><f.icon className="size-5" /></span>
            <h2 className="font-semibold">{f.t}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.d}</p>
          </div>
        ))}
      </div>
    </>
  );
}
