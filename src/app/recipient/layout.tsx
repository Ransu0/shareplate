import { DashboardShell, type Role } from "@/components/dashboard/dashboard-shell";
import { donorMemberships, requireRecipient } from "@/server/auth/context";
import { listNotifications } from "@/server/repositories/platform";

/* Role is resolved on the server from the session and active memberships. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { viewer, membership, org, options } = await requireRecipient();
  const notifications = await listNotifications();
  const otherRoles: Role[] = [...(donorMemberships(viewer).length ? ["donor" as const] : []), ...(viewer.isVolunteer ? ["volunteer" as const] : []), ...(viewer.isAdmin ? ["admin" as const] : [])];
  return (
    <DashboardShell role="recipient" user={{ name: viewer.displayName, roleLabel: membership.role }} org={org} orgOptions={options.map((o) => o.org)} otherRoles={otherRoles} notifications={notifications}>
      {children}
    </DashboardShell>
  );
}
