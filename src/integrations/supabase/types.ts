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
          rg?: string | null
          state_registration?: string | null
          trade_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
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
          unit?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      imported_price_rows: {
        Row: {
          code: string | null
          created_at: string | null
          id: string
          name: string
          price_biweekly: number | null
          price_daily: number | null
          price_monthly: number | null
          price_sale: number | null
          price_weekly: number | null
          user_id: string
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          id?: string
          name: string
          price_biweekly?: number | null
          price_daily?: number | null
          price_monthly?: number | null
          price_sale?: number | null
          price_weekly?: number | null
          user_id?: string
        }
        Update: {
          code?: string | null
          created_at?: string | null
          id?: string
          name?: string
          price_biweekly?: number | null
          price_daily?: number | null
          price_monthly?: number | null
          price_sale?: number | null
          price_weekly?: number | null
          user_id?: string
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          bg_removal_method: string
          card_style: string
          created_at: string | null
          currency: string | null
          global_discount: number | null
          id: string
          logo_url: string | null
          message_template: string | null
          quote_template: string | null
          sale_message_template: string | null
          sale_quote_template: string | null
          store_name: string | null
          theme_colors: Json | null
          updated_at: string | null
          user_id: string
          whatsapp_number: string | null
        }
        Insert: {
          bg_removal_method?: string
          card_style?: string
          created_at?: string | null
          currency?: string | null
          global_discount?: number | null
          id?: string
          logo_url?: string | null
          message_template?: string | null
          quote_template?: string | null
          sale_message_template?: string | null
          sale_quote_template?: string | null
          store_name?: string | null
          theme_colors?: Json | null
          updated_at?: string | null
          user_id?: string
          whatsapp_number?: string | null
        }
        Update: {
          bg_removal_method?: string
          card_style?: string
          created_at?: string | null
          currency?: string | null
          global_discount?: number | null
          id?: string
          logo_url?: string | null
          message_template?: string | null
          quote_template?: string | null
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "vendedor" | "financeiro" | "operacional"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
    },
  },
} as const
