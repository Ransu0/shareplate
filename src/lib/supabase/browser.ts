"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

/* Browser client: used only for file uploads to Storage (guarded by storage policies)
   and nothing that changes business data. Writes go through Server Actions. */
let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

export function createClient() {
  if (!client) {
    client = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );
  }
  return client;
}
