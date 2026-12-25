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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      client_analysis_history: {
        Row: {
          client_id: string
          created_at: string
          id: string
          new_status: string
          notes: string | null
          previous_status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          new_status: string
          notes?: string | null
          previous_status?: string | null
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          new_status?: string
          notes?: string | null
          previous_status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_analysis_history_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      client_documents: {
        Row: {
          client_id: string
          created_at: string
          doc_type: string
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          notes: string | null
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          doc_type: string
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          storage_path: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          doc_type?: string
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          address_city: string | null
          address_complement: string | null
          address_neighborhood: string | null
          address_number: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          analysis_status: string
          birth_date: string | null
          cnpj: string | null
          company: string | null
          contact_person: string | null
          contact_person_cpf: string | null
          cpf: string | null
          created_at: string | null
          deleted_at: string | null
          email: string | null
          id: string
          internal_notes: string | null
          legal_name: string | null
          name: string
          person_type: string
          phone: string | null
          registration_consent_at: string | null
          registration_source: string
          rg: string | null
          state_registration: string | null
          trade_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_city?: string | null
          address_complement?: string | null
          address_neighborhood?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          analysis_status?: string
          birth_date?: string | null
          cnpj?: string | null
          company?: string | null
          contact_person?: string | null
          contact_person_cpf?: string | null
          cpf?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          id?: string
          internal_notes?: string | null
          legal_name?: string | null
          name: string
          person_type?: string
          phone?: string | null
          registration_consent_at?: string | null
          registration_source?: string
          rg?: string | null
          state_registration?: string | null
          trade_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          address_city?: string | null
          address_complement?: string | null
          address_neighborhood?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          analysis_status?: string
          birth_date?: string | null
          cnpj?: string | null
          company?: string | null
          contact_person?: string | null
          contact_person_cpf?: string | null
          cpf?: string | null
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          id?: string
          internal_notes?: string | null
          legal_name?: string | null
          name?: string
          person_type?: string
          phone?: string | null
          registration_consent_at?: string | null
          registration_source?: string
          rg?: string | null
          state_registration?: string | null
          trade_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contract_asset_allocations: {
        Row: {
          asset_id: string
          contract_item_id: string
          created_at: string
          id: string
          returned_at: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          contract_item_id: string
          created_at?: string
          id?: string
          returned_at?: string | null
        }
        Update: {
          asset_id?: string
          contract_item_id?: string
          created_at?: string
          id?: string
          returned_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_asset_allocations_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "equipment_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_asset_allocations_contract_item_id_fkey"
            columns: ["contract_item_id"]
            isOneToOne: false
            referencedRelation: "contract_items"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_items: {
        Row: {
          contract_id: string
          created_at: string
          discount_percent: number
          equipment_id: string | null
          equipment_snapshot: Json | null
          id: string
          period: string | null
          qty: number
          sort_order: number
          subtotal: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          discount_percent?: number
          equipment_id?: string | null
          equipment_snapshot?: Json | null
          id?: string
          period?: string | null
          qty?: number
          sort_order?: number
          subtotal?: number
          unit_price?: number
        }
        Update: {
          contract_id?: string
          created_at?: string
          discount_percent?: number
          equipment_id?: string | null
          equipment_snapshot?: Json | null
          id?: string
          period?: string | null
          qty?: number
          sort_order?: number
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "contract_items_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_items_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_operations: {
        Row: {
          contract_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          details: NonNullable<Json>
          id?: string
          kind: string
          user_id?: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_operations_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          billing_period: string | null
          canceled_at: string | null
          client_id: string | null
          client_snapshot: Json | null
          created_at: string
          deleted_at: string | null
          delivery_cost: number
          discount_percent: number
          end_date: string | null
          finalized_at: string | null
          id: string
          interest_rate: number
          items_total: number
          number: string
          observations: string | null
          payment_method: string | null
          pickup_cost: number
          quote_id: string | null
          renewal_count: number
          renewed_from: string | null
          rental_timing: Json | null
          sign_token: string | null
          sign_token_expires_at: string | null
          signature_data: string | null
          signature_method: string | null
          signed_at: string | null
          signed_content_hash: string | null
          signed_snapshot: Json | null
          signer_doc: string | null
          signer_ip: string | null
          signer_name: string | null
          signer_selfie_path: string | null
          signer_user_agent: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["contract_status"]
          terms_config_snapshot: Json | null
          total: number | null
          updated_at: string
          user_id: string
          work_address: string | null
          work_contact: string | null
          work_lat: number | null
          work_lng: number | null
          work_name: string | null
          work_phone: string | null
        }
        ComputedFields: never
        Insert: {
          billing_period?: string | null
          canceled_at?: string | null
          client_id?: string | null
          client_snapshot?: Json | null
          created_at?: string
          deleted_at?: string | null
          delivery_cost?: number
          discount_percent?: number
          end_date?: string | null
          finalized_at?: string | null
          id?: string
          interest_rate?: number
          items_total?: number
          number: string
          observations?: string | null
          payment_method?: string | null
          pickup_cost?: number
          quote_id?: string | null
          renewal_count?: number
          renewed_from?: string | null
          rental_timing?: Json | null
          sign_token?: string | null
          sign_token_expires_at?: string | null
          signature_data?: string | null
          signature_method?: string | null
          signed_at?: string | null
          signed_content_hash?: string | null
          signed_snapshot?: Json | null
          signer_doc?: string | null
          signer_ip?: string | null
          signer_name?: string | null
          signer_selfie_path?: string | null
          signer_user_agent?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          terms_config_snapshot?: Json | null
          total?: number | null
          updated_at?: string
          user_id?: string
          work_address?: string | null
          work_contact?: string | null
          work_lat?: number | null
          work_lng?: number | null
          work_name?: string | null
          work_phone?: string | null
        }
        Update: {
          billing_period?: string | null
          canceled_at?: string | null
          client_id?: string | null
          client_snapshot?: Json | null
          created_at?: string
          deleted_at?: string | null
          delivery_cost?: number
          discount_percent?: number
          end_date?: string | null
          finalized_at?: string | null
          id?: string
          interest_rate?: number
          items_total?: number
          number?: string
          observations?: string | null
          payment_method?: string | null
          pickup_cost?: number
          quote_id?: string | null
          renewal_count?: number
          renewed_from?: string | null
          rental_timing?: Json | null
          sign_token?: string | null
          sign_token_expires_at?: string | null
          signature_data?: string | null
          signature_method?: string | null
          signed_at?: string | null
          signed_content_hash?: string | null
          signed_snapshot?: Json | null
          signer_doc?: string | null
          signer_ip?: string | null
          signer_name?: string | null
          signer_selfie_path?: string | null
          signer_user_agent?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["contract_status"]
          terms_config_snapshot?: Json | null
          total?: number | null
          updated_at?: string
          user_id?: string
          work_address?: string | null
          work_contact?: string | null
          work_lat?: number | null
          work_lng?: number | null
          work_name?: string | null
          work_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_agent_cache: {
        Row: {
          cache_key: string
          expires_at: string
          results: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          expires_at: string
          results: NonNullable<Json>
          user_id: string
        }
        Update: {
          cache_key?: string
          expires_at?: string
          results?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      crm_agent_state: {
        Row: {
          blocked_reason: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_reason?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          blocked_reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_interactions: {
        Row: {
          created_at: string
          id: string
          lead_id: string
          next_contact_at: string | null
          result: string | null
          summary: string
          type: Database["public"]["Enums"]["interaction_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lead_id: string
          next_contact_at?: string | null
          result?: string | null
          summary: string
          type: Database["public"]["Enums"]["interaction_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lead_id?: string
          next_contact_at?: string | null
          result?: string | null
          summary?: string
          type?: Database["public"]["Enums"]["interaction_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_interactions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_leads: {
        Row: {
          address: string | null
          ai_reason: string | null
          ai_score: number | null
          city: string | null
          company_name: string
          contact_name: string | null
          converted_client_id: string | null
          created_at: string
          email: string | null
          google_place_id: string | null
          id: string
          last_contact_at: string | null
          lat: number | null
          lng: number | null
          neighborhood: string | null
          next_contact_at: string | null
          notes: string | null
          phone: string | null
          segment: Database["public"]["Enums"]["lead_segment"]
          status: Database["public"]["Enums"]["lead_status"]
          unit: Database["public"]["Enums"]["store_unit"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          ai_reason?: string | null
          ai_score?: number | null
          city?: string | null
          company_name: string
          contact_name?: string | null
          converted_client_id?: string | null
          created_at?: string
          email?: string | null
          google_place_id?: string | null
          id?: string
          last_contact_at?: string | null
          lat?: number | null
          lng?: number | null
          neighborhood?: string | null
          next_contact_at?: string | null
          notes?: string | null
          phone?: string | null
          segment?: Database["public"]["Enums"]["lead_segment"]
          status?: Database["public"]["Enums"]["lead_status"]
          unit: Database["public"]["Enums"]["store_unit"]
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          ai_reason?: string | null
          ai_score?: number | null
          city?: string | null
          company_name?: string
          contact_name?: string | null
          converted_client_id?: string | null
          created_at?: string
          email?: string | null
          google_place_id?: string | null
          id?: string
          last_contact_at?: string | null
          lat?: number | null
          lng?: number | null
          neighborhood?: string | null
          next_contact_at?: string | null
          notes?: string | null
          phone?: string | null
          segment?: Database["public"]["Enums"]["lead_segment"]
          status?: Database["public"]["Enums"]["lead_status"]
          unit?: Database["public"]["Enums"]["store_unit"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_converted_client_id_fkey"
            columns: ["converted_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      damage_charges: {
        Row: {
          amount: number
          contract_id: string | null
          created_at: string
          description: string | null
          equipment_id: string | null
          id: string
          invoice_id: string | null
          return_id: string | null
          return_item_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          contract_id?: string | null
          created_at?: string
          description?: string | null
          equipment_id?: string | null
          id?: string
          invoice_id?: string | null
          return_id?: string | null
          return_item_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          contract_id?: string | null
          created_at?: string
          description?: string | null
          equipment_id?: string | null
          id?: string
          invoice_id?: string | null
          return_id?: string | null
          return_item_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "damage_charges_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "damage_charges_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "damage_charges_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "damage_charges_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "returns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "damage_charges_return_item_id_fkey"
            columns: ["return_item_id"]
            isOneToOne: false
            referencedRelation: "return_items"
            referencedColumns: ["id"]
          },
        ]
      }
      doc_counters: {
        Row: {
          doc_type: string
          last_number: number
          year: number
        }
        ComputedFields: never
        Insert: {
          doc_type: string
          last_number?: number
          year: number
        }
        Update: {
          doc_type?: string
          last_number?: number
          year?: number
        }
        Relationships: []
      }
      equipment_assets: {
        Row: {
          asset_code: string
          created_at: string
          equipment_id: string
          id: string
          serial_number: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_code: string
          created_at?: string
          equipment_id: string
          id?: string
          serial_number?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          asset_code?: string
          created_at?: string
          equipment_id?: string
          id?: string
          serial_number?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_assets_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_maintenance: {
        Row: {
          asset_id: string | null
          completed_at: string | null
          created_at: string
          equipment_id: string
          id: string
          qty: number
          reason: string | null
          return_item_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset_id?: string | null
          completed_at?: string | null
          created_at?: string
          equipment_id: string
          id?: string
          qty?: number
          reason?: string | null
          return_item_id?: string | null
          status?: string
          user_id?: string
        }
        Update: {
          asset_id?: string | null
          completed_at?: string | null
          created_at?: string
          equipment_id?: string
          id?: string
          qty?: number
          reason?: string | null
          return_item_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_maintenance_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "equipment_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_maintenance_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_maintenance_return_item_id_fkey"
            columns: ["return_item_id"]
            isOneToOne: false
            referencedRelation: "return_items"
            referencedColumns: ["id"]
          },
        ]
      }
      equipments: {
        Row: {
          available: boolean | null
          category: string | null
          code: string | null
          created_at: string | null
          description: string | null
          id: string
          image: string | null
          item_type: string
          name: string
          price_biweekly: number | null
          price_daily: number | null
          price_monthly: number | null
          price_weekly: number | null
          sale_price: number | null
          sort_order: number | null
          stock_quantity: number
          unit: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          available?: boolean | null
          category?: string | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          item_type?: string
          name: string
          price_biweekly?: number | null
          price_daily?: number | null
          price_monthly?: number | null
          price_weekly?: number | null
          sale_price?: number | null
          sort_order?: number | null
          stock_quantity?: number
          unit?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          available?: boolean | null
          category?: string | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          item_type?: string
          name?: string
          price_biweekly?: number | null
          price_daily?: number | null
          price_monthly?: number | null
          price_weekly?: number | null
          sale_price?: number | null
          sort_order?: number | null
          stock_quantity?: number
          unit?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      imported_price_rows: {
        Row: {
          code: string | null
          cost_price: number | null
          created_at: string | null
          id: string
          name: string
          price_biweekly: number | null
          price_daily: number | null
          price_monthly: number | null
          price_sale: number | null
          price_weekly: number | null
          row_type: string
          stock_quantity: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          cost_price?: number | null
          created_at?: string | null
          id?: string
          name: string
          price_biweekly?: number | null
          price_daily?: number | null
          price_monthly?: number | null
          price_sale?: number | null
          price_weekly?: number | null
          row_type?: string
          stock_quantity?: number | null
          user_id?: string
        }
        Update: {
          code?: string | null
          cost_price?: number | null
          created_at?: string | null
          id?: string
          name?: string
          price_biweekly?: number | null
          price_daily?: number | null
          price_monthly?: number | null
          price_sale?: number | null
          price_weekly?: number | null
          row_type?: string
          stock_quantity?: number | null
          user_id?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          boleto_line: string | null
          boleto_url: string | null
          client_id: string | null
          client_snapshot: Json | null
          contract_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          invoice_number: string
          notes: string | null
          paid_at: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          period_end: string | null
          period_start: string | null
          quote_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          boleto_line?: string | null
          boleto_url?: string | null
          client_id?: string | null
          client_snapshot?: Json | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          invoice_number: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          period_end?: string | null
          period_start?: string | null
          quote_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          boleto_line?: string | null
          boleto_url?: string | null
          client_id?: string | null
          client_snapshot?: Json | null
          contract_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string
          notes?: string | null
          paid_at?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          period_end?: string | null
          period_start?: string | null
          quote_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invites: {
        Row: {
          created_at: string
          email: string
          id: string
          org_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          org_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          org_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          org_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          org_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          org_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          cnpj: string | null
          created_at: string
          id: string
          name: string
          owner_id: string
          paid_until: string | null
          payment_notified_at: string | null
          plan: string
          status: string
          trial_ends_at: string
        }
        ComputedFields: never
        Insert: {
          cnpj?: string | null
          created_at?: string
          id?: string
          name: string
          owner_id: string
          paid_until?: string | null
          payment_notified_at?: string | null
          plan?: string
          status?: string
          trial_ends_at?: string
        }
        Update: {
          cnpj?: string | null
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          paid_until?: string | null
          payment_notified_at?: string | null
          plan?: string
          status?: string
          trial_ends_at?: string
        }
        Relationships: []
      }
      pickup_request_items: {
        Row: {
          asset_codes: string | null
          condition: string | null
          contract_item_id: string | null
          created_at: string
          equipment_name: string
          id: string
          notes: string | null
          qty_done: number | null
          qty_planned: number
          request_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          asset_codes?: string | null
          condition?: string | null
          contract_item_id?: string | null
          created_at?: string
          equipment_name: string
          id?: string
          notes?: string | null
          qty_done?: number | null
          qty_planned?: number
          request_id: string
          sort_order?: number
        }
        Update: {
          asset_codes?: string | null
          condition?: string | null
          contract_item_id?: string | null
          created_at?: string
          equipment_name?: string
          id?: string
          notes?: string | null
          qty_done?: number | null
          qty_planned?: number
          request_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "pickup_request_items_contract_item_id_fkey"
            columns: ["contract_item_id"]
            isOneToOne: false
            referencedRelation: "contract_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pickup_request_items_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "pickup_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      pickup_requests: {
        Row: {
          checkin_at: string | null
          checkin_lat: number | null
          checkin_lng: number | null
          client_name: string | null
          complete_lat: number | null
          complete_lng: number | null
          completed_at: string | null
          contract_id: string | null
          contract_number: string | null
          created_at: string
          driver_id: string | null
          driver_notes: string | null
          driver_requirements: Json | null
          id: string
          instructions: string | null
          kind: string
          number: string
          photos: NonNullable<Json>
          receiver_doc: string | null
          receiver_name: string | null
          scheduled_date: string
          signature_data: string | null
          site_contact: string | null
          site_phone: string | null
          status: string
          time_window: string | null
          updated_at: string
          user_id: string
          work_address: string | null
          work_lat: number | null
          work_lng: number | null
          work_name: string | null
        }
        ComputedFields: never
        Insert: {
          checkin_at?: string | null
          checkin_lat?: number | null
          checkin_lng?: number | null
          client_name?: string | null
          complete_lat?: number | null
          complete_lng?: number | null
          completed_at?: string | null
          contract_id?: string | null
          contract_number?: string | null
          created_at?: string
          driver_id?: string | null
          driver_notes?: string | null
          driver_requirements?: Json | null
          id?: string
          instructions?: string | null
          kind?: string
          number: string
          photos?: NonNullable<Json>
          receiver_doc?: string | null
          receiver_name?: string | null
          scheduled_date?: string
          signature_data?: string | null
          site_contact?: string | null
          site_phone?: string | null
          status?: string
          time_window?: string | null
          updated_at?: string
          user_id?: string
          work_address?: string | null
          work_lat?: number | null
          work_lng?: number | null
          work_name?: string | null
        }
        Update: {
          checkin_at?: string | null
          checkin_lat?: number | null
          checkin_lng?: number | null
          client_name?: string | null
          complete_lat?: number | null
          complete_lng?: number | null
          completed_at?: string | null
          contract_id?: string | null
          contract_number?: string | null
          created_at?: string
          driver_id?: string | null
          driver_notes?: string | null
          driver_requirements?: Json | null
          id?: string
          instructions?: string | null
          kind?: string
          number?: string
          photos?: NonNullable<Json>
          receiver_doc?: string | null
          receiver_name?: string | null
          scheduled_date?: string
          signature_data?: string | null
          site_contact?: string | null
          site_phone?: string | null
          status?: string
          time_window?: string | null
          updated_at?: string
          user_id?: string
          work_address?: string | null
          work_lat?: number | null
          work_lng?: number | null
          work_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pickup_requests_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          id: number
          pix_city: string | null
          pix_key: string | null
          pix_name: string | null
          prices: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          pix_city?: string | null
          pix_key?: string | null
          pix_name?: string | null
          prices?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: number
          pix_city?: string | null
          pix_key?: string | null
          pix_name?: string | null
          prices?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      quote_items: {
        Row: {
          created_at: string
          equipment_id: string | null
          equipment_snapshot: Json | null
          id: string
          period: string | null
          qty: number
          quote_id: string
          sort_order: number
          subtotal: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          equipment_id?: string | null
          equipment_snapshot?: Json | null
          id?: string
          period?: string | null
          qty?: number
          quote_id: string
          sort_order?: number
          subtotal?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          equipment_id?: string | null
          equipment_snapshot?: Json | null
          id?: string
          period?: string | null
          qty?: number
          quote_id?: string
          sort_order?: number
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_items_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_items_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          approved_at: string | null
          client_id: string | null
          client_snapshot: Json | null
          created_at: string
          deleted_at: string | null
          delivery_cost: number | null
          discount_percent: number | null
          end_date: string | null
          expires_at: string | null
          id: string
          items_total: number | null
          moving_parts_cost: number | null
          number: string
          observations: string | null
          payment_method: string | null
          pickup_cost: number | null
          refused_at: string | null
          sent_at: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["quote_status"]
          total: number | null
          updated_at: string
          user_id: string
          validity_days: number | null
          work_address: string | null
          work_contact: string | null
          work_name: string | null
          work_phone: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          client_id?: string | null
          client_snapshot?: Json | null
          created_at?: string
          deleted_at?: string | null
          delivery_cost?: number | null
          discount_percent?: number | null
          end_date?: string | null
          expires_at?: string | null
          id?: string
          items_total?: number | null
          moving_parts_cost?: number | null
          number: string
          observations?: string | null
          payment_method?: string | null
          pickup_cost?: number | null
          refused_at?: string | null
          sent_at?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          total?: number | null
          updated_at?: string
          user_id?: string
          validity_days?: number | null
          work_address?: string | null
          work_contact?: string | null
          work_name?: string | null
          work_phone?: string | null
        }
        Update: {
          approved_at?: string | null
          client_id?: string | null
          client_snapshot?: Json | null
          created_at?: string
          deleted_at?: string | null
          delivery_cost?: number | null
          discount_percent?: number | null
          end_date?: string | null
          expires_at?: string | null
          id?: string
          items_total?: number | null
          moving_parts_cost?: number | null
          number?: string
          observations?: string | null
          payment_method?: string | null
          pickup_cost?: number | null
          refused_at?: string | null
          sent_at?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["quote_status"]
          total?: number | null
          updated_at?: string
          user_id?: string
          validity_days?: number | null
          work_address?: string | null
          work_contact?: string | null
          work_name?: string | null
          work_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_rate_limits: {
        Row: {
          attempts: number
          key_hash: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          key_hash: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key_hash?: string
          window_start?: string
        }
        Relationships: []
      }
      return_items: {
        Row: {
          asset_ids: string[]
          condition: Database["public"]["Enums"]["return_item_condition"]
          contract_item_id: string | null
          created_at: string
          damage_cost: number
          damage_description: string | null
          equipment_id: string | null
          equipment_name: string
          id: string
          photos: NonNullable<Json>
          qty_returned: number
          return_id: string
        }
        ComputedFields: never
        Insert: {
          asset_ids?: string[]
          condition?: Database["public"]["Enums"]["return_item_condition"]
          contract_item_id?: string | null
          created_at?: string
          damage_cost?: number
          damage_description?: string | null
          equipment_id?: string | null
          equipment_name: string
          id?: string
          photos?: NonNullable<Json>
          qty_returned?: number
          return_id: string
        }
        Update: {
          asset_ids?: string[]
          condition?: Database["public"]["Enums"]["return_item_condition"]
          contract_item_id?: string | null
          created_at?: string
          damage_cost?: number
          damage_description?: string | null
          equipment_id?: string | null
          equipment_name?: string
          id?: string
          photos?: NonNullable<Json>
          qty_returned?: number
          return_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "return_items_contract_item_id_fkey"
            columns: ["contract_item_id"]
            isOneToOne: false
            referencedRelation: "contract_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_items_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "equipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "return_items_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "returns"
            referencedColumns: ["id"]
          },
        ]
      }
      returns: {
        Row: {
          contract_id: string
          created_at: string
          damage_total: number
          id: string
          late_days: number
          late_invoice_id: string | null
          late_total: number
          observations: string | null
          responsible: string | null
          return_date: string
          returned_at: string | null
          status: Database["public"]["Enums"]["return_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          damage_total?: number
          id?: string
          late_days?: number
          late_invoice_id?: string | null
          late_total?: number
          observations?: string | null
          responsible?: string | null
          return_date?: string
          returned_at?: string | null
          status?: Database["public"]["Enums"]["return_status"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          damage_total?: number
          id?: string
          late_days?: number
          late_invoice_id?: string | null
          late_total?: number
          observations?: string | null
          responsible?: string | null
          return_date?: string
          returned_at?: string | null
          status?: Database["public"]["Enums"]["return_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "returns_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "returns_late_invoice_id_fkey"
            columns: ["late_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      store_settings: {
        Row: {
          apply_discount_to_sale: boolean
          bg_removal_method: string
          card_style: string
          company_profile: NonNullable<Json>
          contract_terms: NonNullable<Json>
          created_at: string | null
          currency: string | null
          global_discount: number | null
          id: string
          logistics_settings: Json | null
          logo_url: string | null
          message_template: string | null
          operational_messages: NonNullable<Json>
          payment_preferences: NonNullable<Json>
          quote_template: string | null
          registration_token: string
          rental_rules: NonNullable<Json>
          sale_message_template: string | null
          sale_quote_template: string | null
          store_name: string | null
          theme_colors: Json | null
          updated_at: string | null
          user_id: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          apply_discount_to_sale?: boolean
          bg_removal_method?: string
          card_style?: string
          company_profile?: NonNullable<Json>
          contract_terms?: NonNullable<Json>
          created_at?: string | null
          currency?: string | null
          global_discount?: number | null
          id?: string
          logistics_settings?: Json | null
          logo_url?: string | null
          message_template?: string | null
          operational_messages?: NonNullable<Json>
          payment_preferences?: NonNullable<Json>
          quote_template?: string | null
          registration_token?: string
          rental_rules?: NonNullable<Json>
          sale_message_template?: string | null
          sale_quote_template?: string | null
          store_name?: string | null
          theme_colors?: Json | null
          updated_at?: string | null
          user_id?: string
          whatsapp_number?: string | null
        }
        Update: {
          apply_discount_to_sale?: boolean
          bg_removal_method?: string
          card_style?: string
          company_profile?: NonNullable<Json>
          contract_terms?: NonNullable<Json>
          created_at?: string | null
          currency?: string | null
          global_discount?: number | null
          id?: string
          logistics_settings?: Json | null
          logo_url?: string | null
          message_template?: string | null
          operational_messages?: NonNullable<Json>
          payment_preferences?: NonNullable<Json>
          quote_template?: string | null
          registration_token?: string
          rental_rules?: NonNullable<Json>
          sale_message_template?: string | null
          sale_quote_template?: string | null
          store_name?: string | null
          theme_colors?: Json | null
          updated_at?: string | null
          user_id?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_conversations: {
        Row: {
          client_id: string | null
          contact_name: string
          created_at: string
          id: string
          last_message_at: string
          last_message_preview: string | null
          owner_id: string
          phone: string
          unread_count: number
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          contact_name?: string
          created_at?: string
          id?: string
          last_message_at?: string
          last_message_preview?: string | null
          owner_id?: string
          phone: string
          unread_count?: number
        }
        Update: {
          client_id?: string | null
          contact_name?: string
          created_at?: string
          id?: string
          last_message_at?: string
          last_message_preview?: string | null
          owner_id?: string
          phone?: string
          unread_count?: number
        }
        Relationships: []
      }
      whatsapp_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          direction: string
          equipment_id: string | null
          error: string | null
          id: string
          kind: string
          media_url: string | null
          owner_id: string
          status: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          conversation_id: string
          created_at?: string
          direction?: string
          equipment_id?: string | null
          error?: string | null
          id?: string
          kind?: string
          media_url?: string | null
          owner_id?: string
          status?: string
          wa_message_id?: string | null
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          direction?: string
          equipment_id?: string | null
          error?: string | null
          id?: string
          kind?: string
          media_url?: string | null
          owner_id?: string
          status?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          id: string
          roles: string[]
        }[]
      }
      admin_set_user_role: {
        Args: {
          _grant: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      cancel_invite: { Args: { _id: string }; Returns: undefined }
      claim_registration_attempt: { Args: { _key: string }; Returns: boolean }
      commercial_report: { Args: { _days?: number }; Returns: Json }
      complete_rental_maintenance: { Args: { _id: string }; Returns: undefined }
      create_pickup_request: {
        Args: {
          _contact: string
          _contract: string
          _date: string
          _driver: string
          _instructions: string
          _items: Json
          _kind: string
          _phone: string
          _window: string
        }
        Returns: string
      }
      driver_checkin: {
        Args: { _id: string; _lat: number; _lng: number }
        Returns: undefined
      }
      driver_complete_pickup: {
        Args: {
          _doc: string
          _id: string
          _items: Json
          _lat: number
          _lng: number
          _notes: string
          _photos: Json
          _receiver: string
          _signature: string
        }
        Returns: undefined
      }
      equipment_reserved_qty: {
        Args: {
          _end: string
          _equipment_id: string
          _exclude_contract?: string
          _start: string
        }
        Returns: number
      }
      exchange_rental_equipment: {
        Args: {
          _equipment: string
          _item: string
          _new_asset?: string
          _old_asset?: string
          _qty: number
          _reason: string
        }
        Returns: string
      }
      finish_contract_signature: {
        Args: {
          _agent: string
          _doc: string
          _hash: string
          _image: string
          _ip: string
          _name: string
          _selfie: string
          _token: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_member: { Args: { _email: string }; Returns: undefined }
      is_driver_only: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_org_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      list_org_drivers: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          id: string
        }[]
      }
      logistics_driver_requirements: {
        Args: { _settings: Json }
        Returns: Json
      }
      mark_overdue_invoices: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      my_org_id: { Args: Record<PropertyKey, never>; Returns: string }
      next_doc_number: { Args: { _prefix: string }; Returns: string }
      notify_org_payment: { Args: { _plan: string }; Returns: undefined }
      platform_update_org: {
        Args: {
          _org: string
          _paid_until: string
          _plan: string
          _status: string
          _trial_ends_at: string
        }
        Returns: undefined
      }
      platform_update_settings: {
        Args: {
          _pix_city: string
          _pix_key: string
          _pix_name: string
          _prices: Json
        }
        Returns: undefined
      }
      recovery_clients: {
        Args: {
          _days?: number
          _limit?: number
          _offset?: number
          _search?: string
        }
        Returns: Json
      }
      register_rental_return: {
        Args: {
          _charge?: boolean
          _contract: string
          _date: string
          _id: string
          _invoice?: string
          _items: Json
          _observations: string
          _responsible: string
        }
        Returns: string
      }
      register_timed_rental_return: {
        Args: {
          _charge: boolean
          _contract: string
          _date: string
          _id: string
          _invoice: string
          _items: Json
          _observations: string
          _responsible: string
          _returned_at: string
        }
        Returns: string
      }
      renew_rental_contract: {
        Args: {
          _contract: string
          _expected_end: string
          _invoice?: boolean
          _period: string
        }
        Returns: Json
      }
      rental_late_days: {
        Args: { _date: string; _end: string; _returned: string; _timing: Json }
        Returns: number
      }
      rental_period_days: { Args: { _period: string }; Returns: number }
      same_org: { Args: { _uid: string }; Returns: boolean }
      submit_digital_registration: {
        Args: { _data: Json; _docs: Json; _id: string; _token: string }
        Returns: string
      }
      update_my_org: {
        Args: { _cnpj: string; _name: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "vendedor"
        | "financeiro"
        | "operacional"
        | "motorista"
      contract_status: "ativo" | "finalizado" | "cancelado"
      interaction_type: "ligacao" | "whatsapp" | "visita" | "email" | "outro"
      invoice_status: "pendente" | "pago" | "vencido" | "cancelado"
      lead_segment:
        | "construtora"
        | "condominio"
        | "imobiliaria"
        | "industria"
        | "prefeitura"
        | "outro"
      lead_status:
        | "novo"
        | "em_prospeccao"
        | "orcamento_enviado"
        | "convertido"
        | "perdido"
        | "primeiro_contato_pendente"
        | "primeiro_contato_realizado"
        | "qualificado"
        | "em_negociacao"
        | "aguardando_retorno"
        | "inativo"
      payment_method:
        | "pix"
        | "boleto"
        | "dinheiro"
        | "cartao"
        | "transferencia"
        | "outro"
      quote_status:
        | "rascunho"
        | "enviado"
        | "aprovado"
        | "recusado"
        | "expirado"
      return_item_condition:
        | "ok"
        | "avaria_leve"
        | "avaria_grave"
        | "extraviado"
      return_status: "parcial" | "total" | "cancelada"
      store_unit:
        | "pontal_do_parana"
        | "paranagua"
        | "matinhos"
        | "guaratuba"
        | "morretes"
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
      app_role: ["admin", "vendedor", "financeiro", "operacional", "motorista"],
      contract_status: ["ativo", "finalizado", "cancelado"],
      interaction_type: ["ligacao", "whatsapp", "visita", "email", "outro"],
      invoice_status: ["pendente", "pago", "vencido", "cancelado"],
      lead_segment: [
        "construtora",
        "condominio",
        "imobiliaria",
        "industria",
        "prefeitura",
        "outro",
      ],
      lead_status: [
        "novo",
        "em_prospeccao",
        "orcamento_enviado",
        "convertido",
        "perdido",
        "primeiro_contato_pendente",
        "primeiro_contato_realizado",
        "qualificado",
        "em_negociacao",
        "aguardando_retorno",
        "inativo",
      ],
      payment_method: [
        "pix",
        "boleto",
        "dinheiro",
        "cartao",
        "transferencia",
        "outro",
      ],
      quote_status: ["rascunho", "enviado", "aprovado", "recusado", "expirado"],
      return_item_condition: [
        "ok",
        "avaria_leve",
        "avaria_grave",
        "extraviado",
      ],
      return_status: ["parcial", "total", "cancelada"],
      store_unit: [
        "pontal_do_parana",
        "paranagua",
        "matinhos",
        "guaratuba",
        "morretes",
      ],
    },
  },
} as const
