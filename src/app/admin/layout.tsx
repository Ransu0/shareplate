import { DashboardShell, type Role } from "@/components/dashboard/dashboard-shell";
import { donorMemberships, recipientMemberships, requireAdmin } from "@/server/auth/context";

/* Admin access comes from the platform_admins table, assigned only through SQL. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const viewer = await requireAdmin();
  const otherRoles: Role[] = [...(donorMemberships(viewer).length ? ["donor" as const] : []), ...(recipientMemberships(viewer).length ? ["recipient" as const] : []), ...(viewer.isVolunteer ? ["volunteer" as const] : [])];
  return (
    <DashboardShell role="admin" user={{ name: viewer.displayName, roleLabel: "Platform administrator" }} org={null} orgOptions={[]} otherRoles={otherRoles} notifications={[]}>
      {children}
    </DashboardShell>
  );
}
