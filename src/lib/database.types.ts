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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          meta: NonNullable<Json>
          project_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          meta?: NonNullable<Json>
          project_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          meta?: NonNullable<Json>
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_audience: {
        Row: {
          announcement_id: string
          kind: string
          value: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          kind: string
          value: string
        }
        Update: {
          announcement_id?: string
          kind?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_audience_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_replies: {
        Row: {
          announcement_id: string
          author_id: string | null
          body: string
          created_at: string
          hidden_at: string | null
          id: string
          participant_id: string
          was_masked: boolean
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          author_id?: string | null
          body: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          participant_id: string
          was_masked?: boolean
        }
        Update: {
          announcement_id?: string
          author_id?: string | null
          body?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          participant_id?: string
          was_masked?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "announcement_replies_announcement_id_participant_id_fkey"
            columns: ["announcement_id", "participant_id"]
            isOneToOne: false
            referencedRelation: "announcement_threads"
            referencedColumns: ["announcement_id", "participant_id"]
          },
          {
            foreignKeyName: "announcement_replies_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_reply_originals: {
        Row: {
          original_body: string
          reply_id: string
        }
        ComputedFields: never
        Insert: {
          original_body: string
          reply_id: string
        }
        Update: {
          original_body?: string
          reply_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reply_originals_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: true
            referencedRelation: "announcement_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_seen: {
        Row: {
          announcement_id: string
          seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          seen_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_seen_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_seen_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_threads: {
        Row: {
          admin_read_at: string | null
          announcement_id: string
          created_at: string
          last_admin_reply_at: string | null
          last_reply_at: string
          last_user_reply_at: string | null
          participant_id: string
          user_read_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_read_at?: string | null
          announcement_id: string
          created_at?: string
          last_admin_reply_at?: string | null
          last_reply_at?: string
          last_user_reply_at?: string | null
          participant_id: string
          user_read_at?: string | null
        }
        Update: {
          admin_read_at?: string | null
          announcement_id?: string
          created_at?: string
          last_admin_reply_at?: string | null
          last_reply_at?: string
          last_user_reply_at?: string | null
          participant_id?: string
          user_read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcement_threads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_threads_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          audience: string
          body: string
          created_at: string
          created_by: string | null
          edited_at: string | null
          expires_at: string | null
          id: string
          image_path: string | null
          link_url: string | null
          pinned: boolean
          published_at: string | null
          sort_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body: string
          created_at?: string
          created_by?: string | null
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          image_path?: string | null
          link_url?: string | null
          pinned?: boolean
          published_at?: string | null
          sort_at?: never
          status?: string
          updated_at?: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          created_by?: string | null
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          image_path?: string | null
          link_url?: string | null
          pinned?: boolean
          published_at?: string | null
          sort_at?: never
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      brand_members: {
        Row: {
          brand_id: string
          created_at: string
          member_role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          member_role?: string
          user_id: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          member_role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_members_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_services: {
        Row: {
          brand_id: string
          created_at: string
          ended_at: string | null
          service_key: Database["public"]["Enums"]["service_key"]
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          ended_at?: string | null
          service_key: Database["public"]["Enums"]["service_key"]
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          ended_at?: string | null
          service_key?: Database["public"]["Enums"]["service_key"]
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_services_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_services_service_key_fkey"
            columns: ["service_key"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["key"]
          },
        ]
      }
      brands: {
        Row: {
          city: string | null
          created_at: string
          id: string
          industry: string | null
          instagram_url: string | null
          logo_url: string | null
          name: string
          notes_internal: string | null
          slug: string | null
          status: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          instagram_url?: string | null
          logo_url?: string | null
          name: string
          notes_internal?: string | null
          slug?: string | null
          status?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          instagram_url?: string | null
          logo_url?: string | null
          name?: string
          notes_internal?: string | null
          slug?: string | null
          status?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      campaign_creator_events: {
        Row: {
          actor_id: string | null
          actor_role: string
          campaign_creator_id: string
          created_at: string
          from_status: Database["public"]["Enums"]["cc_status"] | null
          id: string
          to_status: Database["public"]["Enums"]["cc_status"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: string
          campaign_creator_id: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["cc_status"] | null
          id?: string
          to_status: Database["public"]["Enums"]["cc_status"]
        }
        Update: {
          actor_id?: string | null
          actor_role?: string
          campaign_creator_id?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["cc_status"] | null
          id?: string
          to_status?: Database["public"]["Enums"]["cc_status"]
        }
        Relationships: [
          {
            foreignKeyName: "campaign_creator_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_creator_events_campaign_creator_id_fkey"
            columns: ["campaign_creator_id"]
            isOneToOne: false
            referencedRelation: "campaign_creators"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_creator_samples: {
        Row: {
          campaign_creator_id: string
          created_at: string
          id: string
          mime: string | null
          size_bytes: number | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          campaign_creator_id: string
          created_at?: string
          id?: string
          mime?: string | null
          size_bytes?: number | null
          storage_path: string
        }
        Update: {
          campaign_creator_id?: string
          created_at?: string
          id?: string
          mime?: string | null
          size_bytes?: number | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_creator_samples_campaign_creator_id_fkey"
            columns: ["campaign_creator_id"]
            isOneToOne: false
            referencedRelation: "campaign_creators"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_creators: {
        Row: {
          brand_decided_at: string | null
          brand_decided_by: string | null
          brief_override: string | null
          contracted_at: string | null
          created_at: string
          creator_fee: number | null
          creator_id: string
          deliverables_summary: string | null
          id: string
          invited_at: string | null
          notes_internal: string | null
          post_by: string | null
          project_id: string
          promo_code: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["cc_status"]
          updated_at: string
          visible_to_brand: boolean
        }
        ComputedFields: never
        Insert: {
          brand_decided_at?: string | null
          brand_decided_by?: string | null
          brief_override?: string | null
          contracted_at?: string | null
          created_at?: string
          creator_fee?: number | null
          creator_id: string
          deliverables_summary?: string | null
          id?: string
          invited_at?: string | null
          notes_internal?: string | null
          post_by?: string | null
          project_id: string
          promo_code?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["cc_status"]
          updated_at?: string
          visible_to_brand?: boolean
        }
        Update: {
          brand_decided_at?: string | null
          brand_decided_by?: string | null
          brief_override?: string | null
          contracted_at?: string | null
          created_at?: string
          creator_fee?: number | null
          creator_id?: string
          deliverables_summary?: string | null
          id?: string
          invited_at?: string | null
          notes_internal?: string | null
          post_by?: string | null
          project_id?: string
          promo_code?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["cc_status"]
          updated_at?: string
          visible_to_brand?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "campaign_creators_brand_decided_by_fkey"
            columns: ["brand_decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_creators_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_creators_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_admin: {
        Row: {
          admin_notes: string | null
          created_at: string
          creator_id: string
          rating: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          creator_id: string
          rating?: number | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          creator_id?: string
          rating?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_admin_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_applications: {
        Row: {
          city: string | null
          created_at: string
          creator_id: string | null
          email: string | null
          followers: string | null
          full_name: string
          id: string
          instagram_handle: string | null
          message: string | null
          niches: string[]
          notes: string | null
          phone: string | null
          status: string
          tiktok_handle: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          creator_id?: string | null
          email?: string | null
          followers?: string | null
          full_name: string
          id?: string
          instagram_handle?: string | null
          message?: string | null
          niches?: string[]
          notes?: string | null
          phone?: string | null
          status?: string
          tiktok_handle?: string | null
          updated_at?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          creator_id?: string | null
          email?: string | null
          followers?: string | null
          full_name?: string
          id?: string
          instagram_handle?: string | null
          message?: string | null
          niches?: string[]
          notes?: string | null
          phone?: string | null
          status?: string
          tiktok_handle?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_applications_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_private: {
        Row: {
          cnic_last4: string | null
          created_at: string
          creator_id: string
          email: string | null
          followers_exact: Json | null
          instagram_handle: string | null
          legal_name: string | null
          payout_account: Json | null
          payout_method: string | null
          phone: string | null
          rate_card: Json | null
          tiktok_handle: string | null
          updated_at: string
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          cnic_last4?: string | null
          created_at?: string
          creator_id: string
          email?: string | null
          followers_exact?: Json | null
          instagram_handle?: string | null
          legal_name?: string | null
          payout_account?: Json | null
          payout_method?: string | null
          phone?: string | null
          rate_card?: Json | null
          tiktok_handle?: string | null
          updated_at?: string
          youtube_url?: string | null
        }
        Update: {
          cnic_last4?: string | null
          created_at?: string
          creator_id?: string
          email?: string | null
          followers_exact?: Json | null
          instagram_handle?: string | null
          legal_name?: string | null
          payout_account?: Json | null
          payout_method?: string | null
          phone?: string | null
          rate_card?: Json | null
          tiktok_handle?: string | null
          updated_at?: string
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "creator_private_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
        ]
      }
      creators: {
        Row: {
          audience_top_cities: string[]
          audience_women_pct: number | null
          city: string | null
          code: string
          content_styles: string[]
          created_at: string
          engagement_rate: number | null
          follower_range: string | null
          id: string
          niches: string[]
          platforms: Database["public"]["Enums"]["platform"][]
          status: string
          tier: string | null
          updated_at: string
          user_id: string | null
          vetted: boolean
        }
        ComputedFields: never
        Insert: {
          audience_top_cities?: string[]
          audience_women_pct?: number | null
          city?: string | null
          code: string
          content_styles?: string[]
          created_at?: string
          engagement_rate?: number | null
          follower_range?: string | null
          id?: string
          niches?: string[]
          platforms?: Database["public"]["Enums"]["platform"][]
          status?: string
          tier?: string | null
          updated_at?: string
          user_id?: string | null
          vetted?: boolean
        }
        Update: {
          audience_top_cities?: string[]
          audience_women_pct?: number | null
          city?: string | null
          code?: string
          content_styles?: string[]
          created_at?: string
          engagement_rate?: number | null
          follower_range?: string | null
          id?: string
          niches?: string[]
          platforms?: Database["public"]["Enums"]["platform"][]
          status?: string
          tier?: string | null
          updated_at?: string
          user_id?: string | null
          vetted?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "creators_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deliverable_files: {
        Row: {
          created_at: string
          deliverable_id: string
          external_url: string | null
          file_name: string | null
          id: string
          kind: string
          mime: string | null
          note: string | null
          size_bytes: number | null
          storage_path: string | null
          uploaded_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deliverable_id: string
          external_url?: string | null
          file_name?: string | null
          id?: string
          kind?: string
          mime?: string | null
          note?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          uploaded_by?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          deliverable_id?: string
          external_url?: string | null
          file_name?: string | null
          id?: string
          kind?: string
          mime?: string | null
          note?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          uploaded_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "deliverable_files_deliverable_id_fkey"
            columns: ["deliverable_id"]
            isOneToOne: false
            referencedRelation: "deliverables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliverable_files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deliverables: {
        Row: {
          brand_feedback: string | null
          campaign_creator_id: string | null
          caption: string | null
          created_at: string
          creator_feedback: string | null
          current_version: number
          due_date: string | null
          id: string
          internal_feedback: string | null
          kind: string
          list_at: string | null
          platform: Database["public"]["Enums"]["platform"] | null
          project_id: string
          published_at: string | null
          published_url: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scheduled_for: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_feedback?: string | null
          campaign_creator_id?: string | null
          caption?: string | null
          created_at?: string
          creator_feedback?: string | null
          current_version?: number
          due_date?: string | null
          id?: string
          internal_feedback?: string | null
          kind?: string
          list_at?: never
          platform?: Database["public"]["Enums"]["platform"] | null
          project_id: string
          published_at?: string | null
          published_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scheduled_for?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          brand_feedback?: string | null
          campaign_creator_id?: string | null
          caption?: string | null
          created_at?: string
          creator_feedback?: string | null
          current_version?: number
          due_date?: string | null
          id?: string
          internal_feedback?: string | null
          kind?: string
          list_at?: never
          platform?: Database["public"]["Enums"]["platform"] | null
          project_id?: string
          published_at?: string | null
          published_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scheduled_for?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliverables_campaign_creator_id_fkey"
            columns: ["campaign_creator_id"]
            isOneToOne: false
            referencedRelation: "campaign_creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliverables_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliverables_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number | null
          campaign_creator_id: string | null
          created_at: string
          description: string
          id: string
          invoice_id: string
          kind: string
          qty: number
          sort: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount?: never
          campaign_creator_id?: string | null
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          kind: string
          qty?: number
          sort?: number
          unit_price: number
        }
        Update: {
          amount?: never
          campaign_creator_id?: string | null
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          kind?: string
          qty?: number
          sort?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_campaign_creator_id_fkey"
            columns: ["campaign_creator_id"]
            isOneToOne: false
            referencedRelation: "campaign_creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          agency_fee: number
          agency_fee_min: number
          agency_fee_override: number | null
          agency_fee_override_reason: string | null
          agency_fee_pct: number
          amount_paid: number
          billing_snapshot: Json | null
          brand_id: string
          created_at: string
          creator_fees_total: number
          discount: number
          due_date: string | null
          id: string
          internal_notes: string | null
          issue_date: string | null
          issued_by: string | null
          notes: string | null
          number: string | null
          other_total: number
          pdf_path: string | null
          project_id: string | null
          replaces_invoice_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          total: number
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          agency_fee?: number
          agency_fee_min?: number
          agency_fee_override?: number | null
          agency_fee_override_reason?: string | null
          agency_fee_pct?: number
          amount_paid?: number
          billing_snapshot?: Json | null
          brand_id: string
          created_at?: string
          creator_fees_total?: number
          discount?: number
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          issue_date?: string | null
          issued_by?: string | null
          notes?: string | null
          number?: string | null
          other_total?: number
          pdf_path?: string | null
          project_id?: string | null
          replaces_invoice_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          total?: number
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          agency_fee?: number
          agency_fee_min?: number
          agency_fee_override?: number | null
          agency_fee_override_reason?: string | null
          agency_fee_pct?: number
          amount_paid?: number
          billing_snapshot?: Json | null
          brand_id?: string
          created_at?: string
          creator_fees_total?: number
          discount?: number
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          issue_date?: string | null
          issued_by?: string | null
          notes?: string | null
          number?: string | null
          other_total?: number
          pdf_path?: string | null
          project_id?: string | null
          replaces_invoice_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          total?: number
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_replaces_invoice_id_fkey"
            columns: ["replaces_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          brand_id: string | null
          budget_range: string | null
          city: string | null
          company: string | null
          created_at: string
          email: string | null
          id: string
          launch_date: string | null
          message: string | null
          name: string
          next_follow_up: string | null
          notes: string | null
          page: string | null
          phone: string | null
          service_key: Database["public"]["Enums"]["service_key"] | null
          source: string
          status: Database["public"]["Enums"]["lead_status"]
          updated_at: string
          utm: Json | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          brand_id?: string | null
          budget_range?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          launch_date?: string | null
          message?: string | null
          name: string
          next_follow_up?: string | null
          notes?: string | null
          page?: string | null
          phone?: string | null
          service_key?: Database["public"]["Enums"]["service_key"] | null
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
          utm?: Json | null
        }
        Update: {
          assigned_to?: string | null
          brand_id?: string | null
          budget_range?: string | null
          city?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          launch_date?: string | null
          message?: string | null
          name?: string
          next_follow_up?: string | null
          notes?: string | null
          page?: string | null
          phone?: string | null
          service_key?: Database["public"]["Enums"]["service_key"] | null
          source?: string
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
          utm?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      media_kits: {
        Row: {
          contact_line: string | null
          created_at: string
          creator_id: string
          display_name: string | null
          enabled: boolean
          headline: string | null
          show_audience: boolean
          show_city: boolean
          show_engagement: boolean
          show_followers: boolean
          show_niches: boolean
          show_platforms: boolean
          show_styles: boolean
          show_tier: boolean
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_line?: string | null
          created_at?: string
          creator_id: string
          display_name?: string | null
          enabled?: boolean
          headline?: string | null
          show_audience?: boolean
          show_city?: boolean
          show_engagement?: boolean
          show_followers?: boolean
          show_niches?: boolean
          show_platforms?: boolean
          show_styles?: boolean
          show_tier?: boolean
          token?: string
          updated_at?: string
        }
        Update: {
          contact_line?: string | null
          created_at?: string
          creator_id?: string
          display_name?: string | null
          enabled?: boolean
          headline?: string | null
          show_audience?: boolean
          show_city?: boolean
          show_engagement?: boolean
          show_followers?: boolean
          show_niches?: boolean
          show_platforms?: boolean
          show_styles?: boolean
          show_tier?: boolean
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_kits_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: true
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
        ]
      }
      message_file_names: {
        Row: {
          message_id: string
          names: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          message_id: string
          names: NonNullable<Json>
        }
        Update: {
          message_id?: string
          names?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "message_file_names_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_originals: {
        Row: {
          message_id: string
          original_body: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          original_body: string
        }
        Update: {
          message_id?: string
          original_body?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_originals_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachments: NonNullable<Json>
          body: string
          created_at: string
          id: string
          sender_id: string | null
          thread_id: string
          was_masked: boolean
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          body?: string
          created_at?: string
          id?: string
          sender_id?: string | null
          thread_id: string
          was_masked?: boolean
        }
        Update: {
          attachments?: NonNullable<Json>
          body?: string
          created_at?: string
          id?: string
          sender_id?: string | null
          thread_id?: string
          was_masked?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "threads"
            referencedColumns: ["id"]
          },
        ]
      }
      money_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          new_row: Json | null
          old_row: Json | null
          row_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_row?: Json | null
          old_row?: Json | null
          row_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_row?: Json | null
          old_row?: Json | null
          row_id?: string
          table_name?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          method: string
          note: string | null
          proof_path: string | null
          received_at: string
          recorded_by: string | null
          reference: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          method: string
          note?: string | null
          proof_path?: string | null
          received_at?: string
          recorded_by?: string | null
          reference?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          method?: string
          note?: string | null
          proof_path?: string | null
          received_at?: string
          recorded_by?: string | null
          reference?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount: number
          campaign_creator_id: string | null
          created_at: string
          creator_id: string
          due_date: string | null
          id: string
          method: string | null
          note: string | null
          paid_at: string | null
          paid_by: string | null
          project_id: string | null
          proof_path: string | null
          reference: string | null
          status: Database["public"]["Enums"]["payout_status"]
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          campaign_creator_id?: string | null
          created_at?: string
          creator_id: string
          due_date?: string | null
          id?: string
          method?: string | null
          note?: string | null
          paid_at?: string | null
          paid_by?: string | null
          project_id?: string | null
          proof_path?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["payout_status"]
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          campaign_creator_id?: string | null
          created_at?: string
          creator_id?: string
          due_date?: string | null
          id?: string
          method?: string | null
          note?: string | null
          paid_at?: string | null
          paid_by?: string | null
          project_id?: string | null
          proof_path?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["payout_status"]
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payouts_campaign_creator_id_fkey"
            columns: ["campaign_creator_id"]
            isOneToOne: false
            referencedRelation: "campaign_creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payouts_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          last_seen_at: string | null
          must_change_password: boolean
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          status: Database["public"]["Enums"]["account_status"]
          theme: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          last_seen_at?: string | null
          must_change_password?: boolean
          phone?: string | null
          role: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["account_status"]
          theme?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          last_seen_at?: string | null
          must_change_password?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["account_status"]
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      project_stage_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          from_stage: string | null
          id: string
          project_id: string
          to_stage: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          from_stage?: string | null
          id?: string
          project_id: string
          to_stage: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          from_stage?: string | null
          id?: string
          project_id?: string
          to_stage?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_stage_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_stage_history_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          agency_fee_min: number
          agency_fee_pct: number
          archived_at: string | null
          brand_id: string
          brief: NonNullable<Json>
          budget_creator_fees: number | null
          created_at: string
          due_date: string | null
          id: string
          internal_notes: string | null
          owner_id: string | null
          service_key: Database["public"]["Enums"]["service_key"]
          slug: string
          stage: string
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          title: string
          updated_at: string
          visible_to_brand: boolean
        }
        ComputedFields: never
        Insert: {
          agency_fee_min?: number
          agency_fee_pct?: number
          archived_at?: string | null
          brand_id: string
          brief?: NonNullable<Json>
          budget_creator_fees?: number | null
          created_at?: string
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          owner_id?: string | null
          service_key: Database["public"]["Enums"]["service_key"]
          slug: string
          stage: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          title: string
          updated_at?: string
          visible_to_brand?: boolean
        }
        Update: {
          agency_fee_min?: number
          agency_fee_pct?: number
          archived_at?: string | null
          brand_id?: string
          brief?: NonNullable<Json>
          budget_creator_fees?: number | null
          created_at?: string
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          owner_id?: string | null
          service_key?: Database["public"]["Enums"]["service_key"]
          slug?: string
          stage?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          title?: string
          updated_at?: string
          visible_to_brand?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "projects_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_files: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          report_id: string
          sort: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          report_id: string
          sort?: number
          storage_path: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          report_id?: string
          sort?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_files_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      report_metrics: {
        Row: {
          campaign_creator_id: string | null
          comments: number | null
          created_at: string
          deliverable_id: string | null
          id: string
          impressions: number | null
          internal_cost: number | null
          label: string | null
          likes: number | null
          link_clicks: number | null
          notes: string | null
          platform: Database["public"]["Enums"]["platform"] | null
          profile_visits: number | null
          promo_orders: number | null
          promo_revenue: number | null
          reach: number | null
          report_id: string
          saves: number | null
          shares: number | null
          sort: number
          updated_at: string
          views: number | null
        }
        ComputedFields: never
        Insert: {
          campaign_creator_id?: string | null
          comments?: number | null
          created_at?: string
          deliverable_id?: string | null
          id?: string
          impressions?: number | null
          internal_cost?: number | null
          label?: string | null
          likes?: number | null
          link_clicks?: number | null
          notes?: string | null
          platform?: Database["public"]["Enums"]["platform"] | null
          profile_visits?: number | null
          promo_orders?: number | null
          promo_revenue?: number | null
          reach?: number | null
          report_id: string
          saves?: number | null
          shares?: number | null
          sort?: number
          updated_at?: string
          views?: number | null
        }
        Update: {
          campaign_creator_id?: string | null
          comments?: number | null
          created_at?: string
          deliverable_id?: string | null
          id?: string
          impressions?: number | null
          internal_cost?: number | null
          label?: string | null
          likes?: number | null
          link_clicks?: number | null
          notes?: string | null
          platform?: Database["public"]["Enums"]["platform"] | null
          profile_visits?: number | null
          promo_orders?: number | null
          promo_revenue?: number | null
          reach?: number | null
          report_id?: string
          saves?: number | null
          shares?: number | null
          sort?: number
          updated_at?: string
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "report_metrics_campaign_creator_id_fkey"
            columns: ["campaign_creator_id"]
            isOneToOne: false
            referencedRelation: "campaign_creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_metrics_deliverable_id_fkey"
            columns: ["deliverable_id"]
            isOneToOne: false
            referencedRelation: "deliverables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_metrics_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          billed_creator_fees: number | null
          billed_mira_fee: number | null
          created_at: string
          highlights: NonNullable<Json>
          id: string
          pdf_path: string | null
          period_end: string
          period_start: string
          project_id: string
          published_at: string | null
          published_by: string | null
          status: string
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billed_creator_fees?: number | null
          billed_mira_fee?: number | null
          created_at?: string
          highlights?: NonNullable<Json>
          id?: string
          pdf_path?: string | null
          period_end: string
          period_start: string
          project_id: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          billed_creator_fees?: number | null
          billed_mira_fee?: number | null
          created_at?: string
          highlights?: NonNullable<Json>
          id?: string
          pdf_path?: string | null
          period_end?: string
          period_start?: string
          project_id?: string
          published_at?: string | null
          published_by?: string | null
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_teasers: {
        Row: {
          body: string | null
          brand_id: string
          created_at: string
          headline: string | null
          is_visible: boolean
          service_key: Database["public"]["Enums"]["service_key"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          brand_id: string
          created_at?: string
          headline?: string | null
          is_visible?: boolean
          service_key: Database["public"]["Enums"]["service_key"]
          updated_at?: string
        }
        Update: {
          body?: string | null
          brand_id?: string
          created_at?: string
          headline?: string | null
          is_visible?: boolean
          service_key?: Database["public"]["Enums"]["service_key"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_teasers_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_teasers_service_key_fkey"
            columns: ["service_key"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["key"]
          },
        ]
      }
      services: {
        Row: {
          is_core: boolean
          key: Database["public"]["Enums"]["service_key"]
          name: string
          sort: number
          tagline: string | null
        }
        ComputedFields: never
        Insert: {
          is_core?: boolean
          key: Database["public"]["Enums"]["service_key"]
          name: string
          sort: number
          tagline?: string | null
        }
        Update: {
          is_core?: boolean
          key?: Database["public"]["Enums"]["service_key"]
          name?: string
          sort?: number
          tagline?: string | null
        }
        Relationships: []
      }
      thread_reads: {
        Row: {
          last_read_at: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_read_at?: string
          thread_id: string
          user_id: string
        }
        Update: {
          last_read_at?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_reads_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thread_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      threads: {
        Row: {
          archived: boolean
          brand_id: string | null
          created_at: string
          created_by: string | null
          creator_id: string | null
          id: string
          kind: string
          last_message_at: string | null
          project_id: string | null
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          brand_id?: string | null
          created_at?: string
          created_by?: string | null
          creator_id?: string | null
          id?: string
          kind: string
          last_message_at?: string | null
          project_id?: string | null
          subject?: string | null
        }
        Update: {
          archived?: boolean
          brand_id?: string | null
          created_at?: string
          created_by?: string | null
          creator_id?: string | null
          id?: string
          kind?: string
          last_message_at?: string | null
          project_id?: string | null
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "threads_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "threads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "threads_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "threads_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      report_metrics_calc: {
        Row: {
          billed_cpv: number | null
          billed_fee: number | null
          billed_roas: number | null
          campaign_creator_id: string | null
          comments: number | null
          created_at: string | null
          deliverable_id: string | null
          engagement_rate: number | null
          engagements: number | null
          id: string | null
          impressions: number | null
          internal_cost: number | null
          internal_cpv: number | null
          internal_roas: number | null
          label: string | null
          likes: number | null
          link_clicks: number | null
          notes: string | null
          platform: Database["public"]["Enums"]["platform"] | null
          profile_visits: number | null
          promo_orders: number | null
          promo_revenue: number | null
          reach: number | null
          report_id: string | null
          saves: number | null
          shares: number | null
          sort: number | null
          updated_at: string | null
          views: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "report_metrics_campaign_creator_id_fkey"
            columns: ["campaign_creator_id"]
            isOneToOne: false
            referencedRelation: "campaign_creators"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_metrics_deliverable_id_fkey"
            columns: ["deliverable_id"]
            isOneToOne: false
            referencedRelation: "deliverables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_metrics_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_accept_application: {
        Args: { p_application: string; p_city?: string }
        Returns: string
      }
      admin_announcement: {
        Args: { p_id: string }
        Returns: {
          audience: string
          body: string
          cities: string[]
          created_at: string
          edited_at: string
          expires_at: string
          id: string
          image_path: string
          link_url: string
          niches: string[]
          pinned: boolean
          published_at: string
          seen_count: number
          sort_at: string
          status: string
          thread_count: number
          unread_threads: number
        }[]
      }
      admin_announcement_hide_reply: {
        Args: { p_hidden?: boolean; p_reply: string }
        Returns: undefined
      }
      admin_announcement_mark_read: {
        Args: { p_ann: string; p_participant: string }
        Returns: undefined
      }
      admin_announcement_reply: {
        Args: { p_ann: string; p_body: string; p_participant: string }
        Returns: {
          created_at: string
          id: string
        }[]
      }
      admin_announcement_save: {
        Args: {
          p_audience?: string
          p_body: string
          p_cities?: string[]
          p_expires_at?: string
          p_id: string
          p_image_path?: string
          p_link_url?: string
          p_niches?: string[]
          p_notify_again?: boolean
          p_pinned?: boolean
        }
        Returns: string
      }
      admin_announcement_seen_page: {
        Args: {
          p_ann: string
          p_cursor?: Json
          p_filter?: string
          p_limit?: number
        }
        Returns: {
          label: string
          role: string
          seen_at: string
          user_id: string
        }[]
      }
      admin_announcement_set_status: {
        Args: { p_ann: string; p_status: string }
        Returns: undefined
      }
      admin_announcement_stats: {
        Args: { p_ann: string }
        Returns: {
          audience: number
          seen: number
          threads: number
          unread_threads: number
        }[]
      }
      admin_announcement_thread_page: {
        Args: {
          p_ann: string
          p_cursor?: Json
          p_limit?: number
          p_participant: string
        }
        Returns: {
          author_label: string
          body: string
          created_at: string
          from_admin: boolean
          hidden: boolean
          id: string
          original_body: string
          was_masked: boolean
        }[]
      }
      admin_announcement_threads_page: {
        Args: {
          p_ann: string
          p_cursor?: Json
          p_filter?: string
          p_limit?: number
        }
        Returns: {
          label: string
          last_body: string
          last_from_admin: boolean
          last_reply_at: string
          participant_id: string
          reply_count: number
          role: string
          unread: boolean
        }[]
      }
      admin_announcements_page: {
        Args: { p_cursor?: Json; p_limit?: number; p_status?: string }
        Returns: {
          audience: string
          body: string
          cities: string[]
          created_at: string
          edited_at: string
          expires_at: string
          id: string
          image_path: string
          link_url: string
          niches: string[]
          pinned: boolean
          published_at: string
          seen_count: number
          sort_at: string
          status: string
          thread_count: number
          unread_threads: number
        }[]
      }
      admin_approve_account: {
        Args: {
          p_brand_id?: string
          p_city?: string
          p_creator_id?: string
          p_user: string
        }
        Returns: undefined
      }
      admin_brand_members: {
        Args: { p_brand: string }
        Returns: {
          created_at: string
          email: string
          full_name: string
          member_role: string
          must_change_password: boolean
          status: Database["public"]["Enums"]["account_status"]
          user_id: string
        }[]
      }
      admin_brand_notes: { Args: { p_brand: string }; Returns: string }
      admin_convert_lead_to_brand: { Args: { p_lead: string }; Returns: string }
      admin_creator_picker: {
        Args: {
          p_cursor?: Json
          p_limit?: number
          p_search?: string
          p_status?: string
          p_unlinked?: boolean
        }
        Returns: {
          city: string
          code: string
          has_login: boolean
          id: string
          instagram_handle: string
          legal_name: string
          status: string
        }[]
      }
      admin_identity_hits: {
        Args: { p_project: string; p_texts: string[] }
        Returns: string[]
      }
      admin_invite_approved: { Args: { p_project: string }; Returns: number }
      admin_invoice_creator_lines: {
        Args: { p_invoice: string; p_single?: boolean }
        Returns: number
      }
      admin_issue_invoice: {
        Args: { p_due_date?: string; p_invoice: string; p_issue_date?: string }
        Returns: string
      }
      admin_mark_contracted: {
        Args: { p_cc: string; p_signed_on: string }
        Returns: number
      }
      admin_open_thread: {
        Args: { p_brand?: string; p_creator?: string; p_project?: string }
        Returns: string
      }
      admin_overdue_project_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      admin_payout_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          owed: number
          paid_this_month: number
        }[]
      }
      admin_pending_accounts: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      admin_pending_accounts_page: {
        Args: { p_cursor?: Json; p_limit?: number }
        Returns: {
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      admin_project_internal: {
        Args: { p_project: string }
        Returns: {
          agency_fee_min: number
          agency_fee_pct: number
          budget_creator_fees: number
          internal_notes: string
        }[]
      }
      admin_project_paid_ratio: {
        Args: { p_project: string }
        Returns: {
          invoiced: number
          paid: number
          ratio: number
        }[]
      }
      admin_remove_brand_member: {
        Args: { p_brand: string; p_user: string }
        Returns: undefined
      }
      admin_replace_invoice: { Args: { p_invoice: string }; Returns: string }
      admin_set_account_status: {
        Args: {
          p_status: Database["public"]["Enums"]["account_status"]
          p_user: string
        }
        Returns: undefined
      }
      admin_set_cc_status: {
        Args: { p_cc: string; p_to: Database["public"]["Enums"]["cc_status"] }
        Returns: Database["public"]["Enums"]["cc_status"]
      }
      admin_set_invoice_pdf: {
        Args: { p_invoice: string; p_path: string }
        Returns: undefined
      }
      admin_share_shortlist: {
        Args: { p_cc_ids: string[]; p_project: string }
        Returns: number
      }
      admin_today: {
        Args: Record<PropertyKey, never>
        Returns: {
          follow_ups_due: number
          overdue_deliverables: number
          overdue_invoices: number
          payouts_due: number
        }[]
      }
      announcement_feed_page: {
        Args: { p_cursor?: Json; p_limit?: number }
        Returns: {
          body: string
          edited_at: string
          expires_at: string
          has_thread: boolean
          id: string
          image_path: string
          link_url: string
          pinned: boolean
          published_at: string
          seen: boolean
          unread_replies: number
        }[]
      }
      announcement_get: {
        Args: { p_id: string }
        Returns: {
          body: string
          edited_at: string
          expires_at: string
          has_thread: boolean
          id: string
          image_path: string
          link_url: string
          pinned: boolean
          published_at: string
          seen: boolean
          unread_replies: number
        }[]
      }
      announcement_home_card: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          edited_at: string
          expires_at: string
          has_thread: boolean
          id: string
          image_path: string
          link_url: string
          pinned: boolean
          published_at: string
          seen: boolean
          unread_replies: number
        }[]
      }
      announcement_mark_read: { Args: { p_ann: string }; Returns: undefined }
      announcement_mark_seen: { Args: { p_ids: string[] }; Returns: number }
      announcement_my_thread_page: {
        Args: { p_ann: string; p_cursor?: Json; p_limit?: number }
        Returns: {
          body: string
          created_at: string
          from_me: boolean
          id: string
        }[]
      }
      announcement_reply: {
        Args: { p_ann: string; p_body: string }
        Returns: {
          body: string
          created_at: string
          from_me: boolean
          id: string
        }[]
      }
      brand_decide_creator: {
        Args: { p_cc: string; p_decision: string }
        Returns: Database["public"]["Enums"]["cc_status"]
      }
      brand_deliverables: {
        Args: { p_project?: string }
        Returns: {
          brand_feedback: string
          caption: string
          current_version: number
          due_date: string
          files: Json
          id: string
          kind: string
          platform: Database["public"]["Enums"]["platform"]
          project_id: string
          project_slug: string
          project_title: string
          published_at: string
          published_url: string
          reviewed_at: string
          scheduled_for: string
          status: string
          title: string
          updated_at: string
        }[]
      }
      brand_deliverables_page: {
        Args: {
          p_cursor?: Json
          p_kind?: string
          p_limit?: number
          p_platform?: Database["public"]["Enums"]["platform"]
          p_project?: string
          p_statuses?: string[]
        }
        Returns: {
          brand_feedback: string
          caption: string
          current_version: number
          due_date: string
          files: Json
          id: string
          kind: string
          platform: Database["public"]["Enums"]["platform"]
          project_id: string
          project_slug: string
          project_title: string
          published_at: string
          published_url: string
          reviewed_at: string
          scheduled_for: string
          sort_at: string
          status: string
          title: string
          updated_at: string
        }[]
      }
      brand_invoice: {
        Args: { p_invoice: string }
        Returns: {
          agency_fee: number
          amount_paid: number
          balance: number
          billing: Json
          brand_name: string
          creator_fees_total: number
          discount: number
          due_date: string
          has_pdf: boolean
          id: string
          issue_date: string
          notes: string
          number: string
          other_total: number
          project_title: string
          replaced_by: string
          replaces: string
          status: Database["public"]["Enums"]["invoice_status"]
          total: number
        }[]
      }
      brand_invoice_items: {
        Args: { p_invoice: string }
        Returns: {
          amount: number
          description: string
          id: string
          kind: string
          qty: number
          unit_price: number
        }[]
      }
      brand_invoice_payments: {
        Args: { p_invoice: string }
        Returns: {
          amount: number
          id: string
          method: string
          received_at: string
          reference: string
        }[]
      }
      brand_invoice_pdf: { Args: { p_invoice: string }; Returns: string }
      brand_invoice_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance: number
          overdue_count: number
          unpaid_count: number
        }[]
      }
      brand_invoices_page: {
        Args: { p_cursor?: Json; p_limit?: number; p_status?: string }
        Returns: {
          amount_paid: number
          balance: number
          due_date: string
          has_pdf: boolean
          id: string
          issue_date: string
          number: string
          project_title: string
          sent_at: string
          status: Database["public"]["Enums"]["invoice_status"]
          total: number
        }[]
      }
      brand_public: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          instagram_url: string
          logo_url: string
          name: string
        }[]
      }
      brand_report: {
        Args: { p_report: string }
        Returns: {
          billed_creator_fees: number
          billed_mira_fee: number
          billed_total: number
          brand_name: string
          cost_per_creator: number
          cpv: number
          creators: number
          engagement_rate: number
          engagements: number
          has_pdf: boolean
          highlights: Json
          id: string
          impressions: number
          link_clicks: number
          period_end: string
          period_start: string
          posts: number
          project_id: string
          project_title: string
          promo_orders: number
          promo_revenue: number
          published_at: string
          reach: number
          roas: number
          status: string
          summary: string
          title: string
          views: number
        }[]
      }
      brand_report_files: {
        Args: { p_report: string }
        Returns: {
          caption: string
          id: string
          storage_path: string
        }[]
      }
      brand_report_metrics: {
        Args: { p_report: string }
        Returns: {
          comments: number
          cpv: number
          creator_fee: number
          engagement_rate: number
          id: string
          impressions: number
          label: string
          likes: number
          link_clicks: number
          platform: Database["public"]["Enums"]["platform"]
          post_url: string
          profile_visits: number
          promo_orders: number
          promo_revenue: number
          reach: number
          roas: number
          saves: number
          shares: number
          views: number
        }[]
      }
      brand_report_pdf: { Args: { p_report: string }; Returns: string }
      brand_reports_page: {
        Args: { p_cursor?: Json; p_limit?: number; p_project?: string }
        Returns: {
          id: string
          period_end: string
          period_start: string
          project_id: string
          project_title: string
          published_at: string
          title: string
        }[]
      }
      brand_review_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved: number
          project_id: string
          project_title: string
          to_review: number
        }[]
      }
      brand_review_deliverable: {
        Args: { p_decision: string; p_deliverable: string; p_feedback?: string }
        Returns: string
      }
      brand_shortlist: {
        Args: { p_project: string }
        Returns: {
          audience_women_pct: number
          cc_id: string
          city: string
          code: string
          creator_fee: number
          deliverables_summary: string
          engagement_band: string
          follower_range: string
          niches: string[]
          post_by: string
          sample_paths: string[]
          status: Database["public"]["Enums"]["cc_status"]
          tier: string
        }[]
      }
      brand_shortlist_page: {
        Args: {
          p_cursor?: Json
          p_limit?: number
          p_project: string
          p_statuses?: Database["public"]["Enums"]["cc_status"][]
        }
        Returns: {
          audience_women_pct: number
          cc_id: string
          city: string
          code: string
          creator_fee: number
          deliverables_summary: string
          engagement_band: string
          follower_range: string
          niches: string[]
          post_by: string
          sample_paths: string[]
          status: Database["public"]["Enums"]["cc_status"]
          tier: string
        }[]
      }
      brand_shortlist_projects: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved: number
          pending: number
          project_id: string
          slug: string
          title: string
          total: number
        }[]
      }
      brand_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          brand_name: string
          full_name: string
          is_me: boolean
          joined_at: string
          member_role: string
        }[]
      }
      calc_agency_fee: {
        Args: { p_fees: number; p_min?: number; p_pct?: number }
        Returns: number
      }
      creator_add_post_link: {
        Args: { p_deliverable: string; p_url: string }
        Returns: string
      }
      creator_respond_invite: {
        Args: { p_cc: string; p_decision: string }
        Returns: Database["public"]["Enums"]["cc_status"]
      }
      creator_submit_draft: {
        Args: {
          p_deliverable: string
          p_external_url?: string
          p_note?: string
          p_storage_path?: string
        }
        Returns: number
      }
      list_threads: {
        Args: Record<PropertyKey, never>
        Returns: {
          archived: boolean
          brand_id: string
          creator_id: string
          id: string
          kind: string
          last_body: string
          last_from_me: boolean
          last_message_at: string
          project_id: string
          subtitle: string
          title: string
          unread: number
        }[]
      }
      list_threads_page: {
        Args: {
          p_cursor?: Json
          p_filter?: string
          p_limit?: number
          p_search?: string
          p_thread?: string
        }
        Returns: {
          archived: boolean
          brand_id: string
          creator_id: string
          id: string
          kind: string
          last_body: string
          last_from_me: boolean
          last_message_at: string
          project_id: string
          sort_at: string
          subtitle: string
          title: string
          unread: number
        }[]
      }
      mark_thread_read: { Args: { p_thread: string }; Returns: undefined }
      my_badges: {
        Args: Record<PropertyKey, never>
        Returns: {
          approvals: number
          invites: number
          unread_announcements: number
          unread_messages: number
          unread_notifications: number
        }[]
      }
      my_campaign_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          invited: number
          pending_count: number
          pending_fees: number
        }[]
      }
      my_campaigns: {
        Args: Record<PropertyKey, never>
        Returns: {
          brand_logo_url: string
          brand_name: string
          brief: Json
          brief_override: string
          cc_id: string
          creator_fee: number
          deliverables_summary: string
          invited_at: string
          post_by: string
          project_title: string
          promo_code: string
          responded_at: string
          status: Database["public"]["Enums"]["cc_status"]
        }[]
      }
      my_campaigns_page: {
        Args: {
          p_cc?: string
          p_cursor?: Json
          p_limit?: number
          p_statuses?: Database["public"]["Enums"]["cc_status"][]
        }
        Returns: {
          brand_logo_url: string
          brand_name: string
          brief: Json
          brief_override: string
          cc_id: string
          creator_fee: number
          deliverables_summary: string
          invited_at: string
          live_count: number
          next_draft_due: string
          post_by: string
          project_title: string
          promo_code: string
          responded_at: string
          sort_at: string
          status: Database["public"]["Enums"]["cc_status"]
          task_count: number
        }[]
      }
      my_current_campaign: {
        Args: Record<PropertyKey, never>
        Returns: {
          brand_logo_url: string
          brand_name: string
          brief: Json
          brief_override: string
          cc_id: string
          creator_fee: number
          deliverables_summary: string
          invited_at: string
          live_count: number
          next_draft_due: string
          post_by: string
          project_title: string
          promo_code: string
          responded_at: string
          sort_at: string
          status: Database["public"]["Enums"]["cc_status"]
          task_count: number
        }[]
      }
      my_default_thread: { Args: Record<PropertyKey, never>; Returns: string }
      my_payout_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          paid_this_month: number
          paid_total: number
          pending: number
        }[]
      }
      my_payouts_page: {
        Args: { p_cursor?: Json; p_limit?: number }
        Returns: {
          amount: number
          brand_name: string
          created_at: string
          due_date: string
          id: string
          method: string
          paid_at: string
          project_title: string
          proof_path: string
          status: Database["public"]["Enums"]["payout_status"]
        }[]
      }
      my_requested_services: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["service_key"][]
      }
      my_tasks: {
        Args: { p_cc?: string }
        Returns: {
          brand_name: string
          can_post: boolean
          can_upload: boolean
          caption: string
          cc_id: string
          creator_feedback: string
          current_version: number
          due_date: string
          files: Json
          id: string
          kind: string
          platform: Database["public"]["Enums"]["platform"]
          project_title: string
          published_at: string
          published_url: string
          scheduled_for: string
          status: string
          title: string
          upload_folder: string
        }[]
      }
      my_tasks_page: {
        Args: { p_cc?: string; p_cursor?: Json; p_limit?: number }
        Returns: {
          brand_name: string
          can_post: boolean
          can_upload: boolean
          caption: string
          cc_id: string
          creator_feedback: string
          current_version: number
          due_date: string
          files: Json
          id: string
          kind: string
          platform: Database["public"]["Enums"]["platform"]
          project_title: string
          published_at: string
          published_url: string
          scheduled_for: string
          sort_at: string
          sort_due: string
          status: string
          title: string
          upload_folder: string
        }[]
      }
      my_unread_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          unread_messages: number
          unread_threads: number
        }[]
      }
      project_activity_page: {
        Args: { p_cursor?: Json; p_limit?: number; p_project: string }
        Returns: {
          action: string
          actor_label: string
          created_at: string
          id: string
          meta: Json
        }[]
      }
      project_stages: {
        Args: { p_service: Database["public"]["Enums"]["service_key"] }
        Returns: string[]
      }
      public_media_kit: {
        Args: { p_token: string }
        Returns: {
          audience_top_cities: string[]
          audience_women_pct: number
          city: string
          contact_line: string
          content_styles: string[]
          display_name: string
          engagement_rate: number
          follower_range: string
          headline: string
          niches: string[]
          platforms: Database["public"]["Enums"]["platform"][]
          tier: string
        }[]
      }
      request_service_demo: {
        Args: {
          p_message?: string
          p_service: Database["public"]["Enums"]["service_key"]
        }
        Returns: string
      }
      rotate_media_kit_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      thread_messages: {
        Args: { p_limit?: number; p_thread: string }
        Returns: {
          attachments: Json
          body: string
          created_at: string
          from_mira: boolean
          id: string
          is_me: boolean
          original_body: string
          sender_label: string
          was_masked: boolean
        }[]
      }
      thread_messages_page: {
        Args: {
          p_after?: Json
          p_cursor?: Json
          p_limit?: number
          p_thread: string
        }
        Returns: {
          attachments: Json
          body: string
          created_at: string
          from_mira: boolean
          id: string
          is_me: boolean
          original_body: string
          sender_label: string
          was_masked: boolean
        }[]
      }
    }
    Enums: {
      account_status: "pending" | "active" | "suspended"
      app_role: "admin" | "brand" | "creator"
      cc_status:
        | "suggested"
        | "shortlisted"
        | "brand_approved"
        | "brand_passed"
        | "invited"
        | "accepted"
        | "declined"
        | "contracted"
        | "drafting"
        | "draft_submitted"
        | "changes_requested"
        | "draft_approved"
        | "posted"
        | "reported"
        | "paid"
        | "dropped"
      invoice_status: "draft" | "sent" | "partially_paid" | "paid" | "void"
      lead_status:
        | "new"
        | "contacted"
        | "demo_booked"
        | "proposal_sent"
        | "won"
        | "lost"
      payout_status: "pending" | "scheduled" | "paid" | "failed" | "cancelled"
      platform: "instagram" | "tiktok" | "youtube" | "facebook" | "other"
      project_status: "draft" | "active" | "on_hold" | "completed" | "cancelled"
      service_key:
        | "influencer"
        | "smm"
        | "ugc"
        | "ai_automation"
        | "shopify"
        | "web_dev"
        | "app_dev"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_status: ["pending", "active", "suspended"],
      app_role: ["admin", "brand", "creator"],
      cc_status: [
        "suggested",
        "shortlisted",
        "brand_approved",
        "brand_passed",
        "invited",
        "accepted",
        "declined",
        "contracted",
        "drafting",
        "draft_submitted",
        "changes_requested",
        "draft_approved",
        "posted",
        "reported",
        "paid",
        "dropped",
      ],
      invoice_status: ["draft", "sent", "partially_paid", "paid", "void"],
      lead_status: [
        "new",
        "contacted",
        "demo_booked",
        "proposal_sent",
        "won",
        "lost",
      ],
      payout_status: ["pending", "scheduled", "paid", "failed", "cancelled"],
      platform: ["instagram", "tiktok", "youtube", "facebook", "other"],
      project_status: ["draft", "active", "on_hold", "completed", "cancelled"],
      service_key: [
        "influencer",
        "smm",
        "ugc",
        "ai_automation",
        "shopify",
        "web_dev",
        "app_dev",
      ],
    },
  },
} as const
