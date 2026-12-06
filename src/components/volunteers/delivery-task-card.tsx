"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckCircle2, Clock3, Loader2, MapPin, PackageCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { fmtDateTime, fmtQty } from "@/lib/format";
import { acceptDeliveryTask, updateDeliveryTask } from "@/server/actions/volunteers";
import type { DeliveryTask } from "@/types/domain";

const tone = (status: string): "green" | "amber" | "blue" | "gray" =>
  status === "DELIVERED" ? "green" : status === "PICKED_UP" ? "blue" : status === "ACCEPTED" ? "amber" : "gray";

export function DeliveryTaskCard({ task, compact = false }: { task: DeliveryTask; compact?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const act = (work: () => ReturnType<typeof acceptDeliveryTask>) => {
    setError(null);
    start(async () => {
      const result = await work();
      if (!result.ok) return setError(result.error);
      router.refresh();
    });
  };
  const assigned = task.status !== "AVAILABLE";

  return (
    <article className="rounded-xl border bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/volunteer/tasks/${task.task_id}`} className="font-semibold hover:text-brand-700">{task.title}</Link>
          <p className="mt-1 text-xs text-muted-foreground">{fmtQty(task.quantity, task.unit)} · {task.donor_name} → {task.recipient_name}</p>
        </div>
        <Badge tone={tone(task.status)}>{task.status.replace("_", " ")}</Badge>
      </div>
      <div className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
        <p className="flex gap-2"><MapPin className="mt-0.5 size-3.5 shrink-0" /> {task.pickup_area}</p>
        <p className="flex gap-2"><Clock3 className="mt-0.5 size-3.5 shrink-0" /> {fmtDateTime(task.pickup_window_start)} – {fmtDateTime(task.pickup_deadline)}</p>
      </div>
      {!compact && assigned && (
        <div className="mt-4 grid gap-3 rounded-lg bg-muted/60 p-4 text-xs sm:grid-cols-2">
          <div><p className="font-semibold">Pickup</p><p>{task.pickup_address || "Address unavailable"}</p>{task.pickup_contact && <p>{task.pickup_contact} · {task.pickup_phone}</p>}</div>
          <div><p className="font-semibold">Drop-off</p><p>{task.delivery_address || "Address unavailable"}</p>{task.delivery_contact && <p>{task.delivery_contact} · {task.delivery_phone}</p>}</div>
        </div>
      )}
      {error && <p className="mt-3 text-xs text-tomato" role="alert">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {task.status === "AVAILABLE" && <Button size="sm" disabled={pending} onClick={() => act(() => acceptDeliveryTask(task.task_id))}>{pending ? <Loader2 className="animate-spin" /> : <Truck />} Accept task</Button>}
        {task.status === "ACCEPTED" && <Button size="sm" disabled={pending} onClick={() => act(() => updateDeliveryTask({ taskId: task.task_id, status: "PICKED_UP", notes: "" }))}>{pending ? <Loader2 className="animate-spin" /> : <PackageCheck />} Mark picked up</Button>}
        {task.status === "PICKED_UP" && <Button size="sm" disabled={pending} onClick={() => act(() => updateDeliveryTask({ taskId: task.task_id, status: "DELIVERED", notes: "" }))}>{pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Mark delivered</Button>}
        {compact && <Button asChild size="sm" variant="outline"><Link href={`/volunteer/tasks/${task.task_id}`}>View details</Link></Button>}
      </div>
    </article>
  );
}
