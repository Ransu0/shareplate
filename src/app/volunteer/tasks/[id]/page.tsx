import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/widgets";
import { DeliveryTaskCard } from "@/components/volunteers/delivery-task-card";
import { requireVolunteer } from "@/server/auth/context";
import { listDeliveryTasks } from "@/server/repositories/volunteers";

export default async function VolunteerTaskPage({ params }: { params: Promise<{ id: string }> }) {
  await requireVolunteer();
  const { id } = await params;
  const [task] = await listDeliveryTasks(id);
  if (!task) notFound();
  return (
    <>
      <PageHeader title="Delivery task" description="Contact details are shown only for a task assigned to you." />
      <DeliveryTaskCard task={task} />
    </>
  );
}
