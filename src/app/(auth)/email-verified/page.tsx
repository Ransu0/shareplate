import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Email verified" };

export default async function EmailVerifiedPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next: nextParam } = await searchParams;
  const next =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/onboarding";

  return (
    <div className="text-center">
      <div className="mx-auto mb-6 flex size-24 items-center justify-center rounded-full bg-brand-50">
        <div className="flex size-16 animate-[verified-pop_.45s_ease-out] items-center justify-center rounded-full bg-brand-500 text-white shadow-lg">
          <Check className="size-8" strokeWidth={3} aria-hidden="true" />
        </div>
      </div>

      <h1 className="text-3xl font-bold tracking-tight text-foreground">Email verified!</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
        Your SharePlate account is confirmed. Continue to set up your organization and finish your account.
      </p>

      <Button asChild size="lg" className="mt-8 w-full">
        <Link href={next}>Continue to setup</Link>
      </Button>

      <Button asChild variant="outline" size="lg" className="mt-3 w-full">
        <a href="shareplate://auth/confirmed">Open SharePlate app</a>
      </Button>

      <style>{`
        @keyframes verified-pop {
          0% { transform: scale(.55); opacity: 0; }
          65% { transform: scale(1.08); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
