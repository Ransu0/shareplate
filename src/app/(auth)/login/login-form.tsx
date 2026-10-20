"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/primitives";
import { signIn, type AuthFormState } from "@/server/actions/auth";

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signIn, undefined);
  return (
    <div>
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <p className="mt-1 text-sm text-muted-foreground">Sign in to manage listings, claims and pickups.</p>

      <form action={action} className="mt-8 space-y-4">
        {next && <input type="hidden" name="next" value={next} />}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" placeholder="you@organization.org" autoComplete="email" defaultValue={state?.email} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {(state?.error || linkError) && (
          <p className="rounded-lg bg-[#fdeeea] p-3 text-sm text-[#8f2f1a]" role="alert">
            {state?.error ?? "We couldn't finish signing you in from that link, but your email is probably confirmed. Sign in with your password below. (Email links only complete in the browser you registered in.)"}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Sign in
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        New organization? <Link href="/register" className="font-semibold text-brand-700 hover:underline">Register here</Link>
      </p>
    </div>
  );
}
