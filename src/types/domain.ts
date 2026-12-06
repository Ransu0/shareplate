/*
  Domain types derived from the generated database types, plus the small
  view models the UI renders. Field names stay snake_case like the tables.
*/
import type { Enums, Tables } from "./database";

export type DonationStatus = Enums<"donation_status">;
export type ClaimStatus = Enums<"claim_status">;
export type Unit = Enums<"quantity_unit">;
export type CategorySlug = Enums<"food_category">;
export type StorageRequirement = Enums<"storage_requirement">;
export type OrganizationType = Enums<"organization_type">;
export type VerificationStatus = Enums<"verification_status">;
export type MembershipRole = Enums<"membership_role">;
export type ReportReason = Enums<"report_reason">;

export type Donation = Tables<"donations">;
export type DonationPrivate = Tables<"donation_private">;
export type Claim = Tables<"claims">;
export type PickupRecord = Tables<"pickup_records">;
export type DistributionRecord = Tables<"distribution_records">;
export type AppNotification = Tables<"notifications">;
export type AuditLog = Tables<"audit_logs">;
export type VerificationApplication = Tables<"verification_applications">;
export type ModerationReport = Tables<"moderation_reports">;

/** Organization row plus presentation helpers (initials, avatar color). */
export type Organization = Tables<"organizations"> & { initials: string; color: string };

/** A listing as the browse pages render it. */
export interface DonationView {
  donation: Donation;
  org: Organization;
  available: number;
  openRequests: number;
  imageUrl: string | null;
}

export interface Membership {
  role: MembershipRole;
  org: Organization;
}

export interface Viewer {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  isVolunteer: boolean;
  memberships: Membership[];
}

export interface DeliveryTask {
  task_id: string;
  claim_id: string;
  status: string;
  title: string;
  quantity: number;
  unit: Unit;
  pickup_area: string;
  pickup_window_start: string;
  pickup_deadline: string;
  donor_name: string;
  recipient_name: string;
  volunteer_id: string | null;
  pickup_address: string | null;
  pickup_contact: string | null;
  pickup_phone: string | null;
  delivery_address: string | null;
  delivery_contact: string | null;
  delivery_phone: string | null;
  volunteer_notes: string;
}
