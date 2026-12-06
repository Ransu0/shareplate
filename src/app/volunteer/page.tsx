import Link from "next/link";
import { CheckCircle2, ClipboardList, PackageCheck, Truck } from "lucide-react";
import { PageHeader, StatCard } from "@/components/dashboard/widgets";
import { DeliveryTaskCard } from "@/components/volunteers/delivery-task-card";
import { requireVolunteer } from "@/server/auth/context";
import { listDeliveryTasks } from "@/server/repositories/volunteers";

export default async function VolunteerOverview() {
  const viewer = await requireVolunteer();
  const tasks = await listDeliveryTasks();
  const mine = tasks.filter((task) => task.volunteer_id === viewer.id);
  return (
    <>
      <PageHeader title={`Hello, ${viewer.displayName.split(" ")[0]}`} description="Help move approved food claims safely from donors to recipient organizations." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ClipboardList} label="Available tasks" value={tasks.filter((task) => task.status === "AVAILABLE").length} hint="Exact addresses stay private" />
        <StatCard icon={Truck} label="Accepted" value={mine.filter((task) => task.status === "ACCEPTED").length} tone="amber" />
        <StatCard icon={PackageCheck} label="In transit" value={mine.filter((task) => task.status === "PICKED_UP").length} tone="blue" />
        <StatCard icon={CheckCircle2} label="Delivered" value={mine.filter((task) => task.status === "DELIVERED").length} tone="green" />
      </div>
      <div className="mb-4 mt-8 flex items-end justify-between"><div><h2 className="text-lg font-semibold">Your next tasks</h2><p className="text-xs text-muted-foreground">Accepted tasks appear first.</p></div><Link href="/volunteer/tasks" className="text-xs font-semibold text-brand-700 hover:underline">View all</Link></div>
      <div className="grid gap-4 lg:grid-cols-2">
        {tasks.slice(0, 6).map((task) => <DeliveryTaskCard key={task.task_id} task={task} compact />)}
      </div>
      {!tasks.length && <p className="rounded-xl border border-dashed bg-white py-12 text-center text-sm text-muted-foreground">No delivery tasks are available right now.</p>}
    </>
  );
}
