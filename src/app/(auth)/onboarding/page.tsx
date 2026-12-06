import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homePathFor, requireViewer } from "@/server/auth/context";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your organization" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const viewer = await requireViewer();
  const { type } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if ((type ?? data.user?.user_metadata?.intended_org_type) === "volunteer" && !viewer.isVolunteer) redirect("/volunteer/setup");
  const intended = (type ?? data.user?.user_metadata?.intended_org_type) === "recipient" ? "recipient" : "donor";

  return (
    <div>
      {viewer.memberships.length > 0 && (
        <p className="mb-6 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">
          You already belong to {viewer.memberships.map((m) => m.org.name).join(", ")}.{" "}
          <Link href={homePathFor(viewer)} className="font-semibold underline">Go to your dashboard</Link> or register another organization below.
        </p>
      )}
      <OnboardingForm userId={viewer.id} initialType={intended} contactName={viewer.displayName} />
    </div>
  );
}
