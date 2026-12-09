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
      alert_log: {
        Row: {
          farm_id: string
          key: string
          sent_at: string
        }
        Insert: {
          farm_id: string
          key: string
          sent_at?: string
        }
        Update: {
          farm_id?: string
          key?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alert_log_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      app_feedback: {
        Row: {
          comment: string | null
          created_at: string
          email: string | null
          farm_id: string
          hardest: string | null
          id: string
          language: string | null
          name: string | null
          phone: string | null
          rating: number | null
          role: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          email?: string | null
          farm_id: string
          hardest?: string | null
          id?: string
          language?: string | null
          name?: string | null
          phone?: string | null
          rating?: number | null
          role?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          email?: string | null
          farm_id?: string
          hardest?: string | null
          id?: string
          language?: string | null
          name?: string | null
          phone?: string | null
          rating?: number | null
          role?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_feedback_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      animal_events: {
        Row: {
          next_due: string | null
          animal_id: string | null
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          from_camp_id: string | null
          from_field_id: string | null
          group_id: string | null
          id: string
          notes: string | null
          product: string | null
          quantity: number | null
          to_camp_id: string | null
          to_field_id: string | null
          type: string
          updated_at: string
          weight_kg: number | null
        }
        Insert: {
          next_due?: string | null
          animal_id?: string | null
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          from_camp_id?: string | null
          from_field_id?: string | null
          group_id?: string | null
          id?: string
          notes?: string | null
          product?: string | null
          quantity?: number | null
          to_camp_id?: string | null
          to_field_id?: string | null
          type: string
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          next_due?: string | null
          animal_id?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          from_camp_id?: string | null
          from_field_id?: string | null
          group_id?: string | null
          id?: string
          notes?: string | null
          product?: string | null
          quantity?: number | null
          to_camp_id?: string | null
          to_field_id?: string | null
          type?: string
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "animal_events_farm_id_animal_id_fkey"
            columns: ["farm_id", "animal_id"]
            isOneToOne: false
            referencedRelation: "animals"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "animal_events_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animal_events_farm_id_from_camp_id_fkey"
            columns: ["farm_id", "from_camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "animal_events_farm_id_from_field_id_fkey"
            columns: ["farm_id", "from_field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "animal_events_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "animal_events_farm_id_to_camp_id_fkey"
            columns: ["farm_id", "to_camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "animal_events_farm_id_to_field_id_fkey"
            columns: ["farm_id", "to_field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      animals: {
        Row: {
          birth_date: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          group_id: string | null
          id: string
          is_sample: boolean
          notes: string | null
          sex: string | null
          species: string
          status: string
          tag: string
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          group_id?: string | null
          id?: string
          is_sample?: boolean
          notes?: string | null
          sex?: string | null
          species: string
          status?: string
          tag: string
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          group_id?: string | null
          id?: string
          is_sample?: boolean
          notes?: string | null
          sex?: string | null
          species?: string
          status?: string
          tag?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "animals_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animals_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          farm_id: string | null
          id: number
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          farm_id?: string | null
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          farm_id?: string | null
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      breeding_plans: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          expected_birth_end: string | null
          expected_birth_start: string | null
          farm_id: string
          gestation_days: number
          group_id: string
          id: string
          joining_end_date: string | null
          joining_start_date: string
          males_used: number | null
          notes: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          expected_birth_end?: string | null
          expected_birth_start?: string | null
          farm_id: string
          gestation_days: number
          group_id: string
          id?: string
          joining_end_date?: string | null
          joining_start_date: string
          males_used?: number | null
          notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          expected_birth_end?: string | null
          expected_birth_start?: string | null
          farm_id?: string
          gestation_days?: number
          group_id?: string
          id?: string
          joining_end_date?: string | null
          joining_start_date?: string
          males_used?: number | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "breeding_plans_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "breeding_plans_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      budget_lines: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          kind: string
          label: string
          months: number[]
          notes: string | null
          sort: number
          updated_at: string
          year: number
        }
        Insert: {
          amount: number
          category?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          kind: string
          label: string
          months?: number[]
          notes?: string | null
          sort?: number
          updated_at?: string
          year: number
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          kind?: string
          label?: string
          months?: number[]
          notes?: string | null
          sort?: number
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "budget_lines_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_years: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          notes: string | null
          opening_balance: number
          updated_at: string
          year: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          notes?: string | null
          opening_balance?: number
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          notes?: string | null
          opening_balance?: number
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "budget_years_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_lines: {
        Row: {
          account_label: string
          amount: number
          balance: number | null
          cost_id: string | null
          created_at: string
          date: string
          description: string
          farm_id: string
          id: string
          line_key: string
          pay_line_id: string | null
          receipt_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          account_label?: string
          amount: number
          balance?: number | null
          cost_id?: string | null
          created_at?: string
          date: string
          description?: string
          farm_id: string
          id?: string
          line_key: string
          pay_line_id?: string | null
          receipt_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          account_label?: string
          amount?: number
          balance?: number | null
          cost_id?: string | null
          created_at?: string
          date?: string
          description?: string
          farm_id?: string
          id?: string
          line_key?: string
          pay_line_id?: string | null
          receipt_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      category_rules: {
        Row: {
          category: string
          created_at: string
          division: string
          farm_id: string
          hits: number
          id: string
          item_key: string
          supplier_key: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          division: string
          farm_id: string
          hits?: number
          id?: string
          item_key?: string
          supplier_key?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          division?: string
          farm_id?: string
          hits?: number
          id?: string
          item_key?: string
          supplier_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_rules_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      camps: {
        Row: {
          boundary_geojson: Json | null
          boundary_source: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          hectares: number | null
          id: string
          is_sample: boolean
          name: string
          notes: string | null
          pasture_type: string | null
          updated_at: string
        }
        Insert: {
          boundary_geojson?: Json | null
          boundary_source?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          hectares?: number | null
          id?: string
          is_sample?: boolean
          name: string
          notes?: string | null
          pasture_type?: string | null
          updated_at?: string
        }
        Update: {
          boundary_geojson?: Json | null
          boundary_source?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          hectares?: number | null
          id?: string
          is_sample?: boolean
          name?: string
          notes?: string | null
          pasture_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "camps_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_reads: {
        Row: {
          farm_id: string
          last_read_at: string
          peer_id: string
          user_id: string
        }
        Insert: {
          farm_id: string
          last_read_at?: string
          peer_id: string
          user_id?: string
        }
        Update: {
          farm_id?: string
          last_read_at?: string
          peer_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_reads_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_categories: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          division: string
          farm_id: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          division: string
          farm_id: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          division?: string
          farm_id?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_categories_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      costs: {
        Row: {
          pay_run_id: string | null
          crop: string | null
          division: string
          receipt_id: string | null
          amount: number
          category: string
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          description: string | null
          farm_id: string
          field_id: string | null
          group_id: string | null
          id: string
          receipt_path: string | null
          season_id: string | null
          supplier: string | null
          updated_at: string
          vat_amount: number | null
        }
        Insert: {
          pay_run_id?: string | null
          crop?: string | null
          division?: string
          receipt_id?: string | null
          amount: number
          category: string
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          description?: string | null
          farm_id: string
          field_id?: string | null
          group_id?: string | null
          id?: string
          receipt_path?: string | null
          season_id?: string | null
          supplier?: string | null
          updated_at?: string
          vat_amount?: number | null
        }
        Update: {
          pay_run_id?: string | null
          crop?: string | null
          division?: string
          receipt_id?: string | null
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          description?: string | null
          farm_id?: string
          field_id?: string | null
          group_id?: string | null
          id?: string
          receipt_path?: string | null
          season_id?: string | null
          supplier?: string | null
          updated_at?: string
          vat_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "costs_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "costs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "costs_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "costs_farm_id_season_id_fkey"
            columns: ["farm_id", "season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      crop_health: {
        Row: {
          area_id: string
          area_kind: string
          cloud: number | null
          created_at: string
          date: string
          farm_id: string
          ndvi: number
          scene_id: string | null
        }
        Insert: {
          area_id: string
          area_kind: string
          cloud?: number | null
          created_at?: string
          date: string
          farm_id: string
          ndvi: number
          scene_id?: string | null
        }
        Update: {
          area_id?: string
          area_kind?: string
          cloud?: number | null
          created_at?: string
          date?: string
          farm_id?: string
          ndvi?: number
          scene_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crop_health_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          contact_person: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string | null
          farm_id: string
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
          vat_number: string | null
        }
        Insert: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          farm_id: string
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Update: {
          address?: string | null
          contact_person?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          farm_id?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string
          farm_id: string
          id: string
          role: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email: string
          farm_id: string
          id?: string
          role?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string
          farm_id?: string
          id?: string
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_invites_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_members: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          display_name: string | null
          email: string | null
          farm_id: string
          id: string
          permissions: Json
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          display_name?: string | null
          email?: string | null
          farm_id: string
          id?: string
          permissions?: Json
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          display_name?: string | null
          email?: string | null
          farm_id?: string
          id?: string
          permissions?: Json
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_members_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_assets: {
        Row: {
          id: string
          farm_id: string
          name: string
          kind: string
          vehicle_id: string | null
          bought_on: string
          cost: number
          method: string
          years: number | null
          sold_on: string | null
          sold_for: number | null
          notes: string | null
          created_at: string
          updated_at: string
          created_by: string | null
          deleted_at: string | null
        }
        Insert: {
          id?: string
          farm_id: string
          name: string
          kind?: string
          vehicle_id?: string | null
          bought_on: string
          cost: number
          method?: string
          years?: number | null
          sold_on?: string | null
          sold_for?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
          deleted_at?: string | null
        }
        Update: {
          id?: string
          farm_id?: string
          name?: string
          kind?: string
          vehicle_id?: string | null
          bought_on?: string
          cost?: number
          method?: string
          years?: number | null
          sold_on?: string | null
          sold_for?: number | null
          notes?: string | null
          created_at?: string
          updated_at?: string
          created_by?: string | null
          deleted_at?: string | null
        }
        Relationships: []
      }
      tax_livestock: {
        Row: {
          farm_id: string
          as_at: string
          species: string
          class: string
          quantity: number
          value_each: number
          created_at: string
          updated_at: string
        }
        Insert: {
          farm_id: string
          as_at: string
          species: string
          class: string
          quantity?: number
          value_each?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          farm_id?: string
          as_at?: string
          species?: string
          class?: string
          quantity?: number
          value_each?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      farm_settings: {
        Row: {
          pays_sdl: boolean
          payment_bank: string | null
          payment_layout: Json | null
          address: string | null
          bank_account_name: string | null
          bank_account_number: string | null
          bank_account_type: string | null
          bank_branch_code: string | null
          bank_name: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string | null
          farm_id: string
          grazing_ha: number | null
          ha_per_lsu: number | null
          invoice_footer: string | null
          invoice_prefix: string
          legal_name: string | null
          next_invoice_number: number
          payment_terms_days: number
          phone: string | null
          updated_at: string
          vat_number: string | null
          vat_rate: number
          vat_registered: boolean
        }
        Insert: {
          pays_sdl?: boolean
          payment_bank?: string | null
          payment_layout?: Json | null
          address?: string | null
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_account_type?: string | null
          bank_branch_code?: string | null
          bank_name?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          farm_id: string
          grazing_ha?: number | null
          ha_per_lsu?: number | null
          invoice_footer?: string | null
          invoice_prefix?: string
          legal_name?: string | null
          next_invoice_number?: number
          payment_terms_days?: number
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
          vat_rate?: number
          vat_registered?: boolean
        }
        Update: {
          pays_sdl?: boolean
          payment_bank?: string | null
          payment_layout?: Json | null
          address?: string | null
          bank_account_name?: string | null
          bank_account_number?: string | null
          bank_account_type?: string | null
          bank_branch_code?: string | null
          bank_name?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          farm_id?: string
          grazing_ha?: number | null
          ha_per_lsu?: number | null
          invoice_footer?: string | null
          invoice_prefix?: string
          legal_name?: string | null
          next_invoice_number?: number
          payment_terms_days?: number
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
          vat_rate?: number
          vat_registered?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "farm_settings_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: true
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      farms: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          hero_photo_path: string | null
          id: string
          location_text: string | null
          map_center_lat: number | null
          map_center_lng: number | null
          map_zoom: number | null
          name: string
          setup_completed_at: string | null
          total_hectares: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          hero_photo_path?: string | null
          id?: string
          location_text?: string | null
          map_center_lat?: number | null
          map_center_lng?: number | null
          map_zoom?: number | null
          name: string
          setup_completed_at?: string | null
          total_hectares?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          hero_photo_path?: string | null
          id?: string
          location_text?: string | null
          map_center_lat?: number | null
          map_center_lng?: number | null
          map_zoom?: number | null
          name?: string
          setup_completed_at?: string | null
          total_hectares?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      field_operations: {
        Row: {
          cost: number | null
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          field_id: string
          gust_kmh: number | null
          humidity: number | null
          id: string
          inventory_item_id: string | null
          notes: string | null
          product: string | null
          rate: number | null
          rate_unit: string | null
          season_id: string | null
          spray_time: string | null
          temp_c: number | null
          total_amount: number | null
          type: string
          unit: string | null
          updated_at: string
          weather_source: string | null
          wind_dir: number | null
          wind_kmh: number | null
          withholding_period_days: number | null
        }
        Insert: {
          cost?: number | null
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          field_id: string
          gust_kmh?: number | null
          humidity?: number | null
          id?: string
          inventory_item_id?: string | null
          notes?: string | null
          product?: string | null
          rate?: number | null
          rate_unit?: string | null
          season_id?: string | null
          spray_time?: string | null
          temp_c?: number | null
          total_amount?: number | null
          type: string
          unit?: string | null
          updated_at?: string
          weather_source?: string | null
          wind_dir?: number | null
          wind_kmh?: number | null
          withholding_period_days?: number | null
        }
        Update: {
          cost?: number | null
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          field_id?: string
          gust_kmh?: number | null
          humidity?: number | null
          id?: string
          inventory_item_id?: string | null
          notes?: string | null
          product?: string | null
          rate?: number | null
          rate_unit?: string | null
          season_id?: string | null
          spray_time?: string | null
          temp_c?: number | null
          total_amount?: number | null
          type?: string
          unit?: string | null
          updated_at?: string
          weather_source?: string | null
          wind_dir?: number | null
          wind_kmh?: number | null
          withholding_period_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "field_operations_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "field_operations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_operations_farm_id_inventory_item_id_fkey"
            columns: ["farm_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "field_operations_farm_id_season_id_fkey"
            columns: ["farm_id", "season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      fields: {
        Row: {
          boundary_geojson: Json | null
          boundary_source: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          hectares: number | null
          id: string
          is_sample: boolean
          name: string
          notes: string | null
          pasture_type: string | null
          soil_type: string | null
          updated_at: string
          use: string
        }
        Insert: {
          boundary_geojson?: Json | null
          boundary_source?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          hectares?: number | null
          id?: string
          is_sample?: boolean
          name: string
          notes?: string | null
          pasture_type?: string | null
          soil_type?: string | null
          updated_at?: string
          use?: string
        }
        Update: {
          boundary_geojson?: Json | null
          boundary_source?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          hectares?: number | null
          id?: string
          is_sample?: boolean
          name?: string
          notes?: string | null
          pasture_type?: string | null
          soil_type?: string | null
          updated_at?: string
          use?: string
        }
        Relationships: [
          {
            foreignKeyName: "fields_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      harvests: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          field_id: string
          hectares_harvested: number | null
          id: string
          notes: string | null
          season_id: string | null
          tons: number
          updated_at: string
          yield_per_ha: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          field_id: string
          hectares_harvested?: number | null
          id?: string
          notes?: string | null
          season_id?: string | null
          tons: number
          updated_at?: string
          yield_per_ha?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          field_id?: string
          hectares_harvested?: number | null
          id?: string
          notes?: string | null
          season_id?: string | null
          tons?: number
          updated_at?: string
          yield_per_ha?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "harvests_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "harvests_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "harvests_farm_id_season_id_fkey"
            columns: ["farm_id", "season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      head_counts: {
        Row: {
          camp_id: string | null
          counted: number
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          expected: number
          farm_id: string
          group_id: string
          id: string
          notes: string | null
          updated_at: string
        }
        Insert: {
          camp_id?: string | null
          counted: number
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          expected: number
          farm_id: string
          group_id: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          camp_id?: string | null
          counted?: number
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          expected?: number
          farm_id?: string
          group_id?: string
          id?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "head_counts_farm_id_camp_id_fkey"
            columns: ["farm_id", "camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "head_counts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "head_counts_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          name: string
          notes: string | null
          reorder_level: number | null
          unit: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          name: string
          notes?: string | null
          reorder_level?: number | null
          unit: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          name?: string
          notes?: string | null
          reorder_level?: number | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          stock_take: boolean
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          field_operation_id: string | null
          id: string
          item_id: string
          notes: string | null
          quantity: number
          unit_cost: number | null
          updated_at: string
        }
        Insert: {
          stock_take?: boolean
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          field_operation_id?: string | null
          id?: string
          item_id: string
          notes?: string | null
          quantity: number
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          stock_take?: boolean
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          field_operation_id?: string | null
          id?: string
          item_id?: string
          notes?: string | null
          quantity?: number
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_farm_id_field_operation_id_fkey"
            columns: ["farm_id", "field_operation_id"]
            isOneToOne: false
            referencedRelation: "field_operations"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "inventory_movements_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_farm_id_item_id_fkey"
            columns: ["farm_id", "item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      invoices: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string | null
          deleted_at: string | null
          due_date: string | null
          farm_id: string
          id: string
          invoice_number: string
          issue_date: string
          notes: string | null
          paid_at: string | null
          pdf_path: string | null
          sale_id: string | null
          sent_at: string | null
          status: string
          subtotal: number | null
          total: number | null
          updated_at: string
          vat_amount: number | null
          vat_rate: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          deleted_at?: string | null
          due_date?: string | null
          farm_id: string
          id?: string
          invoice_number: string
          issue_date?: string
          notes?: string | null
          paid_at?: string | null
          pdf_path?: string | null
          sale_id?: string | null
          sent_at?: string | null
          status?: string
          subtotal?: number | null
          total?: number | null
          updated_at?: string
          vat_amount?: number | null
          vat_rate?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          deleted_at?: string | null
          due_date?: string | null
          farm_id?: string
          id?: string
          invoice_number?: string
          issue_date?: string
          notes?: string | null
          paid_at?: string | null
          pdf_path?: string | null
          sale_id?: string | null
          sent_at?: string | null
          status?: string
          subtotal?: number | null
          total?: number | null
          updated_at?: string
          vat_amount?: number | null
          vat_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_farm_id_customer_id_fkey"
            columns: ["farm_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "invoices_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_farm_id_sale_id_fkey"
            columns: ["farm_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      leave_requests: {
        Row: {
          created_at: string
          created_by: string | null
          days: number
          decided_at: string | null
          decided_by: string | null
          deleted_at: string | null
          end_date: string
          farm_id: string
          id: string
          owner_note: string | null
          reason: string | null
          staff_id: string
          start_date: string
          status: string
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          days: number
          decided_at?: string | null
          decided_by?: string | null
          deleted_at?: string | null
          end_date: string
          farm_id: string
          id?: string
          owner_note?: string | null
          reason?: string | null
          staff_id: string
          start_date: string
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          days?: number
          decided_at?: string | null
          decided_by?: string | null
          deleted_at?: string | null
          end_date?: string
          farm_id?: string
          id?: string
          owner_note?: string | null
          reason?: string | null
          staff_id?: string
          start_date?: string
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_farm_id_staff_id_fkey"
            columns: ["farm_id", "staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      livestock_groups: {
        Row: {
          breed: string | null
          camp_id: string | null
          class: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          field_id: string | null
          id: string
          is_sample: boolean
          name: string
          notes: string | null
          quantity: number
          species: string
          tag: string | null
          updated_at: string
        }
        Insert: {
          breed?: string | null
          camp_id?: string | null
          class: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          field_id?: string | null
          id?: string
          is_sample?: boolean
          name: string
          notes?: string | null
          quantity?: number
          species: string
          tag?: string | null
          updated_at?: string
        }
        Update: {
          breed?: string | null
          camp_id?: string | null
          class?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          field_id?: string | null
          id?: string
          is_sample?: boolean
          name?: string
          notes?: string | null
          quantity?: number
          species?: string
          tag?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "livestock_groups_farm_id_camp_id_fkey"
            columns: ["farm_id", "camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "livestock_groups_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "livestock_groups_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      map_layers: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          geojson: Json
          id: string
          key: string
          name: string
          name_af: string | null
          note: string | null
          sort: number
          source: string | null
          style: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          geojson: Json
          id?: string
          key: string
          name: string
          name_af?: string | null
          note?: string | null
          sort?: number
          source?: string | null
          style?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          geojson?: Json
          id?: string
          key?: string
          name?: string
          name_af?: string | null
          note?: string | null
          sort?: number
          source?: string | null
          style?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_layers_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      map_pins: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          kind: string
          lat: number
          lng: number
          notes: string | null
          photo_path: string | null
          resolved_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          kind?: string
          lat: number
          lng: number
          notes?: string | null
          photo_path?: string | null
          resolved_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          kind?: string
          lat?: number
          lng?: number
          notes?: string | null
          photo_path?: string | null
          resolved_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_pins_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          deleted_at: string | null
          farm_id: string
          id: string
          recipient_id: string | null
          sender_id: string
        }
        Insert: {
          body: string
          created_at?: string
          deleted_at?: string | null
          farm_id: string
          id?: string
          recipient_id?: string | null
          sender_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          deleted_at?: string | null
          farm_id?: string
          id?: string
          recipient_id?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      mineral_advice_rules: {
        Row: {
          active: boolean
          comparison: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          nutrient: string
          species: string
          suggestion: string
          threshold: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          comparison: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          nutrient: string
          species: string
          suggestion: string
          threshold: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          comparison?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          nutrient?: string
          species?: string
          suggestion?: string
          threshold?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mineral_advice_rules_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      outlook_cache: {
        Row: {
          data: Json
          fetched_at: string
          key: string
        }
        Insert: {
          data: Json
          fetched_at?: string
          key: string
        }
        Update: {
          data?: Json
          fetched_at?: string
          key?: string
        }
        Relationships: []
      }
      pasture_tests: {
        Row: {
          calcium_pct: number | null
          camp_id: string
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          id: string
          magnesium_pct: number | null
          notes: string | null
          phosphorus_pct: number | null
          protein_pct: number | null
          updated_at: string
        }
        Insert: {
          calcium_pct?: number | null
          camp_id: string
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          id?: string
          magnesium_pct?: number | null
          notes?: string | null
          phosphorus_pct?: number | null
          protein_pct?: number | null
          updated_at?: string
        }
        Update: {
          calcium_pct?: number | null
          camp_id?: string
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          id?: string
          magnesium_pct?: number | null
          notes?: string | null
          phosphorus_pct?: number | null
          protein_pct?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pasture_tests_farm_id_camp_id_fkey"
            columns: ["farm_id", "camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "pasture_tests_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          id: string
          invoice_id: string
          method: string | null
          reference: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          id?: string
          invoice_id: string
          method?: string | null
          reference?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          id?: string
          invoice_id?: string
          method?: string | null
          reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_farm_id_invoice_id_fkey"
            columns: ["farm_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      planning_estimates: {
        Row: {
          cost_per_head_per_year: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          input_cost_per_ha: number | null
          is_sample: boolean
          kind: string
          name: string
          notes: string | null
          price_per_head: number | null
          price_per_t: number | null
          updated_at: string
          weaning_pct: number | null
          wool_kg_per_head: number | null
          wool_price_per_kg: number | null
          yield_t_per_ha: number | null
        }
        Insert: {
          cost_per_head_per_year?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          input_cost_per_ha?: number | null
          is_sample?: boolean
          kind: string
          name: string
          notes?: string | null
          price_per_head?: number | null
          price_per_t?: number | null
          updated_at?: string
          weaning_pct?: number | null
          wool_kg_per_head?: number | null
          wool_price_per_kg?: number | null
          yield_t_per_ha?: number | null
        }
        Update: {
          cost_per_head_per_year?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          input_cost_per_ha?: number | null
          is_sample?: boolean
          kind?: string
          name?: string
          notes?: string | null
          price_per_head?: number | null
          price_per_t?: number | null
          updated_at?: string
          weaning_pct?: number | null
          wool_kg_per_head?: number | null
          wool_price_per_kg?: number | null
          yield_t_per_ha?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "planning_estimates_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      pay_lines: {
        Row: {
          bonus: number
          created_at: string
          deduction_note: string | null
          deductions: number
          farm_id: string
          gross: number
          id: string
          net: number
          notes: string | null
          overtime: number
          pay_basis: string
          pay_run_id: string
          paye: number
          rate: number
          staff_id: string
          basic: number
          uif_employee: number
          uif_employer: number
          units: number
          updated_at: string
        }
        Insert: {
          bonus?: number
          created_at?: string
          deduction_note?: string | null
          deductions?: number
          farm_id: string
          gross?: number
          id?: string
          net?: number
          notes?: string | null
          overtime?: number
          pay_basis: string
          pay_run_id: string
          paye?: number
          rate?: number
          staff_id: string
          basic?: number
          uif_employee?: number
          uif_employer?: number
          units?: number
          updated_at?: string
        }
        Update: {
          bonus?: number
          created_at?: string
          deduction_note?: string | null
          deductions?: number
          farm_id?: string
          gross?: number
          id?: string
          net?: number
          notes?: string | null
          overtime?: number
          pay_basis?: string
          pay_run_id?: string
          paye?: number
          rate?: number
          staff_id?: string
          basic?: number
          uif_employee?: number
          uif_employer?: number
          units?: number
          updated_at?: string
        }
        Relationships: []
      }
      pay_runs: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          notes: string | null
          pay_date: string
          period_end: string
          period_start: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          notes?: string | null
          pay_date: string
          period_end: string
          period_start: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          notes?: string | null
          pay_date?: string
          period_end?: string
          period_start?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      payees: {
        Row: {
          account_number: string
          account_type: string | null
          bank_name: string | null
          branch_code: string
          created_at: string
          deleted_at: string | null
          farm_id: string
          id: string
          name: string
          reference: string | null
          updated_at: string
        }
        Insert: {
          account_number: string
          account_type?: string | null
          bank_name?: string | null
          branch_code: string
          created_at?: string
          deleted_at?: string | null
          farm_id: string
          id?: string
          name: string
          reference?: string | null
          updated_at?: string
        }
        Update: {
          account_number?: string
          account_type?: string | null
          bank_name?: string | null
          branch_code?: string
          created_at?: string
          deleted_at?: string | null
          farm_id?: string
          id?: string
          name?: string
          reference?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      plantings: {
        Row: {
          created_at: string
          created_by: string | null
          crop: string
          cultivar: string | null
          deleted_at: string | null
          expected_harvest_date: string | null
          farm_id: string
          field_id: string
          id: string
          notes: string | null
          planting_date: string | null
          season_id: string
          seed_cost: number | null
          seed_kg: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          crop: string
          cultivar?: string | null
          deleted_at?: string | null
          expected_harvest_date?: string | null
          farm_id: string
          field_id: string
          id?: string
          notes?: string | null
          planting_date?: string | null
          season_id: string
          seed_cost?: number | null
          seed_kg?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          crop?: string
          cultivar?: string | null
          deleted_at?: string | null
          expected_harvest_date?: string | null
          farm_id?: string
          field_id?: string
          id?: string
          notes?: string | null
          planting_date?: string | null
          season_id?: string
          seed_cost?: number | null
          seed_kg?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plantings_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "plantings_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plantings_farm_id_season_id_fkey"
            columns: ["farm_id", "season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      prediction_snapshots: {
        Row: {
          created_at: string
          created_by: string | null
          data: Json
          farm_id: string
          made_month: string
          year: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data: Json
          farm_id: string
          made_month: string
          year: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: Json
          farm_id?: string
          made_month?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "prediction_snapshots_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      price_alerts: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          deleted_at: string | null
          direction: string
          farm_id: string
          id: string
          series: string
          target: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          direction: string
          farm_id: string
          id?: string
          series: string
          target: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          direction?: string
          farm_id?: string
          id?: string
          series?: string
          target?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_alerts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          lang: string
          last_used_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          lang?: string
          last_used_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          lang?: string
          last_used_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rain_readings: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          gauge: string | null
          id: string
          mm: number
          notes: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          gauge?: string | null
          id?: string
          mm: number
          notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          gauge?: string | null
          id?: string
          mm?: number
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rain_readings_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          file_path: string | null
          id: string
          kind: string
          payment_method: string | null
          reader: string | null
          reading: Json | null
          supplier: string | null
          total_amount: number | null
          updated_at: string
          vat_amount: number | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id: string
          file_path?: string | null
          id?: string
          kind?: string
          payment_method?: string | null
          reader?: string | null
          reading?: Json | null
          supplier?: string | null
          total_amount?: number | null
          updated_at?: string
          vat_amount?: number | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          file_path?: string | null
          id?: string
          kind?: string
          payment_method?: string | null
          reader?: string | null
          reading?: Json | null
          supplier?: string | null
          total_amount?: number | null
          updated_at?: string
          vat_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "receipts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          description: string
          farm_id: string
          field_id: string | null
          group_id: string | null
          id: string
          quantity: number
          sale_id: string
          unit: string | null
          unit_price: number
          updated_at: string
          vat_applicable: boolean
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description: string
          farm_id: string
          field_id?: string | null
          group_id?: string | null
          id?: string
          quantity: number
          sale_id: string
          unit?: string | null
          unit_price: number
          updated_at?: string
          vat_applicable?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          description?: string
          farm_id?: string
          field_id?: string | null
          group_id?: string | null
          id?: string
          quantity?: number
          sale_id?: string
          unit?: string | null
          unit_price?: number
          updated_at?: string
          vat_applicable?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sale_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sale_items_farm_id_sale_id_fkey"
            columns: ["farm_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      sales: {
        Row: {
          category: string | null
          receipt_id: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          date: string
          deleted_at: string | null
          description: string | null
          farm_id: string
          id: string
          notes: string | null
          season_id: string | null
          updated_at: string
        }
        Insert: {
          category?: string | null
          receipt_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date: string
          deleted_at?: string | null
          description?: string | null
          farm_id: string
          id?: string
          notes?: string | null
          season_id?: string | null
          updated_at?: string
        }
        Update: {
          category?: string | null
          receipt_id?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          date?: string
          deleted_at?: string | null
          description?: string | null
          farm_id?: string
          id?: string
          notes?: string | null
          season_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_farm_id_customer_id_fkey"
            columns: ["farm_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sales_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_farm_id_season_id_fkey"
            columns: ["farm_id", "season_id"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      seasons: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          is_sample: boolean
          label: string | null
          notes: string | null
          updated_at: string
          year: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          is_sample?: boolean
          label?: string | null
          notes?: string | null
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          is_sample?: boolean
          label?: string | null
          notes?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "seasons_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      shearing_plans: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          done_date: string | null
          farm_id: string
          group_id: string
          id: string
          kg_wool: number | null
          notes: string | null
          planned_date: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_date?: string | null
          farm_id: string
          group_id: string
          id?: string
          kg_wool?: number | null
          notes?: string | null
          planned_date: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_date?: string | null
          farm_id?: string
          group_id?: string
          id?: string
          kg_wool?: number | null
          notes?: string | null
          planned_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shearing_plans_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shearing_plans_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      shifts: {
        Row: {
          camp_id: string | null
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          end_time: string | null
          farm_id: string
          field_id: string | null
          id: string
          staff_id: string
          start_time: string | null
          updated_at: string
          work: string | null
        }
        Insert: {
          camp_id?: string | null
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          end_time?: string | null
          farm_id: string
          field_id?: string | null
          id?: string
          staff_id: string
          start_time?: string | null
          updated_at?: string
          work?: string | null
        }
        Update: {
          camp_id?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          end_time?: string | null
          farm_id?: string
          field_id?: string | null
          id?: string
          staff_id?: string
          start_time?: string | null
          updated_at?: string
          work?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shifts_farm_id_camp_id_fkey"
            columns: ["farm_id", "camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "shifts_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "shifts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shifts_farm_id_staff_id_fkey"
            columns: ["farm_id", "staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      species_reference: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          gestation_days: number
          id: string
          species: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          gestation_days: number
          id?: string
          species: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          gestation_days?: number
          id?: string
          species?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "species_reference_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          active: boolean
          address: string | null
          annual_leave_days: number
          created_at: string
          created_by: string | null
          deleted_at: string | null
          emergency_contact: string | null
          employment_type: string
          family_leave_days: number
          farm_id: string
          full_name: string
          id: string
          id_number: string | null
          job_title: string | null
          notes: string | null
          phone: string | null
          sick_leave_days: number
          start_date: string | null
          updated_at: string
          user_id: string | null
          work_days: number[]
        }
        Insert: {
          active?: boolean
          address?: string | null
          annual_leave_days?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          emergency_contact?: string | null
          employment_type?: string
          family_leave_days?: number
          farm_id: string
          full_name: string
          id?: string
          id_number?: string | null
          job_title?: string | null
          notes?: string | null
          phone?: string | null
          sick_leave_days?: number
          start_date?: string | null
          updated_at?: string
          user_id?: string | null
          work_days?: number[]
        }
        Update: {
          active?: boolean
          address?: string | null
          annual_leave_days?: number
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          emergency_contact?: string | null
          employment_type?: string
          family_leave_days?: number
          farm_id?: string
          full_name?: string
          id?: string
          id_number?: string | null
          job_title?: string | null
          notes?: string | null
          phone?: string | null
          sick_leave_days?: number
          start_date?: string | null
          updated_at?: string
          user_id?: string | null
          work_days?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "staff_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_pay: {
        Row: {
          account_holder: string | null
          account_number: string | null
          account_type: string | null
          bank_name: string | null
          branch_code: string | null
          created_at: string
          farm_id: string
          pay_basis: string
          paye: number
          rate: number
          staff_id: string
          uif: boolean
          updated_at: string
        }
        Insert: {
          account_holder?: string | null
          account_number?: string | null
          account_type?: string | null
          bank_name?: string | null
          branch_code?: string | null
          created_at?: string
          farm_id: string
          pay_basis?: string
          paye?: number
          rate?: number
          staff_id: string
          uif?: boolean
          updated_at?: string
        }
        Update: {
          account_holder?: string | null
          account_number?: string | null
          account_type?: string | null
          bank_name?: string | null
          branch_code?: string | null
          created_at?: string
          farm_id?: string
          pay_basis?: string
          paye?: number
          rate?: number
          staff_id?: string
          uif?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      staff_documents: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          id: string
          kind: string
          leave_id: string | null
          path: string
          staff_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          id?: string
          kind?: string
          leave_id?: string | null
          path: string
          staff_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          id?: string
          kind?: string
          leave_id?: string | null
          path?: string
          staff_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_documents_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_documents_farm_id_leave_id_fkey"
            columns: ["farm_id", "leave_id"]
            isOneToOne: false
            referencedRelation: "leave_requests"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "staff_documents_farm_id_staff_id_fkey"
            columns: ["farm_id", "staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          camp_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          done_at: string | null
          due_date: string | null
          farm_id: string
          field_id: string | null
          group_id: string | null
          id: string
          is_sample: boolean
          notes: string | null
          pin_id: string | null
          status: string
          time_of_day: string | null
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          camp_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_at?: string | null
          due_date?: string | null
          farm_id: string
          field_id?: string | null
          group_id?: string | null
          id?: string
          is_sample?: boolean
          notes?: string | null
          pin_id?: string | null
          status?: string
          time_of_day?: string | null
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          camp_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          done_at?: string | null
          due_date?: string | null
          farm_id?: string
          field_id?: string | null
          group_id?: string | null
          id?: string
          is_sample?: boolean
          notes?: string | null
          pin_id?: string | null
          status?: string
          time_of_day?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_farm_id_camp_id_fkey"
            columns: ["farm_id", "camp_id"]
            isOneToOne: false
            referencedRelation: "camps"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "tasks_farm_id_field_id_fkey"
            columns: ["farm_id", "field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "tasks_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_farm_id_group_id_fkey"
            columns: ["farm_id", "group_id"]
            isOneToOne: false
            referencedRelation: "livestock_groups"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "tasks_farm_id_pin_id_fkey"
            columns: ["farm_id", "pin_id"]
            isOneToOne: false
            referencedRelation: "map_pins"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      vehicle_logs: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          from_store: boolean
          id: string
          inventory_movement_id: string | null
          kind: string
          litres: number | null
          notes: string | null
          reading: number | null
          updated_at: string
          vehicle_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          from_store?: boolean
          id?: string
          inventory_movement_id?: string | null
          kind?: string
          litres?: number | null
          notes?: string | null
          reading?: number | null
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          from_store?: boolean
          id?: string
          inventory_movement_id?: string | null
          kind?: string
          litres?: number | null
          notes?: string | null
          reading?: number | null
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicle_logs_farm_id_vehicle_id_fkey"
            columns: ["farm_id", "vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      vehicles: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          farm_id: string
          fuel_item_id: string | null
          id: string
          kind: string
          meter: string
          name: string
          notes: string | null
          registration: string | null
          service_interval: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id: string
          fuel_item_id?: string | null
          id?: string
          kind?: string
          meter?: string
          name: string
          notes?: string | null
          registration?: string | null
          service_interval?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          farm_id?: string
          fuel_item_id?: string | null
          id?: string
          kind?: string
          meter?: string
          name?: string
          notes?: string | null
          registration?: string | null
          service_interval?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_farm_id_fuel_item_id_fkey"
            columns: ["farm_id", "fuel_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      water_checks: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          id: string
          level_pct: number | null
          notes: string | null
          reading: number | null
          source: string
          status: string
          updated_at: string
          water_point_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id: string
          id?: string
          level_pct?: number | null
          notes?: string | null
          reading?: number | null
          source?: string
          status?: string
          updated_at?: string
          water_point_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          id?: string
          level_pct?: number | null
          notes?: string | null
          reading?: number | null
          source?: string
          status?: string
          updated_at?: string
          water_point_id?: string
        }
        Relationships: []
      }
      plant_checks: {
        Row: {
          ai: Json | null
          confirmed: boolean
          created_at: string
          created_by: string | null
          crop: string | null
          date: string
          deleted_at: string | null
          diagnosis: string | null
          farm_id: string
          field_id: string | null
          growth_stage: string | null
          id: string
          lat: number | null
          lng: number | null
          notes: string | null
          photo_paths: string[]
          severity: string | null
          updated_at: string
        }
        Insert: {
          ai?: Json | null
          confirmed?: boolean
          created_at?: string
          created_by?: string | null
          crop?: string | null
          date?: string
          deleted_at?: string | null
          diagnosis?: string | null
          farm_id: string
          field_id?: string | null
          growth_stage?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          notes?: string | null
          photo_paths?: string[]
          severity?: string | null
          updated_at?: string
        }
        Update: {
          ai?: Json | null
          confirmed?: boolean
          created_at?: string
          created_by?: string | null
          crop?: string | null
          date?: string
          deleted_at?: string | null
          diagnosis?: string | null
          farm_id?: string
          field_id?: string | null
          growth_stage?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          notes?: string | null
          photo_paths?: string[]
          severity?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      record_templates: {
        Row: {
          created_at: string
          created_by: string | null
          data: Json
          deleted_at: string | null
          farm_id: string
          id: string
          kind: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data?: Json
          deleted_at?: string | null
          farm_id: string
          id?: string
          kind: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: Json
          deleted_at?: string | null
          farm_id?: string
          id?: string
          kind?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      soil_tests: {
        Row: {
          acid_sat_pct: number | null
          b_mg_kg: number | null
          ca_mg_kg: number | null
          clay_pct: number | null
          created_at: string
          created_by: string | null
          cu_mg_kg: number | null
          date: string
          deleted_at: string | null
          depth_cm: number | null
          farm_id: string
          field_id: string
          id: string
          k_mg_kg: number | null
          lab: string | null
          mg_mg_kg: number | null
          na_mg_kg: number | null
          notes: string | null
          organic_c_pct: number | null
          p_mg_kg: number | null
          ph_kcl: number | null
          ph_water: number | null
          resistance_ohm: number | null
          s_mg_kg: number | null
          updated_at: string
          zn_mg_kg: number | null
        }
        Insert: {
          acid_sat_pct?: number | null
          b_mg_kg?: number | null
          ca_mg_kg?: number | null
          clay_pct?: number | null
          created_at?: string
          created_by?: string | null
          cu_mg_kg?: number | null
          date?: string
          deleted_at?: string | null
          depth_cm?: number | null
          farm_id: string
          field_id: string
          id?: string
          k_mg_kg?: number | null
          lab?: string | null
          mg_mg_kg?: number | null
          na_mg_kg?: number | null
          notes?: string | null
          organic_c_pct?: number | null
          p_mg_kg?: number | null
          ph_kcl?: number | null
          ph_water?: number | null
          resistance_ohm?: number | null
          s_mg_kg?: number | null
          updated_at?: string
          zn_mg_kg?: number | null
        }
        Update: {
          acid_sat_pct?: number | null
          b_mg_kg?: number | null
          ca_mg_kg?: number | null
          clay_pct?: number | null
          created_at?: string
          created_by?: string | null
          cu_mg_kg?: number | null
          date?: string
          deleted_at?: string | null
          depth_cm?: number | null
          farm_id?: string
          field_id?: string
          id?: string
          k_mg_kg?: number | null
          lab?: string | null
          mg_mg_kg?: number | null
          na_mg_kg?: number | null
          notes?: string | null
          organic_c_pct?: number | null
          p_mg_kg?: number | null
          ph_kcl?: number | null
          ph_water?: number | null
          resistance_ohm?: number | null
          s_mg_kg?: number | null
          updated_at?: string
          zn_mg_kg?: number | null
        }
        Relationships: []
      }
      usage_events: {
        Row: {
          action: string
          created_at: string
          farm_id: string | null
          id: number
          screen: string
          user_id: string
        }
        Insert: {
          action?: string
          created_at?: string
          farm_id?: string | null
          id?: number
          screen: string
          user_id?: string
        }
        Update: {
          action?: string
          created_at?: string
          farm_id?: string | null
          id?: number
          screen?: string
          user_id?: string
        }
        Relationships: []
      }
      water_pipes: {
        Row: {
          created_at: string
          created_by: string | null
          deleted_at: string | null
          diameter_mm: number | null
          farm_id: string
          from_point_id: string | null
          id: string
          kind: string
          line: Json
          material: string | null
          name: string
          notes: string | null
          to_point_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          diameter_mm?: number | null
          farm_id: string
          from_point_id?: string | null
          id?: string
          kind?: string
          line: Json
          material?: string | null
          name: string
          notes?: string | null
          to_point_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          diameter_mm?: number | null
          farm_id?: string
          from_point_id?: string | null
          id?: string
          kind?: string
          line?: Json
          material?: string | null
          name?: string
          notes?: string | null
          to_point_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      water_points: {
        Row: {
          sensor_token: string | null
          capacity_litres: number | null
          check_every_days: number | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          depth_m: number | null
          farm_id: string
          height_m: number | null
          id: string
          kind: string
          lat: number
          lng: number
          name: string
          notes: string | null
          sensor_id: string | null
          sensor_kind: string | null
          stand_m: number | null
          updated_at: string
        }
        Insert: {
          sensor_token?: string | null
          capacity_litres?: number | null
          check_every_days?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          depth_m?: number | null
          farm_id: string
          height_m?: number | null
          id?: string
          kind?: string
          lat: number
          lng: number
          name: string
          notes?: string | null
          sensor_id?: string | null
          sensor_kind?: string | null
          stand_m?: number | null
          updated_at?: string
        }
        Update: {
          sensor_token?: string | null
          capacity_litres?: number | null
          check_every_days?: number | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          depth_m?: number | null
          farm_id?: string
          height_m?: number | null
          id?: string
          kind?: string
          lat?: number
          lng?: number
          name?: string
          notes?: string | null
          sensor_id?: string | null
          sensor_kind?: string | null
          stand_m?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      weather_log: {
        Row: {
          created_at: string
          farm_id: string
          gust_kmh: number | null
          hour: string
          humidity: number | null
          temp_c: number | null
          wind_dir: number | null
          wind_kmh: number | null
        }
        Insert: {
          created_at?: string
          farm_id: string
          gust_kmh?: number | null
          hour: string
          humidity?: number | null
          temp_c?: number | null
          wind_dir?: number | null
          wind_kmh?: number | null
        }
        Update: {
          created_at?: string
          farm_id?: string
          gust_kmh?: number | null
          hour?: string
          humidity?: number | null
          temp_c?: number | null
          wind_dir?: number | null
          wind_kmh?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "weather_log_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      work_diary: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          deleted_at: string | null
          farm_id: string
          hours: number | null
          id: string
          notes: string
          staff_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          date: string
          deleted_at?: string | null
          farm_id: string
          hours?: number | null
          id?: string
          notes: string
          staff_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          deleted_at?: string | null
          farm_id?: string
          hours?: number | null
          id?: string
          notes?: string
          staff_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_diary_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_diary_farm_id_staff_id_fkey"
            columns: ["farm_id", "staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      usage_summary: {
        Args: { days?: number }
        Returns: { farm_id: string | null; farm_name: string | null; screen: string; action: string; opens: number; people: number; last_used: string; last_30_days: number }[]
      }
      water_sensor_reading: {
        Args: { p_token: string; p_level_pct?: number; p_reading?: number }
        Returns: Json
      }
      accept_invites: { Args: never; Returns: number }
      is_app_admin: { Args: never; Returns: boolean }
      create_farm: {
        Args: { p_location?: string; p_name: string }
        Returns: string
      }
      load_sample_data: { Args: { p_farm: string }; Returns: undefined }
      next_invoice_number: { Args: { p_farm: string }; Returns: string }
      push_config: {
        Args: never
        Returns: {
          notify_secret: string
          private_key: string
          public_key: string
        }[]
      }
      staff_directory: {
        Args: { fid: string }
        Returns: {
          active: boolean
          full_name: string
          id: string
          job_title: string
          user_id: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
