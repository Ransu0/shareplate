import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DeliveryTask } from "@/types/domain";

export async function listDeliveryTasks(taskId?: string): Promise<DeliveryTask[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_delivery_tasks", taskId ? { p_task: taskId } : {});
  if (error) throw error;
  return (data ?? []) as DeliveryTask[];
}
