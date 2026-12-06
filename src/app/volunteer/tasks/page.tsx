import { PageHeader } from "@/components/dashboard/widgets";
import { DeliveryTaskCard } from "@/components/volunteers/delivery-task-card";
import { requireVolunteer } from "@/server/auth/context";
import { listDeliveryTasks } from "@/server/repositories/volunteers";

export const metadata = { title: "Volunteer delivery tasks" };

export default async function VolunteerTasksPage() {
  await requireVolunteer();
  const tasks = await listDeliveryTasks();
  return (
    <>
      <PageHeader title="Delivery tasks" description="Accept an available task, then update it as you collect and deliver the food." />
      <div className="space-y-4">{tasks.map((task) => <DeliveryTaskCard key={task.task_id} task={task} />)}</div>
      {!tasks.length && <p className="rounded-xl border border-dashed bg-white py-12 text-center text-sm text-muted-foreground">No delivery tasks are available right now.</p>}
    </>
  );
}
