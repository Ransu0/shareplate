import { redirect } from "next/navigation";
import { requireViewer } from "@/server/auth/context";
import { VolunteerSetupForm } from "./volunteer-setup-form";

export const metadata = { title: "Set up volunteer profile" };

export default async function VolunteerSetupPage() {
  const viewer = await requireViewer();
  if (viewer.isVolunteer) redirect("/volunteer");
  return <VolunteerSetupForm />;
}
