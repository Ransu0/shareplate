import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer, homePathFor } from "@/server/auth/context";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Register" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const viewer = await getViewer();
  if (viewer) redirect(homePathFor(viewer));
  return <RegisterForm initialType={type === "recipient" || type === "volunteer" ? type : "donor"} />;
}
