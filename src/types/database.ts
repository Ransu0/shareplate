// Generated from the live Supabase schema (project deazjmnetgtcgswvkcae).
// Regenerate after migrations:  npx supabase gen types typescript --project-id deazjmnetgtcgswvkcae > src/types/database.ts
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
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
        Update: {
          created_at?: string
          id?: string
          provider_model?: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          status?: string
          task_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_generations_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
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
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: never
          safe_change_metadata?: Json
        }
        Relationships: []
      }
      claims: {
        Row: {
          approved_quantity: number | null
          created_at: string
          decision_reason: string | null
          donation_id: string
          id: string
          idempotency_key: string
          note: string
          pickup_reminder_sent_at: string | null
          recipient_organization_id: string
          requested_by: string | null
          requested_quantity: number
          status: Database["public"]["Enums"]["claim_status"]
          updated_at: string
        }
        Insert: {
          approved_quantity?: number | null
          created_at?: string
          decision_reason?: string | null
          donation_id: string
          id?: string
          idempotency_key: string
          note?: string
          pickup_reminder_sent_at?: string | null
          recipient_organization_id: string
          requested_by?: string | null
          requested_quantity: number
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
        }
        Update: {
          approved_quantity?: number | null
          created_at?: string
          decision_reason?: string | null
          donation_id?: string
          id?: string
          idempotency_key?: string
          note?: string
          pickup_reminder_sent_at?: string | null
          recipient_organization_id?: string
          requested_by?: string | null
          requested_quantity?: number
          status?: Database["public"]["Enums"]["claim_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "claims_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claims_recipient_organization_id_fkey"
            columns: ["recipient_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claims_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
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
        Update: {
          claim_id?: string
          created_at?: string
          distributed_at?: string
          id?: string
          idempotency_key?: string
          notes?: string
          quantity_distributed?: number
          recipient_count?: number | null
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "distribution_records_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "distribution_records_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_images: {
        Row: {
          created_at: string
          donation_id: string
          id: string
          sort_order: number
          storage_path: string
        }
        Insert: {
          created_at?: string
          donation_id: string
          id?: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          created_at?: string
          donation_id?: string
          id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "donation_images_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_private: {
        Row: {
          contact_name: string
          contact_phone: string
          donation_id: string
          handling_notes: string
          pickup_address: string
        }
        Insert: {
          contact_name?: string
          contact_phone?: string
          donation_id: string
          handling_notes?: string
          pickup_address?: string
        }
        Update: {
          contact_name?: string
          contact_phone?: string
          donation_id?: string
          handling_notes?: string
          pickup_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "donation_private_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: true
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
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
          expiry_warning_sent_at: string | null
          id: string
          pickup_area: string
          pickup_deadline: string
          pickup_window_start: string
          prepared_at: string | null
          published_at: string | null
          quantity_total: number
          status: Database["public"]["Enums"]["donation_status"]
          status_before_hold:
            | Database["public"]["Enums"]["donation_status"]
            | null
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
          expiry_warning_sent_at?: string | null
          id?: string
          pickup_area: string
          pickup_deadline: string
          pickup_window_start: string
          prepared_at?: string | null
          published_at?: string | null
          quantity_total: number
          status?: Database["public"]["Enums"]["donation_status"]
          status_before_hold?:
            | Database["public"]["Enums"]["donation_status"]
            | null
          storage_requirements: Database["public"]["Enums"]["storage_requirement"]
          title: string
          unit: Database["public"]["Enums"]["quantity_unit"]
          updated_at?: string
        }
        Update: {
          allergens?: string[]
          category?: Database["public"]["Enums"]["food_category"]
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          donor_organization_id?: string
          expiry_warning_sent_at?: string | null
          id?: string
          pickup_area?: string
          pickup_deadline?: string
          pickup_window_start?: string
          prepared_at?: string | null
          published_at?: string | null
          quantity_total?: number
          status?: Database["public"]["Enums"]["donation_status"]
          status_before_hold?:
            | Database["public"]["Enums"]["donation_status"]
            | null
          storage_requirements?: Database["public"]["Enums"]["storage_requirement"]
          title?: string
          unit?: Database["public"]["Enums"]["quantity_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "donations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_donor_organization_id_fkey"
            columns: ["donor_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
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
        Update: {
          created_at?: string
          details?: string
          donation_id?: string
          id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reported_by_org?: string | null
          reported_by_user?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "moderation_reports_donation_id_fkey"
            columns: ["donation_id"]
            isOneToOne: false
            referencedRelation: "donations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_reports_reported_by_org_fkey"
            columns: ["reported_by_org"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_reports_reported_by_user_fkey"
            columns: ["reported_by_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          delivered_at: string | null
          delivery_attempts: number
          delivery_status: string
          event_type: string
          id: string
          last_delivery_error: string | null
          next_attempt_at: string
          organization_id: string | null
          payload: Json
          read_at: string | null
          title: string
          user_id: string | null
        }
        Insert: {
          body?: string
          created_at?: string
          delivered_at?: string | null
          delivery_attempts?: number
          delivery_status?: string
          event_type: string
          id?: string
          last_delivery_error?: string | null
          next_attempt_at?: string
          organization_id?: string | null
          payload?: Json
          read_at?: string | null
          title: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          delivered_at?: string | null
          delivery_attempts?: number
          delivery_status?: string
          event_type?: string
          id?: string
          last_delivery_error?: string | null
          next_attempt_at?: string
          organization_id?: string | null
          payload?: Json
          read_at?: string | null
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_contacts: {
        Row: {
          address_line: string
          contact_name: string
          contact_phone: string
          organization_id: string
          updated_at: string
        }
        Insert: {
          address_line?: string
          contact_name?: string
          contact_phone?: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          address_line?: string
          contact_name?: string
          contact_phone?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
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
        Update: {
          created_at?: string
          id?: string
          membership_status?: Database["public"]["Enums"]["membership_status"]
          organization_id?: string
          role?: Database["public"]["Enums"]["membership_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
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
        Update: {
          about?: string
          barangay?: string
          city?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          organization_type?: Database["public"]["Enums"]["organization_type"]
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "organizations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
        Update: {
          actual_pickup_at?: string
          claim_id?: string
          confirmed_by?: string | null
          created_at?: string
          handover_notes?: string
          id?: string
          idempotency_key?: string
          quantity_picked_up?: number
        }
        Relationships: [
          {
            foreignKeyName: "pickup_records_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: true
            referencedRelation: "claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pickup_records_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          granted_at: string
          granted_by: string
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_status: string
          created_at: string
          display_name: string
          id: string
          phone: string | null
        }
        Insert: {
          account_status?: string
          created_at?: string
          display_name: string
          id: string
          phone?: string | null
        }
        Update: {
          account_status?: string
          created_at?: string
          display_name?: string
          id?: string
          phone?: string | null
        }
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
        Update: {
          decision_reason?: string | null
          document_paths?: string[]
          id?: string
          organization_id?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string
          submitted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verification_applications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_applications_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_applications_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _audit: {
        Args: {
          p_action: string
          p_entity_id: string
          p_entity_type: string
          p_meta?: Json
        }
        Returns: undefined
      }
      _claim_holding: {
        Args: { p_claim: Database["public"]["Tables"]["claims"]["Row"] }
        Returns: number
      }
      _clean_allergens: { Args: { p_allergens: string[] }; Returns: string[] }
      _donation_holding: { Args: { p_donation: string }; Returns: number }
      _notify_org: {
        Args: {
          p_body: string
          p_event: string
          p_org: string
          p_payload?: Json
          p_title: string
        }
        Returns: undefined
      }
      _refresh_donation_status: {
        Args: { p_donation: string }
        Returns: Database["public"]["Enums"]["donation_status"]
      }
      _require_active_user: { Args: never; Returns: string }
      cancel_claim: {
        Args: { p_claim: string; p_reason?: string }
        Returns: Database["public"]["Tables"]["claims"]["Row"]
        SetofOptions: {
          from: "*"
          to: "claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      check_delivery_secret: { Args: { p_secret: string }; Returns: boolean }
      claim_notification_batch: {
        Args: { p_limit?: number }
        Returns: {
          attempt: number
          body: string
          event_type: string
          id: string
          payload: Json
          recipients: string[]
          title: string
        }[]
      }
      create_claim: {
        Args: {
          p_donation: string
          p_idempotency_key: string
          p_note: string
          p_quantity: number
          p_recipient_org: string
        }
        Returns: Database["public"]["Tables"]["claims"]["Row"]
        SetofOptions: {
          from: "*"
          to: "claims"
          isOneToOne: true
          isSetofReturn: false
        }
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
          p_prepared_at: string | null // nullable in SQL; the generator cannot tell
          p_publish?: boolean
          p_quantity: number
          p_storage: Database["public"]["Enums"]["storage_requirement"]
          p_title: string
          p_unit: Database["public"]["Enums"]["quantity_unit"]
          p_window_start: string
        }
        Returns: string
      }
      decide_verification: {
        Args: { p_application: string; p_approve: boolean; p_reason?: string }
        Returns: undefined
      }
      donation_availability: {
        Args: { p_ids: string[] }
        Returns: {
          available: number
          donation_id: string
          open_requests: number
          quantity_total: number
          reserved: number
        }[]
      }
      donor_update_donation_status: {
        Args: { p_action: string; p_donation: string }
        Returns: Database["public"]["Enums"]["donation_status"]
      }
      expire_due_donations: { Args: never; Returns: number }
      finish_ai_generation: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      has_any_claim_on: { Args: { p_donation: string }; Returns: boolean }
      has_confirmed_claim_on: { Args: { p_donation: string }; Returns: boolean }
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
      is_claim_party: { Args: { p_claim: string }; Returns: boolean }
      is_donation_donor_member: {
        Args: { p_donation: string }
        Returns: boolean
      }
      is_org_member: {
        Args: {
          p_org: string
          p_roles?: Database["public"]["Enums"]["membership_role"][]
        }
        Returns: boolean
      }
      is_platform_admin: { Args: never; Returns: boolean }
      is_volunteer: { Args: never; Returns: boolean }
      is_submitted_document: { Args: { p_path: string }; Returns: boolean }
      mark_ai_generation_reviewed: {
        Args: { p_donation: string; p_id: string }
        Returns: undefined
      }
      mark_pickup_failed: {
        Args: { p_claim: string; p_reason: string }
        Returns: Database["public"]["Tables"]["claims"]["Row"]
        SetofOptions: {
          from: "*"
          to: "claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      moderate_report: {
        Args: { p_action: string; p_note?: string; p_report: string }
        Returns: undefined
      }
      my_org_ids: { Args: never; Returns: string[] }
      public_impact_totals: {
        Args: never
        Returns: {
          distributed: number
          rescued: number
          unit: Database["public"]["Enums"]["quantity_unit"]
        }[]
      }
      record_distribution: {
        Args: {
          p_claim: string
          p_distributed_at?: string
          p_idempotency_key: string
          p_notes: string
          p_quantity: number
          p_recipient_count: number | null // nullable in SQL; the generator cannot tell
        }
        Returns: Database["public"]["Tables"]["distribution_records"]["Row"]
        SetofOptions: {
          from: "*"
          to: "distribution_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_pickup: {
        Args: {
          p_claim: string
          p_idempotency_key: string
          p_notes: string
          p_quantity: number
        }
        Returns: Database["public"]["Tables"]["pickup_records"]["Row"]
        SetofOptions: {
          from: "*"
          to: "pickup_records"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_volunteer: {
        Args: { p_availability?: string; p_barangay?: string; p_city: string }
        Returns: undefined
      }
      get_delivery_tasks: {
        Args: { p_task?: string }
        Returns: {
          claim_id: string
          delivery_address: string | null
          delivery_contact: string | null
          delivery_phone: string | null
          donor_name: string
          pickup_address: string | null
          pickup_area: string
          pickup_contact: string | null
          pickup_deadline: string
          pickup_phone: string | null
          pickup_window_start: string
          quantity: number
          recipient_name: string
          status: string
          task_id: string
          title: string
          unit: Database["public"]["Enums"]["quantity_unit"]
          volunteer_id: string | null
          volunteer_notes: string
        }[]
      }
      accept_delivery_task: { Args: { p_task: string }; Returns: undefined }
      update_delivery_task: {
        Args: { p_notes?: string; p_status: string; p_task: string }
        Returns: undefined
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
        Args: {
          p_details: string
          p_donation: string
          p_org?: string
          p_reason: Database["public"]["Enums"]["report_reason"]
        }
        Returns: string
      }
      report_notification_delivery: {
        Args: { p_error?: string; p_id: string; p_result: string }
        Returns: undefined
      }
      rescued_by_month: {
        Args: {
          p_months?: number
          p_org?: string
          p_unit?: Database["public"]["Enums"]["quantity_unit"]
        }
        Returns: {
          month: string
          rescued: number
        }[]
      }
      respond_to_claim: {
        Args: {
          p_accept: boolean
          p_approved_quantity?: number
          p_claim: string
          p_reason?: string
        }
        Returns: Database["public"]["Tables"]["claims"]["Row"]
        SetofOptions: {
          from: "*"
          to: "claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      resubmit_verification: {
        Args: { p_document_paths: string[]; p_org: string }
        Returns: string
      }
      send_due_reminders: { Args: never; Returns: number }
      trigger_notification_delivery: { Args: never; Returns: number }
      set_organization_suspension: {
        Args: { p_org: string; p_reason: string; p_suspend: boolean }
        Returns: undefined
      }
      start_ai_generation: {
        Args: { p_model: string; p_task: string }
        Returns: string
      }
    }
    Enums: {
      application_status: "pending" | "approved" | "rejected"
      claim_status:
        | "PENDING"
        | "CONFIRMED"
        | "REJECTED"
        | "CANCELLED"
        | "PARTIALLY_PICKED_UP"
        | "PICKED_UP"
        | "PICKUP_FAILED"
        | "DISTRIBUTED"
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
      food_category:
        | "prepared-meals"
        | "bakery"
        | "produce"
        | "dairy"
        | "packaged"
        | "beverages"
      membership_role: "owner" | "manager" | "coordinator"
      membership_status: "active" | "invited" | "removed"
      organization_type: "donor" | "recipient" | "both"
      quantity_unit: "kg" | "servings" | "packs" | "liters" | "pieces"
      report_reason:
        | "unsafe-food"
        | "suspicious-listing"
        | "dispute"
        | "no-show"
      report_status: "open" | "resolved" | "dismissed"
      storage_requirement: "room-temp" | "chilled" | "frozen" | "hot-holding"
      verification_status:
        | "unverified"
        | "pending"
        | "verified"
        | "rejected"
        | "suspended"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      application_status: ["pending", "approved", "rejected"],
      claim_status: [
        "PENDING",
        "CONFIRMED",
        "REJECTED",
        "CANCELLED",
        "PARTIALLY_PICKED_UP",
        "PICKED_UP",
        "PICKUP_FAILED",
        "DISTRIBUTED",
      ],
      donation_status: [
        "DRAFT",
        "PUBLISHED",
        "PARTIALLY_RESERVED",
        "RESERVED",
        "CONFIRMED",
        "PARTIALLY_PICKED_UP",
        "PICKED_UP",
        "DISTRIBUTION_RECORDED",
        "COMPLETED",
        "CANCELLED",
        "EXPIRED",
        "FLAGGED_FOR_REVIEW",
      ],
      food_category: [
        "prepared-meals",
        "bakery",
        "produce",
        "dairy",
        "packaged",
        "beverages",
      ],
      membership_role: ["owner", "manager", "coordinator"],
      membership_status: ["active", "invited", "removed"],
      organization_type: ["donor", "recipient", "both"],
      quantity_unit: ["kg", "servings", "packs", "liters", "pieces"],
      report_reason: [
        "unsafe-food",
        "suspicious-listing",
        "dispute",
        "no-show",
      ],
      report_status: ["open", "resolved", "dismissed"],
      storage_requirement: ["room-temp", "chilled", "frozen", "hot-holding"],
      verification_status: [
        "unverified",
        "pending",
        "verified",
        "rejected",
        "suspended",
      ],
    },
  },
} as const
