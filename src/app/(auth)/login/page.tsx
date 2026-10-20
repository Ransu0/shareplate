import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer, homePathFor } from "@/server/auth/context";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const viewer = await getViewer();
  if (viewer) redirect(homePathFor(viewer));
  return <LoginForm next={next?.startsWith("/") ? next : undefined} linkError={error === "link"} />;
}
