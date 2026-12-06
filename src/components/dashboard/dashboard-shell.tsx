"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangle, Bell, ClipboardCheck, FileClock, Flag, HandHeart, Home, LayoutDashboard, ListChecks, LogOut, Menu,
  PackagePlus, Route, Search, ShieldCheck, Soup, Store, Truck, X,
} from "lucide-react";
import { Logo } from "@/components/shared/food-art";
import { VerificationBadge } from "@/components/shared/status-badge";
import { NativeSelect, OrgAvatar } from "@/components/ui/primitives";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { signOut } from "@/server/actions/auth";
import { markNotificationsRead } from "@/server/actions/admin";
import { setActiveOrganization } from "@/server/actions/organizations";
import type { AppNotification, Organization } from "@/types/domain";

export type Role = "donor" | "recipient" | "volunteer" | "admin";

const NAV: Record<Role, { href: string; label: string; icon: typeof Home }[]> = {
  donor: [
    { href: "/donor", label: "Overview", icon: LayoutDashboard },
    { href: "/donor/listings", label: "My Listings", icon: Store },
    { href: "/donor/listings/new", label: "New Listing", icon: PackagePlus },
    { href: "/donor/claims", label: "Claim Requests", icon: ListChecks },
  ],
  recipient: [
    { href: "/recipient", label: "Overview", icon: LayoutDashboard },
    { href: "/listings", label: "Find Food", icon: Search },
    { href: "/recipient/claims", label: "My Claims & Pickups", icon: HandHeart },
    { href: "/recipient/distributions", label: "Distributions", icon: Soup },
  ],
  volunteer: [
    { href: "/volunteer", label: "Overview", icon: LayoutDashboard },
    { href: "/volunteer/tasks", label: "Delivery Tasks", icon: Route },
  ],
  admin: [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/verifications", label: "Verifications", icon: ClipboardCheck },
    { href: "/admin/moderation", label: "Moderation", icon: Flag },
    { href: "/admin/audit", label: "Audit Log", icon: FileClock },
  ],
};

export interface ShellProps {
  role: Role;
  user: { name: string; roleLabel: string };
  org: Organization | null;
  orgOptions: Organization[];
  otherRoles: Role[];
  notifications: AppNotification[];
  children: React.ReactNode;
}

export function DashboardShell({ role, user, org, orgOptions, otherRoles, notifications, children }: ShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const unread = notifications.filter((n) => !n.read_at).length;
  const isActive = (href: string) =>
    href === `/${role}` ? pathname === href : pathname.startsWith(href) && !(href === "/donor/listings" && pathname.startsWith("/donor/listings/new"));
  const initials = user.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5"><Link href="/"><Logo /></Link></div>
      <div className="mx-4 mb-4 rounded-xl border bg-white p-3">
        {org ? (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <OrgAvatar initials={org.initials} color={org.color} size={36} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{org.name}</p>
                <VerificationBadge status={org.verification_status} />
              </div>
            </div>
            {orgOptions.length > 1 && (
              <NativeSelect aria-label="Switch organization" className="h-8 text-xs" value={org.id} onChange={(e) => start(() => setActiveOrganization(e.target.value))}>
                {orgOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </NativeSelect>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-full bg-brand-900 text-white">{role === "volunteer" ? <Truck className="size-4" /> : <ShieldCheck className="size-4" />}</span>
            <div><p className="text-sm font-semibold">{role === "volunteer" ? "Volunteer" : "Admin Console"}</p><p className="text-[11px] text-muted-foreground">{role === "volunteer" ? "Individual delivery account" : "Platform-wide access"}</p></div>
          </div>
        )}
      </div>
      <nav className="flex-1 space-y-1 px-3">
        {NAV[role].map((n) => (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors", isActive(n.href) ? "bg-brand-500 text-white shadow-sm" : "text-foreground/75 hover:bg-white hover:text-foreground")}
          >
            <n.icon className="size-4" /> {n.label}
          </Link>
        ))}
      </nav>
      <div className="space-y-1 border-t p-3">
        {otherRoles.length > 0 && <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Switch dashboard</p>}
        {otherRoles.map((r) => (
          <Link key={r} href={`/${r}`} className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium capitalize text-foreground/70 hover:bg-white">{r} dashboard</Link>
        ))}
        <Link href="/" className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-foreground/70 hover:bg-white"><Home className="size-3.5" /> Back to site</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f8f6]">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r bg-sidebar lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-sidebar shadow-xl">
            <button className="absolute right-3 top-4 p-1" onClick={() => setOpen(false)} aria-label="Close menu"><X className="size-5" /></button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu onOpenChange={(o) => { if (!o && unread > 0) start(() => { void markNotificationsRead(); }); }}>
              <DropdownMenuTrigger className="relative rounded-full p-2 hover:bg-muted cursor-pointer" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
                <Bell className="size-5" />
                {unread > 0 && <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-tomato text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                {notifications.length === 0 && <p className="px-2.5 py-6 text-center text-xs text-muted-foreground">Nothing yet. Updates about requests and pickups show up here.</p>}
                {notifications.map((n) => (
                  <DropdownMenuItem key={n.id} className="items-start">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-brand-500")} />
                    <div>
                      <p className="text-sm font-medium">{n.title}</p>
                      <p className="text-xs text-muted-foreground">{n.body}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">{fmtDateTime(n.created_at)}</p>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-muted cursor-pointer">
                <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">{initials}</span>
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-semibold leading-tight">{user.name}</span>
                  <span className="block text-[10px] capitalize text-muted-foreground">{user.roleLabel}</span>
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
                <DropdownMenuItem asChild><Link href="/onboarding">Register an organization</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => start(() => signOut())}><LogOut /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          {org && org.verification_status !== "verified" && (
            <div className="mb-6 flex gap-3 rounded-xl border border-[#f6dca0] bg-[#fff6e3] p-4 text-sm text-[#7a4f00]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                {org.verification_status === "pending"
                  ? `${org.name} is waiting for verification. ${role === "donor" ? "You can save drafts; publishing unlocks once you're verified." : "You can browse food; requests unlock once you're verified."}`
                  : `${org.name} is ${org.verification_status}. Contact the SharePlate team for help.`}
              </span>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
