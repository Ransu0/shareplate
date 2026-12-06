import { DashboardShell, type Role } from "@/components/dashboard/dashboard-shell";
import { donorMemberships, recipientMemberships, requireViewer } from "@/server/auth/context";
import { listNotifications } from "@/server/repositories/platform";

export default async function VolunteerLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  if (!viewer.isVolunteer) {
    return <main className="mx-auto min-h-screen max-w-xl px-4 py-12 sm:px-6">{children}</main>;
  }
  const notifications = await listNotifications();
  const otherRoles: Role[] = [
    ...(donorMemberships(viewer).length ? ["donor" as const] : []),
    ...(recipientMemberships(viewer).length ? ["recipient" as const] : []),
    ...(viewer.isAdmin ? ["admin" as const] : []),
  ];
  return (
    <DashboardShell role="volunteer" user={{ name: viewer.displayName, roleLabel: "Volunteer" }} org={null} orgOptions={[]} otherRoles={otherRoles} notifications={notifications}>
      {children}
    </DashboardShell>
  );
}
