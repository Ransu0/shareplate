"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/shared/food-art";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOut } from "@/server/actions/auth";

const NAV = [
  { href: "/listings", label: "Find Food" },
  { href: "/donor/listings/new", label: "Donate Food" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#impact", label: "Impact" },
  { href: "/about", label: "About" },
];

export function SiteHeaderClient({ overlay = false, account }: { overlay?: boolean; account: { name: string; home: string } | null }) {
  const [open, setOpen] = useState(false);
  return (
    <header className={cn("z-40 w-full", overlay ? "absolute inset-x-0 top-0" : "sticky top-0 border-b bg-white/90 backdrop-blur")}>
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="SharePlate home">
          <Logo light={overlay} />
        </Link>
        <nav className="hidden items-center gap-7 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={cn("text-[13px] font-medium transition-opacity hover:opacity-70", overlay ? "text-white" : "text-foreground")}>
              {n.label}
            </Link>
          ))}
          {account ? (
            <>
              <form action={signOut}>
                <button className={cn("text-[13px] font-medium cursor-pointer hover:opacity-70", overlay ? "text-white" : "text-foreground")}>Sign out</button>
              </form>
              <Button asChild size="sm" variant={overlay ? "white" : "default"} className="rounded-full px-5">
                <Link href={account.home}>Dashboard</Link>
              </Button>
            </>
          ) : (
            <>
              <Link href="/login" className={cn("text-[13px] font-medium", overlay ? "text-white" : "text-foreground")}>Login</Link>
              <Button asChild size="sm" variant={overlay ? "white" : "default"} className="rounded-full px-5">
                <Link href="/register">Register</Link>
              </Button>
            </>
          )}
        </nav>
        <button className={cn("lg:hidden", overlay ? "text-white" : "")} onClick={() => setOpen(!open)} aria-label="Toggle menu">
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="mx-4 rounded-xl border bg-white p-3 shadow-lg lg:hidden">
          {[...NAV, ...(account ? [{ href: account.home, label: "Dashboard" }] : [{ href: "/login", label: "Login" }, { href: "/register", label: "Register" }])].map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="block rounded-md px-3 py-2.5 text-sm font-medium hover:bg-muted">
              {n.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
