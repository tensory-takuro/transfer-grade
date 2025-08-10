export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instanciate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          ip_address: unknown | null
          new_values: Json | null
          old_values: Json | null
          record_id: string | null
          table_name: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          ip_address?: unknown | null
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          ip_address?: unknown | null
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      master_data: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      receipt_inspection_records: {
        Row: {
          appearance_ok: boolean | null
          color_tone_ok: boolean | null
          comments: string | null
          container_no_end: string | null
          container_no_start: string | null
          covering_material_match: boolean | null
          covering_material_mill_sheet: string | null
          covering_material_record: string | null
          created_at: string
          dimension_frequency_match: boolean | null
          dimension_method_match: boolean | null
          dimension_results_pass: boolean | null
          dimension_spec_match: boolean | null
          drawing_no_assembly_part: string | null
          drawing_no_dimension: string | null
          drawing_no_match: boolean | null
          flange_a_material_match: boolean | null
          flange_a_material_mill_sheet: string | null
          flange_a_material_record: string | null
          flange_b_material_match: boolean | null
          flange_b_material_mill_sheet: string | null
          flange_b_material_record: string | null
          grade_match: boolean | null
          id: string
          inspected_grade: string | null
          mill_sheet_container_match: boolean | null
          mill_sheet_grade_match: boolean | null
          nondestructive_inspection_ok: boolean | null
          overall_pass_fail: boolean | null
          product_name: string | null
          quantity_inspected: number | null
          receipt_date: string | null
          record_no: string
          shell_material_match: boolean | null
          shell_material_mill_sheet: string | null
          shell_material_record: string | null
          shell_mill_sheet_no: string | null
          standard_grade: string | null
          updated_at: string
          uploaded_inspection_report_id: string | null
          uploaded_material_inspection_report_id: string | null
          uploaded_mill_sheet_list_id: string | null
        }
        Insert: {
          appearance_ok?: boolean | null
          color_tone_ok?: boolean | null
          comments?: string | null
          container_no_end?: string | null
          container_no_start?: string | null
          covering_material_match?: boolean | null
          covering_material_mill_sheet?: string | null
          covering_material_record?: string | null
          created_at?: string
          dimension_frequency_match?: boolean | null
          dimension_method_match?: boolean | null
          dimension_results_pass?: boolean | null
          dimension_spec_match?: boolean | null
          drawing_no_assembly_part?: string | null
          drawing_no_dimension?: string | null
          drawing_no_match?: boolean | null
          flange_a_material_match?: boolean | null
          flange_a_material_mill_sheet?: string | null
          flange_a_material_record?: string | null
          flange_b_material_match?: boolean | null
          flange_b_material_mill_sheet?: string | null
          flange_b_material_record?: string | null
          grade_match?: boolean | null
          id?: string
          inspected_grade?: string | null
          mill_sheet_container_match?: boolean | null
          mill_sheet_grade_match?: boolean | null
          nondestructive_inspection_ok?: boolean | null
          overall_pass_fail?: boolean | null
          product_name?: string | null
          quantity_inspected?: number | null
          receipt_date?: string | null
          record_no: string
          shell_material_match?: boolean | null
          shell_material_mill_sheet?: string | null
          shell_material_record?: string | null
          shell_mill_sheet_no?: string | null
          standard_grade?: string | null
          updated_at?: string
          uploaded_inspection_report_id?: string | null
          uploaded_material_inspection_report_id?: string | null
          uploaded_mill_sheet_list_id?: string | null
        }
        Update: {
          appearance_ok?: boolean | null
          color_tone_ok?: boolean | null
          comments?: string | null
          container_no_end?: string | null
          container_no_start?: string | null
          covering_material_match?: boolean | null
          covering_material_mill_sheet?: string | null
          covering_material_record?: string | null
          created_at?: string
          dimension_frequency_match?: boolean | null
          dimension_method_match?: boolean | null
          dimension_results_pass?: boolean | null
          dimension_spec_match?: boolean | null
          drawing_no_assembly_part?: string | null
          drawing_no_dimension?: string | null
          drawing_no_match?: boolean | null
          flange_a_material_match?: boolean | null
          flange_a_material_mill_sheet?: string | null
          flange_a_material_record?: string | null
          flange_b_material_match?: boolean | null
          flange_b_material_mill_sheet?: string | null
          flange_b_material_record?: string | null
          grade_match?: boolean | null
          id?: string
          inspected_grade?: string | null
          mill_sheet_container_match?: boolean | null
          mill_sheet_grade_match?: boolean | null
          nondestructive_inspection_ok?: boolean | null
          overall_pass_fail?: boolean | null
          product_name?: string | null
          quantity_inspected?: number | null
          receipt_date?: string | null
          record_no?: string
          shell_material_match?: boolean | null
          shell_material_mill_sheet?: string | null
          shell_material_record?: string | null
          shell_mill_sheet_no?: string | null
          standard_grade?: string | null
          updated_at?: string
          uploaded_inspection_report_id?: string | null
          uploaded_material_inspection_report_id?: string | null
          uploaded_mill_sheet_list_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "receipt_inspection_records_uploaded_inspection_report_id_fkey"
            columns: ["uploaded_inspection_report_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipt_inspection_records_uploaded_material_inspection_re_fkey"
            columns: ["uploaded_material_inspection_report_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipt_inspection_records_uploaded_mill_sheet_list_id_fkey"
            columns: ["uploaded_mill_sheet_list_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
        ]
      }
      uploaded_files: {
        Row: {
          created_at: string
          extracted_date: string | null
          file_size: number | null
          file_type: string
          filename: string
          id: string
          llm_validation_details: Json | null
          llm_validation_score: number | null
          llm_validation_status: string | null
          mime_type: string | null
          ocr_confidence_score: number | null
          ocr_extracted_data: Json | null
          ocr_processing_status: string | null
          related_record_id: string | null
          storage_path: string
          updated_at: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          extracted_date?: string | null
          file_size?: number | null
          file_type: string
          filename: string
          id?: string
          llm_validation_details?: Json | null
          llm_validation_score?: number | null
          llm_validation_status?: string | null
          mime_type?: string | null
          ocr_confidence_score?: number | null
          ocr_extracted_data?: Json | null
          ocr_processing_status?: string | null
          related_record_id?: string | null
          storage_path: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          extracted_date?: string | null
          file_size?: number | null
          file_type?: string
          filename?: string
          id?: string
          llm_validation_details?: Json | null
          llm_validation_score?: number | null
          llm_validation_status?: string | null
          mime_type?: string | null
          ocr_confidence_score?: number | null
          ocr_extracted_data?: Json | null
          ocr_processing_status?: string | null
          related_record_id?: string | null
          storage_path?: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
    Enums: {},
  },
} as const