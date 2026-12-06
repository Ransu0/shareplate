"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/primitives";
import { registerVolunteer } from "@/server/actions/volunteers";

export function VolunteerSetupForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
      <Truck className="mb-4 size-9 text-brand-600" />
      <h1 className="text-2xl font-bold">Set up your volunteer profile</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your area helps us show nearby delivery tasks. Exact addresses appear only after you accept a task.</p>
      <form className="mt-7 space-y-4" onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setError(null);
        start(async () => {
          const result = await registerVolunteer({ city: form.get("city"), barangay: form.get("barangay"), availability: form.get("availability") });
          if (!result.ok) return setError(result.error);
          router.push("/volunteer");
          router.refresh();
        });
      }}>
        <div className="space-y-1.5"><Label htmlFor="city">City</Label><Input id="city" name="city" required minLength={2} maxLength={80} /></div>
        <div className="space-y-1.5"><Label htmlFor="barangay">Barangay</Label><Input id="barangay" name="barangay" maxLength={80} /></div>
        <div className="space-y-1.5"><Label htmlFor="availability">Availability</Label><Textarea id="availability" name="availability" maxLength={300} placeholder="Example: Weekdays after 5 PM; weekends" /></div>
        {error && <p className="rounded-lg bg-[#fdeeea] p-3 text-sm text-[#8f2f1a]" role="alert">{error}</p>}
        <Button className="w-full" size="lg" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Start volunteering</Button>
      </form>
    </div>
  );
}
