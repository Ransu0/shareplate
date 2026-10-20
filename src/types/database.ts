// Generated from the live Supabase schema (project deazjmnetgtcgswvkcae).
// Regenerate after migrations:  npx supabase gen types typescript --project-id deazjmnetgtcgswvkcae > src/types/database.ts
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type ClaimRow = {
  approved_quantity: number | null
  created_at: string
  decision_reason: string | null
  donation_id: string
  id: string
  idempotency_key: string
  note: string
  recipient_organization_id: string
  requested_by: string | null
  requested_quantity: number
  status: Database["public"]["Enums"]["claim_status"]
  updated_at: string
}
type ClaimSetof = { from: "*"; to: "claims"; isOneToOne: true; isSetofReturn: false }

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_generations: {
        Row: {
          created_at: string
          id: string
          provider_model: string
          related_entity_id: string | null
          related_entity_type: string | null
          requested_by: string | null
          reviewed_at: string | null
          status: string
          task_type: string
        }
        Insert: {
          created_at?: string
          id?: string
          provider_model: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          status: string
          task_type: string
        }
        Update: Partial<Database["public"]["Tables"]["ai_generations"]["Insert"]>
        Relationships: [
          { foreignKeyName: "ai_generations_requested_by_fkey"; columns: ["requested_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: number
          safe_change_metadata: Json
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: never
          safe_change_metadata?: Json
        }
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Insert"]>
        Relationships: []
      }
      claims: {
        Row: ClaimRow
        Insert: {
          approved_quantity?: number | null
          created_at?: string
          decision_reason?: string | null
          donation_id: string
          id?: string
          idempotency_key: string
          note?: string
          recipient_organization_id: string
          requested_by?: string | null
          requested_quantity: number
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["claims"]["Insert"]>
        Relationships: [
          { foreignKeyName: "claims_donation_id_fkey"; columns: ["donation_id"]; isOneToOne: false; referencedRelation: "donations"; referencedColumns: ["id"] },
          { foreignKeyName: "claims_recipient_organization_id_fkey"; columns: ["recipient_organization_id"]; isOneToOne: false; referencedRelation: "organizations"; referencedColumns: ["id"] },
          { foreignKeyName: "claims_requested_by_fkey"; columns: ["requested_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      distribution_records: {
        Row: {
          claim_id: string
          created_at: string
          distributed_at: string
          id: string
          idempotency_key: string
          notes: string
          quantity_distributed: number
          recipient_count: number | null
          recorded_by: string | null
        }
        Insert: {
          claim_id: string
          created_at?: string
          distributed_at?: string
          id?: string
          idempotency_key: string
          notes?: string
          quantity_distributed: number
          recipient_count?: number | null
          recorded_by?: string | null
        }
        Update: Partial<Database["public"]["Tables"]["distribution_records"]["Insert"]>
        Relationships: [
          { foreignKeyName: "distribution_records_claim_id_fkey"; columns: ["claim_id"]; isOneToOne: false; referencedRelation: "claims"; referencedColumns: ["id"] },
          { foreignKeyName: "distribution_records_recorded_by_fkey"; columns: ["recorded_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      donation_images: {
        Row: { created_at: string; donation_id: string; id: string; sort_order: number; storage_path: string }
        Insert: { created_at?: string; donation_id: string; id?: string; sort_order?: number; storage_path: string }
        Update: Partial<Database["public"]["Tables"]["donation_images"]["Insert"]>
        Relationships: [
          { foreignKeyName: "donation_images_donation_id_fkey"; columns: ["donation_id"]; isOneToOne: false; referencedRelation: "donations"; referencedColumns: ["id"] },
        ]
      }
      donation_private: {
        Row: { contact_name: string; contact_phone: string; donation_id: string; handling_notes: string; pickup_address: string }
        Insert: { contact_name?: string; contact_phone?: string; donation_id: string; handling_notes?: string; pickup_address?: string }
        Update: Partial<Database["public"]["Tables"]["donation_private"]["Insert"]>
        Relationships: [
          { foreignKeyName: "donation_private_donation_id_fkey"; columns: ["donation_id"]; isOneToOne: true; referencedRelation: "donations"; referencedColumns: ["id"] },
        ]
      }
      donations: {
        Row: {
          allergens: string[]
          category: Database["public"]["Enums"]["food_category"]
          closed_at: string | null
          created_at: string
          created_by: string | null
          description: string
          donor_organization_id: string
          id: string
          pickup_area: string
          pickup_deadline: string
          pickup_window_start: string
          prepared_at: string | null
          published_at: string | null
          quantity_total: number
          status: Database["public"]["Enums"]["donation_status"]
          status_before_hold: Database["public"]["Enums"]["donation_status"] | null
          storage_requirements: Database["public"]["Enums"]["storage_requirement"]
          title: string
          unit: Database["public"]["Enums"]["quantity_unit"]
          updated_at: string
        }
        Insert: {
          allergens?: string[]
          category: Database["public"]["Enums"]["food_category"]
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          donor_organization_id: string
          id?: string
          pickup_area: string
          pickup_deadline: string
          pickup_window_start: string
          prepared_at?: string | null
          published_at?: string | null
          quantity_total: number
          status?: Database["public"]["Enums"]["donation_status"]
          status_before_hold?: Database["public"]["Enums"]["donation_status"] | null
          storage_requirements: Database["public"]["Enums"]["storage_requirement"]
          title: string
          unit: Database["public"]["Enums"]["quantity_unit"]
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["donations"]["Insert"]>
        Relationships: [
          { foreignKeyName: "donations_created_by_fkey"; columns: ["created_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "donations_donor_organization_id_fkey"; columns: ["donor_organization_id"]; isOneToOne: false; referencedRelation: "organizations"; referencedColumns: ["id"] },
        ]
      }
      moderation_reports: {
        Row: {
          created_at: string
          details: string
          donation_id: string
          id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reported_by_org: string | null
          reported_by_user: string | null
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
        }
        Insert: {
          created_at?: string
          details: string
          donation_id: string
          id?: string
          reason: Database["public"]["Enums"]["report_reason"]
          reported_by_org?: string | null
          reported_by_user?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Update: Partial<Database["public"]["Tables"]["moderation_reports"]["Insert"]>
        Relationships: [
          { foreignKeyName: "moderation_reports_donation_id_fkey"; columns: ["donation_id"]; isOneToOne: false; referencedRelation: "donations"; referencedColumns: ["id"] },
          { foreignKeyName: "moderation_reports_reported_by_org_fkey"; columns: ["reported_by_org"]; isOneToOne: false; referencedRelation: "organizations"; referencedColumns: ["id"] },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          delivery_status: string
          event_type: string
          id: string
          organization_id: string | null
          payload: Json
          read_at: string | null
          title: string
          user_id: string | null
        }
        Insert: {
          body?: string
          created_at?: string
          delivery_status?: string
          event_type: string
          id?: string
          organization_id?: string | null
          payload?: Json
          read_at?: string | null
          title: string
          user_id?: string | null
        }
        Update: Partial<Database["public"]["Tables"]["notifications"]["Insert"]>
        Relationships: []
      }
      organization_contacts: {
        Row: { address_line: string; contact_name: string; contact_phone: string; organization_id: string; updated_at: string }
        Insert: { address_line?: string; contact_name?: string; contact_phone?: string; organization_id: string; updated_at?: string }
        Update: Partial<Database["public"]["Tables"]["organization_contacts"]["Insert"]>
        Relationships: [
          { foreignKeyName: "organization_contacts_organization_id_fkey"; columns: ["organization_id"]; isOneToOne: true; referencedRelation: "organizations"; referencedColumns: ["id"] },
        ]
      }
      organization_memberships: {
        Row: {
          created_at: string
          id: string
          membership_status: Database["public"]["Enums"]["membership_status"]
          organization_id: string
          role: Database["public"]["Enums"]["membership_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          membership_status?: Database["public"]["Enums"]["membership_status"]
          organization_id: string
          role: Database["public"]["Enums"]["membership_role"]
          user_id: string
        }
        Update: Partial<Database["public"]["Tables"]["organization_memberships"]["Insert"]>
        Relationships: [
          { foreignKeyName: "organization_memberships_organization_id_fkey"; columns: ["organization_id"]; isOneToOne: false; referencedRelation: "organizations"; referencedColumns: ["id"] },
          { foreignKeyName: "organization_memberships_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      organizations: {
        Row: {
          about: string
          barangay: string
          city: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          organization_type: Database["public"]["Enums"]["organization_type"]
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
        }
        Insert: {
          about?: string
          barangay: string
          city: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          organization_type: Database["public"]["Enums"]["organization_type"]
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: Partial<Database["public"]["Tables"]["organizations"]["Insert"]>
        Relationships: []
      }
      pickup_records: {
        Row: {
          actual_pickup_at: string
          claim_id: string
          confirmed_by: string | null
          created_at: string
          handover_notes: string
          id: string
          idempotency_key: string
          quantity_picked_up: number
        }
        Insert: {
          actual_pickup_at?: string
          claim_id: string
          confirmed_by?: string | null
          created_at?: string
          handover_notes?: string
          id?: string
          idempotency_key: string
          quantity_picked_up: number
        }
        Update: Partial<Database["public"]["Tables"]["pickup_records"]["Insert"]>
        Relationships: [
          { foreignKeyName: "pickup_records_claim_id_fkey"; columns: ["claim_id"]; isOneToOne: true; referencedRelation: "claims"; referencedColumns: ["id"] },
        ]
      }
      platform_admins: {
        Row: { granted_at: string; granted_by: string; user_id: string }
        Insert: { granted_at?: string; granted_by?: string; user_id: string }
        Update: Partial<Database["public"]["Tables"]["platform_admins"]["Insert"]>
        Relationships: []
      }
      profiles: {
        Row: { account_status: string; created_at: string; display_name: string; id: string; phone: string | null }
        Insert: { account_status?: string; created_at?: string; display_name: string; id: string; phone?: string | null }
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>
        Relationships: []
      }
      verification_applications: {
        Row: {
          decision_reason: string | null
          document_paths: string[]
          id: string
          organization_id: string
          reviewed_at: string | null
          reviewer_id: string | null
          status: Database["public"]["Enums"]["application_status"]
          submitted_at: string
          submitted_by: string | null
        }
        Insert: {
          decision_reason?: string | null
          document_paths?: string[]
          id?: string
          organization_id: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string
          submitted_by?: string | null
        }
        Update: Partial<Database["public"]["Tables"]["verification_applications"]["Insert"]>
        Relationships: [
          { foreignKeyName: "verification_applications_organization_id_fkey"; columns: ["organization_id"]; isOneToOne: false; referencedRelation: "organizations"; referencedColumns: ["id"] },
          { foreignKeyName: "verification_applications_submitted_by_fkey"; columns: ["submitted_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cancel_claim: { Args: { p_claim: string; p_reason?: string }; Returns: ClaimRow; SetofOptions: ClaimSetof }
      create_claim: {
        Args: { p_donation: string; p_idempotency_key: string; p_note: string; p_quantity: number; p_recipient_org: string }
        Returns: ClaimRow
        SetofOptions: ClaimSetof
      }
      create_donation: {
        Args: {
          p_allergens: string[]
          p_category: Database["public"]["Enums"]["food_category"]
          p_contact_name?: string
          p_contact_phone?: string
          p_deadline: string
          p_description: string
          p_handling_notes?: string
          p_org: string
          p_pickup_address?: string
          p_pickup_area: string
          p_prepared_at: string | null
          p_publish?: boolean
          p_quantity: number
          p_storage: Database["public"]["Enums"]["storage_requirement"]
          p_title: string
          p_unit: Database["public"]["Enums"]["quantity_unit"]
          p_window_start: string
        }
        Returns: string
      }
      decide_verification: { Args: { p_application: string; p_approve: boolean; p_reason?: string }; Returns: undefined }
      donation_availability: {
        Args: { p_ids: string[] }
        Returns: { available: number; donation_id: string; open_requests: number; quantity_total: number; reserved: number }[]
      }
      donor_update_donation_status: {
        Args: { p_action: string; p_donation: string }
        Returns: Database["public"]["Enums"]["donation_status"]
      }
      impact_by_unit: {
        Args: { p_org?: string }
        Returns: {
          completed_donations: number
          distributed: number
          listed: number
          rescued: number
          reserved: number
          unit: Database["public"]["Enums"]["quantity_unit"]
        }[]
      }
      is_platform_admin: { Args: never; Returns: boolean }
      mark_pickup_failed: { Args: { p_claim: string; p_reason: string }; Returns: ClaimRow; SetofOptions: ClaimSetof }
      moderate_report: { Args: { p_action: string; p_note?: string; p_report: string }; Returns: undefined }
      public_impact_totals: {
        Args: never
        Returns: { distributed: number; rescued: number; unit: Database["public"]["Enums"]["quantity_unit"] }[]
      }
      record_distribution: {
        Args: {
          p_claim: string
          p_distributed_at?: string
          p_idempotency_key: string
          p_notes: string
          p_quantity: number
          p_recipient_count: number | null
        }
        Returns: Database["public"]["Tables"]["distribution_records"]["Row"]
        SetofOptions: { from: "*"; to: "distribution_records"; isOneToOne: true; isSetofReturn: false }
      }
      record_pickup: {
        Args: { p_claim: string; p_idempotency_key: string; p_notes: string; p_quantity: number }
        Returns: Database["public"]["Tables"]["pickup_records"]["Row"]
        SetofOptions: { from: "*"; to: "pickup_records"; isOneToOne: true; isSetofReturn: false }
      }
      register_organization: {
        Args: {
          p_about?: string
          p_address?: string
          p_barangay: string
          p_city: string
          p_contact_name?: string
          p_contact_phone?: string
          p_document_paths?: string[]
          p_name: string
          p_type: Database["public"]["Enums"]["organization_type"]
        }
        Returns: string
      }
      report_listing: {
        Args: { p_details: string; p_donation: string; p_org?: string; p_reason: Database["public"]["Enums"]["report_reason"] }
        Returns: string
      }
      rescued_by_month: {
        Args: { p_months?: number; p_org?: string; p_unit?: Database["public"]["Enums"]["quantity_unit"] }
        Returns: { month: string; rescued: number }[]
      }
      respond_to_claim: {
        Args: { p_accept: boolean; p_approved_quantity?: number; p_claim: string; p_reason?: string }
        Returns: ClaimRow
        SetofOptions: ClaimSetof
      }
      resubmit_verification: { Args: { p_document_paths: string[]; p_org: string }; Returns: string }
      set_organization_suspension: { Args: { p_org: string; p_reason: string; p_suspend: boolean }; Returns: undefined }
    }
    Enums: {
      application_status: "pending" | "approved" | "rejected"
      claim_status: "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED" | "PARTIALLY_PICKED_UP" | "PICKED_UP" | "PICKUP_FAILED" | "DISTRIBUTED"
      donation_status:
        | "DRAFT"
        | "PUBLISHED"
        | "PARTIALLY_RESERVED"
        | "RESERVED"
        | "CONFIRMED"
        | "PARTIALLY_PICKED_UP"
        | "PICKED_UP"
        | "DISTRIBUTION_RECORDED"
        | "COMPLETED"
        | "CANCELLED"
        | "EXPIRED"
        | "FLAGGED_FOR_REVIEW"
      food_category: "prepared-meals" | "bakery" | "produce" | "dairy" | "packaged" | "beverages"
      membership_role: "owner" | "manager" | "coordinator"
      membership_status: "active" | "invited" | "removed"
      organization_type: "donor" | "recipient" | "both"
      quantity_unit: "kg" | "servings" | "packs" | "liters" | "pieces"
      report_reason: "unsafe-food" | "suspicious-listing" | "dispute" | "no-show"
      report_status: "open" | "resolved" | "dismissed"
      storage_requirement: "room-temp" | "chilled" | "frozen" | "hot-holding"
      verification_status: "unverified" | "pending" | "verified" | "rejected" | "suspended"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"]
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T]
