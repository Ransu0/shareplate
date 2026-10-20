"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const Tabs = TabsPrimitive.Root;

/* Segmented tab bar matching the reference "Browse by category" strip */
export function TabsList({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn("flex w-full overflow-x-auto rounded-md border bg-card [&>*+*]:border-l", className)}
      {...p}
    />
  );
}

export function TabsTrigger({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "flex-1 min-w-28 px-4 py-3 text-xs font-medium text-foreground/80 transition-colors hover:bg-muted data-[state=active]:bg-brand-500 data-[state=active]:text-white data-[state=active]:font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      {...p}
    />
  );
}

/* Underline style for dashboards */
export function TabsListLine({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("flex gap-6 overflow-x-auto whitespace-nowrap border-b", className)} {...p} />;
}
export function TabsTriggerLine({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "-mb-px border-b-2 border-transparent pb-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:border-brand-500 data-[state=active]:text-foreground cursor-pointer",
        className
      )}
      {...p}
    />
  );
}

export const TabsContent = TabsPrimitive.Content;
