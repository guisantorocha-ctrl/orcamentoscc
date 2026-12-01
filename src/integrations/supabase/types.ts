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
          results: Json
          user_id: string
        }
        Insert: {
          cache_key: string
          expires_at: string
          results: Json
          user_id: string
        }
        Update: {
          cache_key?: string
          expires_at?: string
          results?: Json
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
      equipment_maintenance: {
        Row: {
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
        Insert: {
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
      platform_admins: {
        Row: {
          user_id: string
        }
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
          prices: Json
          updated_at: string
        }
        Insert: {
          id?: number
          pix_city?: string | null
          pix_key?: string | null
          pix_name?: string | null
          prices?: Json
          updated_at?: string
        }
        Update: {
          id?: number
          pix_city?: string | null
          pix_key?: string | null
          pix_name?: string | null
          prices?: Json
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
          condition: Database["public"]["Enums"]["return_item_condition"]
          contract_item_id: string | null
          created_at: string
          damage_cost: number
          damage_description: string | null
          equipment_id: string | null
          equipment_name: string
          id: string
          photos: Json
          qty_returned: number
          return_id: string
        }
        Insert: {
          condition?: Database["public"]["Enums"]["return_item_condition"]
          contract_item_id?: string | null
          created_at?: string
          damage_cost?: number
          damage_description?: string | null
          equipment_id?: string | null
          equipment_name: string
          id?: string
          photos?: Json
          qty_returned?: number
          return_id: string
        }
        Update: {
          condition?: Database["public"]["Enums"]["return_item_condition"]
          contract_item_id?: string | null
          created_at?: string
          damage_cost?: number
          damage_description?: string | null
          equipment_id?: string | null
          equipment_name?: string
          id?: string
          photos?: Json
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
          observations: string | null
          responsible: string | null
          return_date: string
          status: Database["public"]["Enums"]["return_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          contract_id: string
          created_at?: string
          damage_total?: number
          id?: string
          observations?: string | null
          responsible?: string | null
          return_date?: string
          status?: Database["public"]["Enums"]["return_status"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          contract_id?: string
          created_at?: string
          damage_total?: number
          id?: string
          observations?: string | null
          responsible?: string | null
          return_date?: string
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
        ]
      }
      store_settings: {
        Row: {
          apply_discount_to_sale: boolean
          bg_removal_method: string
          card_style: string
          created_at: string | null
          currency: string | null
          global_discount: number | null
          id: string
          logo_url: string | null
          message_template: string | null
          quote_template: string | null
          registration_token: string
          sale_message_template: string | null
          sale_quote_template: string | null
          store_name: string | null
          theme_colors: Json | null
          updated_at: string | null
          user_id: string
          whatsapp_number: string | null
        }
        Insert: {
          apply_discount_to_sale?: boolean
          bg_removal_method?: string
          card_style?: string
          created_at?: string | null
          currency?: string | null
          global_discount?: number | null
          id?: string
          logo_url?: string | null
          message_template?: string | null
          quote_template?: string | null
          registration_token?: string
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
          created_at?: string | null
          currency?: string | null
          global_discount?: number | null
          id?: string
          logo_url?: string | null
          message_template?: string | null
          quote_template?: string | null
          registration_token?: string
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
        Args: never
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
      equipment_reserved_qty: {
        Args: {
          _end: string
          _equipment_id: string
          _exclude_contract?: string
          _start: string
        }
        Returns: number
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
      is_org_admin: { Args: never; Returns: boolean }
      is_platform_admin: { Args: never; Returns: boolean }
      mark_overdue_invoices: { Args: never; Returns: undefined }
      my_org_id: { Args: never; Returns: string }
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
      app_role: "admin" | "vendedor" | "financeiro" | "operacional"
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
      app_role: ["admin", "vendedor", "financeiro", "operacional"],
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
