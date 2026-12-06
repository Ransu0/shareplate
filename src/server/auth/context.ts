import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { decorateOrg } from "@/lib/categories";
import type { Membership, Organization, Viewer } from "@/types/domain";

export const ACTIVE_ORG_COOKIE = "sp_active_org";

/**
 * Resolves the signed-in user from the verified session (getUser hits Auth),
 * then reads admin status and memberships under RLS. Never trusts a client role.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) return null;

  const [profileRes, adminRes, volunteerRes, membershipRes] = await Promise.all([
    supabase.from("profiles").select("display_name, account_status").eq("id", user.id).maybeSingle(),
    supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("is_volunteer"),
    supabase
      .from("organization_memberships")
      .select("role, organization:organizations(*)")
      .eq("user_id", user.id)
      .eq("membership_status", "active"),
  ]);

  if (profileRes.data?.account_status === "suspended") return null;

  const memberships: Membership[] = (membershipRes.data ?? [])
    .filter((m) => m.organization)
    .map((m) => ({ role: m.role, org: decorateOrg(m.organization!) }));

  return {
    id: user.id,
    email: user.email ?? "",
    displayName: profileRes.data?.display_name ?? user.email?.split("@")[0] ?? "Member",
    isAdmin: Boolean(adminRes.data),
    isVolunteer: volunteerRes.data === true,
    memberships,
  };
});

export const donorMemberships = (v: Viewer) => v.memberships.filter((m) => m.org.organization_type !== "recipient");
export const recipientMemberships = (v: Viewer) => v.memberships.filter((m) => m.org.organization_type !== "donor");

export function homePathFor(v: Viewer | null): string {
  if (!v) return "/login";
  if (donorMemberships(v).length) return "/donor";
  if (recipientMemberships(v).length) return "/recipient";
  if (v.isVolunteer) return "/volunteer";
  if (v.isAdmin) return "/admin";
  return "/onboarding";
}

async function pickActive(list: Membership[]): Promise<Membership> {
  const wanted = (await cookies()).get(ACTIVE_ORG_COOKIE)?.value;
  return list.find((m) => m.org.id === wanted) ?? list[0];
}

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}

export async function requireDonor(): Promise<{ viewer: Viewer; membership: Membership; org: Organization; options: Membership[] }> {
  const viewer = await requireViewer();
  const options = donorMemberships(viewer);
  if (!options.length) redirect(homePathFor(viewer) === "/donor" ? "/onboarding" : homePathFor(viewer));
  const membership = await pickActive(options);
  return { viewer, membership, org: membership.org, options };
}

export async function requireRecipient(): Promise<{ viewer: Viewer; membership: Membership; org: Organization; options: Membership[] }> {
  const viewer = await requireViewer();
  const options = recipientMemberships(viewer);
  if (!options.length) redirect(homePathFor(viewer) === "/recipient" ? "/onboarding" : homePathFor(viewer));
  const membership = await pickActive(options);
  return { viewer, membership, org: membership.org, options };
}

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isAdmin) redirect(homePathFor(viewer));
  return viewer;
}

export async function requireVolunteer(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isVolunteer) redirect("/volunteer/setup");
  return viewer;
}
