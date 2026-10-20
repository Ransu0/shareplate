import { Lock } from "lucide-react";
import { PageHeader, Panel } from "@/components/dashboard/widgets";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { fmtDateTime } from "@/lib/format";
import { listAuditLogs } from "@/server/repositories/platform";

function summarize(meta: unknown) {
  if (!meta || typeof meta !== "object") return "";
  return Object.entries(meta as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== "")
    .map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ");
}

export default async function AuditPage() {
  const rows = await listAuditLogs(150);
  return (
    <>
      <PageHeader title="Audit log" description="Sensitive actions with actor, target and time. Append-only: entries can't be edited or deleted." />
      <Panel title="Recent events" action={<span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Lock className="size-3" /> Read-only</span>}>
        {rows.length ? (
          <Table>
            <THead><TR><TH>Time</TH><TH>Actor</TH><TH>Action</TH><TH>Target</TH><TH>Details</TH></TR></THead>
            <TBody>
              {rows.map(({ log, actor }) => (
                <TR key={log.id}>
                  <TD className="whitespace-nowrap text-xs text-muted-foreground">{fmtDateTime(log.created_at)}</TD>
                  <TD className="text-xs font-medium">{actor}</TD>
                  <TD><Badge tone="gray" className="font-mono">{log.action}</Badge></TD>
                  <TD className="text-xs">{log.entity_type} · <span className="font-mono">{log.entity_id?.slice(0, 8)}</span></TD>
                  <TD className="text-xs text-muted-foreground">{summarize(log.safe_change_metadata)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No events yet.</p>
        )}
      </Panel>
    </>
  );
}
