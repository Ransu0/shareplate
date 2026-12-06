"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Check, HandHeart, Loader2, MailCheck, Store, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { signUp, type AuthFormState } from "@/server/actions/auth";
import { cn } from "@/lib/utils";
import { SignupSteps } from "@/components/shared/signup-steps";

type OrgType = "donor" | "recipient" | "volunteer";

export function RegisterForm({ initialType }: { initialType: OrgType }) {
  const [type, setType] = useState<OrgType>(initialType);
  const [step, setStep] = useState(1);
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUp, undefined);

  if (state?.notice) {
    return (
      <div>
        <h1 className="text-2xl font-bold">Account created</h1>
        <SignupSteps current={3} />
        <div className="mt-8 rounded-2xl bg-brand-50 p-8 text-center">
          <MailCheck className="mx-auto mb-3 size-10 text-brand-600" />
          <h2 className="text-lg font-bold">Check your email</h2>
          <p className="mt-2 text-sm text-muted-foreground">{state.notice}</p>
          <p className="mt-3 text-sm text-muted-foreground">Open the link in this browser. Then you&apos;ll finish setting up your SharePlate profile.</p>
          <p className="mt-6 text-xs text-muted-foreground">Wrong address? <button className="font-semibold text-brand-700 hover:underline cursor-pointer" onClick={() => location.reload()}>Start again</button></p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Join SharePlate</h1>
      <p className="mt-1 text-sm text-muted-foreground">Register an organization or help deliver approved food claims as a volunteer.</p>

      <SignupSteps current={step === 1 ? 1 : 2} />

      {step === 1 ? (
        <div className="mt-8 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { v: "donor" as const, icon: Store, t: "I have surplus food", d: "Bakeries, restaurants, canteens, groceries, event organizers" },
              { v: "recipient" as const, icon: HandHeart, t: "I feed people in need", d: "Charities, shelters, community kitchens, NGOs" },
              { v: "volunteer" as const, icon: Truck, t: "I can deliver food", d: "Individuals who can collect and deliver approved claims" },
            ].map((o) => (
              <button
                type="button"
                key={o.v}
                onClick={() => setType(o.v)}
                aria-pressed={type === o.v}
                className={cn("relative rounded-xl border-2 p-4 text-left transition-colors cursor-pointer", type === o.v ? "border-brand-500 bg-brand-50" : "hover:bg-muted")}
              >
                {type === o.v && <Check className="absolute right-3 top-3 size-4 text-brand-600" />}
                <o.icon className="mb-3 size-6 text-brand-600" />
                <p className="text-sm font-semibold">{o.t}</p>
                <p className="mt-1 text-xs text-muted-foreground">{o.d}</p>
              </button>
            ))}
          </div>
          <Button size="lg" className="w-full" onClick={() => setStep(2)}>Continue</Button>
        </div>
      ) : (
        <form action={action} className="mt-8 space-y-4">
          <input type="hidden" name="orgType" value={type} />
          <div className="space-y-1.5"><Label htmlFor="name">Full name</Label><Input id="name" name="displayName" required autoComplete="name" maxLength={120} /></div>
          <div className="space-y-1.5"><Label htmlFor="email">Work email</Label><Input id="email" name="email" type="email" required autoComplete="email" defaultValue={state?.email} /></div>
          <div className="space-y-1.5">
            <Label htmlFor="pw">Password</Label>
            <Input id="pw" name="password" type="password" minLength={8} required autoComplete="new-password" />
            <p className="text-[11px] text-muted-foreground">At least 8 characters.</p>
          </div>
          {state?.error && <p className="rounded-lg bg-[#fdeeea] p-3 text-sm text-[#8f2f1a]" role="alert">{state.error}</p>}
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(1)}>Back</Button>
            <Button type="submit" size="lg" className="flex-1" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Create account</Button>
          </div>
          <p className="text-[11px] text-muted-foreground">After confirming your email, you&apos;ll finish your organization or volunteer profile.</p>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already registered? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Sign in</Link>
      </p>
    </div>
  );
}
