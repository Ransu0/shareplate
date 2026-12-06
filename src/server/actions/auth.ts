"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { firstIssue, signInSchema, signUpSchema } from "@/lib/validation/schemas";
import { homePathFor } from "@/server/auth/context";
import { decorateOrg } from "@/lib/categories";

export type AuthFormState = { error?: string; notice?: string; email?: string } | undefined;

function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error), email: String(formData.get("email") ?? "") };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error || !data.user) {
    const msg = error?.message.toLowerCase().includes("confirm") ? "Confirm your email first. Check your inbox for the link." : "Email or password is incorrect.";
    return { error: msg, email: parsed.data.email };
  }
  // Same client now carries the new session; work out where this user belongs.
  const [admin, volunteer, memberships] = await Promise.all([
    supabase.from("platform_admins").select("user_id").eq("user_id", data.user.id).maybeSingle(),
    supabase.rpc("is_volunteer"),
    supabase.from("organization_memberships").select("role, organization:organizations(*)").eq("user_id", data.user.id).eq("membership_status", "active"),
  ]);
  const home = homePathFor({
    id: data.user.id, email: data.user.email ?? "", displayName: "", isAdmin: Boolean(admin.data), isVolunteer: volunteer.data === true,
    memberships: (memberships.data ?? []).filter((m) => m.organization).map((m) => ({ role: m.role, org: decorateOrg(m.organization!) })),
  });
  redirect(safeNext(parsed.data.next) ?? home);
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error), email: String(formData.get("email") ?? "") };

  const supabase = await createClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.displayName, intended_org_type: parsed.data.orgType },
      emailRedirectTo: `${site}/auth/confirm?next=${parsed.data.orgType === "volunteer" ? "/volunteer/setup" : "/onboarding"}`,
    },
  });
  if (error) {
    return { error: error.message.includes("registered") ? "An account with this email already exists. Sign in instead." : error.message, email: parsed.data.email };
  }
  // With email confirmation on (Supabase default) there is no session yet.
  if (!data.session) {
    return { notice: `We sent a confirmation link to ${parsed.data.email}.`, email: parsed.data.email };
  }
  redirect(parsed.data.orgType === "volunteer" ? "/volunteer/setup" : `/onboarding?type=${parsed.data.orgType}`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
