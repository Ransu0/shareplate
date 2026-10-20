import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  green: "bg-brand-50 text-brand-600",
  amber: "bg-[#fff6e3] text-[#b67600]",
  red: "bg-[#fdeeea] text-tomato",
  blue: "bg-[#eaf3fb] text-sky",
};

export function StatCard({ icon: Icon, label, value, hint, tone = "green" }: { icon: LucideIcon; label: string; value: string | number; hint?: string; tone?: keyof typeof TONES }) {
  return (
    <div className="rounded-xl border bg-white p-5">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className={cn("flex size-9 items-center justify-center rounded-lg", TONES[tone])}><Icon className="size-4" /></span>
      </div>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Panel({ title, description, action, children, className }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-white", className)}>
      <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div>{children}</div>
    </section>
  );
}

/* Single-series bar chart: one hue, 4px rounded tops, per-bar hover tooltip,
   recessive gridlines, one axis. Title names the series so no legend. */
export function BarChart({ data, unit, height = 180 }: { data: { label: string; value: number }[]; unit: string; height?: number }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  /* A "nice" axis top so ticks are round numbers; an empty series still draws an axis. */
  const step = max <= 0 ? 1 : Math.pow(10, Math.floor(Math.log10(max)));
  const top = max <= 0 ? 10 : Math.ceil(max / step) * step;
  const ticks = [0, top / 2, top];
  return (
    <figure>
      <div className="relative flex gap-3" style={{ height }}>
        <div className="flex flex-col justify-between pb-6 text-right text-[10px] text-muted-foreground">
          {[...ticks].reverse().map((t) => <span key={t}>{+t.toFixed(1)}</span>)}
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-x-0 bottom-6 top-0 flex flex-col justify-between">
            {ticks.map((t) => <span key={t} className="block h-px bg-border/70" />)}
          </div>
          <div className="absolute inset-x-0 bottom-0 top-0 flex items-end gap-[2px] px-1">
            {data.map((d) => (
              <div key={d.label} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                <div className="flex w-full flex-1 items-end justify-center pb-0">
                  <div className="relative w-full max-w-10 rounded-t-[4px] bg-brand-500 transition-colors group-hover:bg-brand-700" style={{ height: `${(d.value / top) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}>
                    <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[10px] font-medium text-white group-hover:block">
                      {d.label}: {d.value} {unit}
                    </span>
                  </div>
                </div>
                <span className="mt-1.5 h-4.5 text-[10px] text-muted-foreground">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        {data.map((d) => `${d.label}: ${d.value} ${unit}`).join(", ")}
      </figcaption>
    </figure>
  );
}
