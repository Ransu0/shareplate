import "server-only";
import { createClient } from "@/lib/supabase/server";
import { decorateOrg } from "@/lib/categories";
import type { AppNotification, AuditLog, Donation, ModerationReport, Organization, Unit, VerificationApplication } from "@/types/domain";
import type { Tables } from "@/types/database";

/* ---------- Notifications (RLS: addressed to me or my organizations) ---------- */
export async function listNotifications(limit = 12): Promise<AppNotification[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}

/* ---------- Impact (plan §8) ---------- */
export interface ImpactRow { unit: Unit; listed: number; reserved: number; rescued: number; distributed: number; completed: number }

export async function impactByUnit(orgId: string | null): Promise<ImpactRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("impact_by_unit", orgId ? { p_org: orgId } : {});
  if (error) throw error;
  return (data ?? []).map((r) => ({
    unit: r.unit, listed: Number(r.listed), reserved: Number(r.reserved), rescued: Number(r.rescued),
    distributed: Number(r.distributed), completed: Number(r.completed_donations),
  }));
}

export async function rescuedByMonth(orgId: string | null, unit: Unit, months = 6) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rescued_by_month", { p_org: orgId ?? undefined, p_unit: unit, p_months: months });
  if (error) throw error;
  return (data ?? []).map((r) => ({ month: r.month, value: Number(r.rescued) }));
}

export async function publicImpact(): Promise<{ unit: Unit; rescued: number; distributed: number }[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_impact_totals");
  return (data ?? []).map((r) => ({ unit: r.unit, rescued: Number(r.rescued), distributed: Number(r.distributed) }));
}

/* ---------- Admin ---------- */
export interface VerificationRow { app: VerificationApplication; org: Organization; submitter: string }

export async function listVerificationApplications(status: "pending" | "decided"): Promise<VerificationRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("verification_applications")
    .select("*, organization:organizations(*), submitter:profiles!verification_applications_submitted_by_fkey(display_name)")
    .order("submitted_at", { ascending: status === "pending" })
    .limit(100);
  q = status === "pending" ? q.eq("status", "pending") : q.neq("status", "pending");
  const { data, error } = await q;
  if (error) throw error;
  type Raw = VerificationApplication & { organization: Tables<"organizations"> | null; submitter: { display_name: string } | null };
  return ((data ?? []) as unknown as Raw[])
    .filter((r) => r.organization)
    .map(({ organization, submitter, ...app }) => ({ app, org: decorateOrg(organization!), submitter: submitter?.display_name ?? "Unknown" }));
}

export interface ReportRow { report: ModerationReport; donation: Donation; donor: Organization; reporter: string }

export async function listReports(onlyOpen: boolean): Promise<ReportRow[]> {
  const supabase = await createClient();
  let q = supabase
    .from("moderation_reports")
    .select("*, donation:donations(*, organization:organizations!donations_donor_organization_id_fkey(*)), reporter_org:organizations!moderation_reports_reported_by_org_fkey(name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (onlyOpen) q = q.eq("status", "open");
  const { data, error } = await q;
  if (error) throw error;
  type Raw = ModerationReport & {
    donation: (Donation & { organization: Tables<"organizations"> | null }) | null;
    reporter_org: { name: string } | null;
  };
  return ((data ?? []) as unknown as Raw[])
    .filter((r) => r.donation?.organization)
    .map(({ donation, reporter_org, ...report }) => {
      const { organization, ...d } = donation!;
      return { report, donation: d, donor: decorateOrg(organization!), reporter: reporter_org?.name ?? "A signed-in member" };
    });
}

export interface AuditRow { log: AuditLog; actor: string }

export async function listAuditLogs(limit = 100): Promise<AuditRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  const ids = Array.from(new Set((data ?? []).map((l) => l.actor_user_id).filter(Boolean))) as string[];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, display_name").in("id", ids) : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.display_name]));
  return (data ?? []).map((log) => ({ log, actor: log.actor_user_id ? (names.get(log.actor_user_id) ?? "Member") : "System" }));
}

export async function adminCounts() {
  const supabase = await createClient();
  const soon = new Date(Date.now() + 6 * 36e5).toISOString();
  const [pending, reports, expiring, verified, total] = await Promise.all([
    supabase.from("verification_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("moderation_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("donations").select("id", { count: "exact", head: true }).in("status", ["PUBLISHED", "PARTIALLY_RESERVED"]).lt("pickup_deadline", soon).gt("pickup_deadline", new Date().toISOString()),
    supabase.from("organizations").select("id", { count: "exact", head: true }).eq("verification_status", "verified"),
    supabase.from("organizations").select("id", { count: "exact", head: true }),
  ]);
  return {
    pendingVerifications: pending.count ?? 0,
    openReports: reports.count ?? 0,
    expiringSoon: expiring.count ?? 0,
    verifiedOrgs: verified.count ?? 0,
    totalOrgs: total.count ?? 0,
  };
}

/** Verified organizations are public (RLS), so this works for anonymous visitors. */
export async function countVerifiedOrganizations() {
  const supabase = await createClient();
  const { count } = await supabase.from("organizations").select("id", { count: "exact", head: true }).eq("verification_status", "verified");
  return count ?? 0;
}
