import Link from "next/link";
import { Logo } from "@/components/shared/food-art";

export function SiteFooter() {
  return (
    <footer className="bg-brand-900 text-brand-100">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo light />
          <p className="max-w-xs text-sm text-brand-200/80">
            Connecting surplus food from bakeries, restaurants and canteens with verified community kitchens and shelters.
          </p>
        </div>
        {[
          { h: "Platform", l: [["Find Food", "/listings"], ["Donate Food", "/donor/listings/new"], ["How It Works", "/#how-it-works"]] },
          { h: "Organizations", l: [["Register", "/register"], ["Login", "/login"], ["Verification", "/about#verification"]] },
          { h: "Dashboards", l: [["Donor", "/donor"], ["Recipient", "/recipient"], ["Admin", "/admin"]] },
        ].map((c) => (
          <div key={c.h}>
            <h4 className="mb-3 text-sm font-semibold text-white">{c.h}</h4>
            <ul className="space-y-2 text-sm">
              {c.l.map(([label, href]) => (
                <li key={label}><Link href={href} className="text-brand-200/80 hover:text-white">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-brand-200/60">
        © 2026 SharePlate · Food safety is checked by people and policy, never by AI.
      </div>
    </footer>
  );
}
