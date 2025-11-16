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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      acceptance_inspection_records: {
        Row: {
          ai_judgment_result: Json | null
          ai_judgment_timestamp: string | null
          appearance_result_abnormal: boolean | null
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          assembly_drawing_no: string | null
          color_tone_result_abnormal: boolean | null
          container_serial_no: string | null
          cover_ring_manufacturing_no: string | null
          cover_ring_material_consistency: boolean | null
          cover_ring_material_spec: string | null
          created_at: string | null
          dimension_drawing_no: string | null
          dimension_result_abnormal: boolean | null
          id: string
          inspection_date: string | null
          inspection_report_file_id: string | null
          inspector_name: string | null
          material_report_file_id: string | null
          mill_sheet_file_id: string | null
          ndt_result_abnormal: boolean | null
          ocr_processed_at: string | null
          ocr_status: string | null
          ocr_summary: Json | null
          overall_pass_fail: boolean | null
          product_grade: string | null
          quantity: number | null
          record_description: string | null
          record_title: string | null
          rejection_reason: string | null
          shell_flange_a_manufacturing_no: string | null
          shell_flange_a_material_consistency: boolean | null
          shell_flange_a_material_spec: string | null
          shell_flange_b_manufacturing_no: string | null
          shell_flange_b_material_consistency: boolean | null
          shell_flange_b_material_spec: string | null
          shell_manufacturing_no: string | null
          shell_material_consistency: boolean | null
          shell_material_spec: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          ai_judgment_result?: Json | null
          ai_judgment_timestamp?: string | null
          appearance_result_abnormal?: boolean | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assembly_drawing_no?: string | null
          color_tone_result_abnormal?: boolean | null
          container_serial_no?: string | null
          cover_ring_manufacturing_no?: string | null
          cover_ring_material_consistency?: boolean | null
          cover_ring_material_spec?: string | null
          created_at?: string | null
          dimension_drawing_no?: string | null
          dimension_result_abnormal?: boolean | null
          id?: string
          inspection_date?: string | null
          inspection_report_file_id?: string | null
          inspector_name?: string | null
          material_report_file_id?: string | null
          mill_sheet_file_id?: string | null
          ndt_result_abnormal?: boolean | null
          ocr_processed_at?: string | null
          ocr_status?: string | null
          ocr_summary?: Json | null
          overall_pass_fail?: boolean | null
          product_grade?: string | null
          quantity?: number | null
          record_description?: string | null
          record_title?: string | null
          rejection_reason?: string | null
          shell_flange_a_manufacturing_no?: string | null
          shell_flange_a_material_consistency?: boolean | null
          shell_flange_a_material_spec?: string | null
          shell_flange_b_manufacturing_no?: string | null
          shell_flange_b_material_consistency?: boolean | null
          shell_flange_b_material_spec?: string | null
          shell_manufacturing_no?: string | null
          shell_material_consistency?: boolean | null
          shell_material_spec?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          ai_judgment_result?: Json | null
          ai_judgment_timestamp?: string | null
          appearance_result_abnormal?: boolean | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          assembly_drawing_no?: string | null
          color_tone_result_abnormal?: boolean | null
          container_serial_no?: string | null
          cover_ring_manufacturing_no?: string | null
          cover_ring_material_consistency?: boolean | null
          cover_ring_material_spec?: string | null
          created_at?: string | null
          dimension_drawing_no?: string | null
          dimension_result_abnormal?: boolean | null
          id?: string
          inspection_date?: string | null
          inspection_report_file_id?: string | null
          inspector_name?: string | null
          material_report_file_id?: string | null
          mill_sheet_file_id?: string | null
          ndt_result_abnormal?: boolean | null
          ocr_processed_at?: string | null
          ocr_status?: string | null
          ocr_summary?: Json | null
          overall_pass_fail?: boolean | null
          product_grade?: string | null
          quantity?: number | null
          record_description?: string | null
          record_title?: string | null
          rejection_reason?: string | null
          shell_flange_a_manufacturing_no?: string | null
          shell_flange_a_material_consistency?: boolean | null
          shell_flange_a_material_spec?: string | null
          shell_flange_b_manufacturing_no?: string | null
          shell_flange_b_material_consistency?: boolean | null
          shell_flange_b_material_spec?: string | null
          shell_manufacturing_no?: string | null
          shell_material_consistency?: boolean | null
          shell_material_spec?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acceptance_inspection_records_inspection_report_file_id_fkey"
            columns: ["inspection_report_file_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acceptance_inspection_records_material_report_file_id_fkey"
            columns: ["material_report_file_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acceptance_inspection_records_mill_sheet_file_id_fkey"
            columns: ["mill_sheet_file_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
        ]
      }
      acceptance_standards: {
        Row: {
          cover_ring_part_name: string | null
          cover_ring_standard_material: string | null
          created_at: string | null
          created_by: string | null
          dimension_a_frequency: string | null
          dimension_a_method: string | null
          dimension_a_range: Json | null
          dimension_a_tolerance: Json | null
          dimension_b_frequency: string | null
          dimension_b_method: string | null
          dimension_b_range: Json | null
          dimension_b_tolerance: Json | null
          dimension_c_frequency: string | null
          dimension_c_method: string | null
          dimension_c_range: Json | null
          dimension_c_tolerance: Json | null
          dimension_d_frequency: string | null
          dimension_d_method: string | null
          dimension_d_range: Json | null
          dimension_d_tolerance: Json | null
          dimension_e_frequency: string | null
          dimension_e_method: string | null
          dimension_e_range: Json | null
          dimension_e_tolerance: Json | null
          dimension_f_frequency: string | null
          dimension_f_method: string | null
          dimension_f_range: Json | null
          dimension_f_tolerance: Json | null
          dimension_g_frequency: string | null
          dimension_g_method: string | null
          dimension_g_range: Json | null
          dimension_g_tolerance: Json | null
          dimension_h_frequency: string | null
          dimension_h_method: string | null
          dimension_h_range: Json | null
          dimension_h_tolerance: Json | null
          dimension_i_frequency: string | null
          dimension_i_method: string | null
          dimension_i_range: Json | null
          dimension_i_tolerance: Json | null
          dimension_j_frequency: string | null
          dimension_j_method: string | null
          dimension_j_range: Json | null
          dimension_j_tolerance: Json | null
          field_classification: Json | null
          hex_socket_bolt_part_name: string | null
          hex_socket_bolt_standard_material: string | null
          id: string
          is_active: boolean | null
          product_grade: string
          shell_flange_part_name: string | null
          shell_flange_standard_material: string | null
          shell_part_name: string | null
          shell_standard_material: string | null
          standard_assembly_drawing: string | null
          standard_dimension_drawing: string | null
          updated_at: string | null
          updated_by: string | null
          version: number | null
        }
        Insert: {
          cover_ring_part_name?: string | null
          cover_ring_standard_material?: string | null
          created_at?: string | null
          created_by?: string | null
          dimension_a_frequency?: string | null
          dimension_a_method?: string | null
          dimension_a_range?: Json | null
          dimension_a_tolerance?: Json | null
          dimension_b_frequency?: string | null
          dimension_b_method?: string | null
          dimension_b_range?: Json | null
          dimension_b_tolerance?: Json | null
          dimension_c_frequency?: string | null
          dimension_c_method?: string | null
          dimension_c_range?: Json | null
          dimension_c_tolerance?: Json | null
          dimension_d_frequency?: string | null
          dimension_d_method?: string | null
          dimension_d_range?: Json | null
          dimension_d_tolerance?: Json | null
          dimension_e_frequency?: string | null
          dimension_e_method?: string | null
          dimension_e_range?: Json | null
          dimension_e_tolerance?: Json | null
          dimension_f_frequency?: string | null
          dimension_f_method?: string | null
          dimension_f_range?: Json | null
          dimension_f_tolerance?: Json | null
          dimension_g_frequency?: string | null
          dimension_g_method?: string | null
          dimension_g_range?: Json | null
          dimension_g_tolerance?: Json | null
          dimension_h_frequency?: string | null
          dimension_h_method?: string | null
          dimension_h_range?: Json | null
          dimension_h_tolerance?: Json | null
          dimension_i_frequency?: string | null
          dimension_i_method?: string | null
          dimension_i_range?: Json | null
          dimension_i_tolerance?: Json | null
          dimension_j_frequency?: string | null
          dimension_j_method?: string | null
          dimension_j_range?: Json | null
          dimension_j_tolerance?: Json | null
          field_classification?: Json | null
          hex_socket_bolt_part_name?: string | null
          hex_socket_bolt_standard_material?: string | null
          id?: string
          is_active?: boolean | null
          product_grade: string
          shell_flange_part_name?: string | null
          shell_flange_standard_material?: string | null
          shell_part_name?: string | null
          shell_standard_material?: string | null
          standard_assembly_drawing?: string | null
          standard_dimension_drawing?: string | null
          updated_at?: string | null
          updated_by?: string | null
          version?: number | null
        }
        Update: {
          cover_ring_part_name?: string | null
          cover_ring_standard_material?: string | null
          created_at?: string | null
          created_by?: string | null
          dimension_a_frequency?: string | null
          dimension_a_method?: string | null
          dimension_a_range?: Json | null
          dimension_a_tolerance?: Json | null
          dimension_b_frequency?: string | null
          dimension_b_method?: string | null
          dimension_b_range?: Json | null
          dimension_b_tolerance?: Json | null
          dimension_c_frequency?: string | null
          dimension_c_method?: string | null
          dimension_c_range?: Json | null
          dimension_c_tolerance?: Json | null
          dimension_d_frequency?: string | null
          dimension_d_method?: string | null
          dimension_d_range?: Json | null
          dimension_d_tolerance?: Json | null
          dimension_e_frequency?: string | null
          dimension_e_method?: string | null
          dimension_e_range?: Json | null
          dimension_e_tolerance?: Json | null
          dimension_f_frequency?: string | null
          dimension_f_method?: string | null
          dimension_f_range?: Json | null
          dimension_f_tolerance?: Json | null
          dimension_g_frequency?: string | null
          dimension_g_method?: string | null
          dimension_g_range?: Json | null
          dimension_g_tolerance?: Json | null
          dimension_h_frequency?: string | null
          dimension_h_method?: string | null
          dimension_h_range?: Json | null
          dimension_h_tolerance?: Json | null
          dimension_i_frequency?: string | null
          dimension_i_method?: string | null
          dimension_i_range?: Json | null
          dimension_i_tolerance?: Json | null
          dimension_j_frequency?: string | null
          dimension_j_method?: string | null
          dimension_j_range?: Json | null
          dimension_j_tolerance?: Json | null
          field_classification?: Json | null
          hex_socket_bolt_part_name?: string | null
          hex_socket_bolt_standard_material?: string | null
          id?: string
          is_active?: boolean | null
          product_grade?: string
          shell_flange_part_name?: string | null
          shell_flange_standard_material?: string | null
          shell_part_name?: string | null
          shell_standard_material?: string | null
          standard_assembly_drawing?: string | null
          standard_dimension_drawing?: string | null
          updated_at?: string | null
          updated_by?: string | null
          version?: number | null
        }
        Relationships: []
      }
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
      companies: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
          slug: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      inspection_reports: {
        Row: {
          appearance_inspection_result: string | null
          assembly_drawing_no: string | null
          color_tone_inspection_result: string | null
          container_serial_no_text: string | null
          created_at: string | null
          declared_quantity: number | null
          dimension_drawing_no: string | null
          file_name: string | null
          id: string
          measurements: Json | null
          ndt_inspection_result: string | null
          ocr_confidence_score: number | null
          ocr_processing_status: string | null
          product_grade: string | null
          raw_ocr_text: string | null
          source_file_id: string | null
          updated_at: string | null
        }
        Insert: {
          appearance_inspection_result?: string | null
          assembly_drawing_no?: string | null
          color_tone_inspection_result?: string | null
          container_serial_no_text?: string | null
          created_at?: string | null
          declared_quantity?: number | null
          dimension_drawing_no?: string | null
          file_name?: string | null
          id?: string
          measurements?: Json | null
          ndt_inspection_result?: string | null
          ocr_confidence_score?: number | null
          ocr_processing_status?: string | null
          product_grade?: string | null
          raw_ocr_text?: string | null
          source_file_id?: string | null
          updated_at?: string | null
        }
        Update: {
          appearance_inspection_result?: string | null
          assembly_drawing_no?: string | null
          color_tone_inspection_result?: string | null
          container_serial_no_text?: string | null
          created_at?: string | null
          declared_quantity?: number | null
          dimension_drawing_no?: string | null
          file_name?: string | null
          id?: string
          measurements?: Json | null
          ndt_inspection_result?: string | null
          ocr_confidence_score?: number | null
          ocr_processing_status?: string | null
          product_grade?: string | null
          raw_ocr_text?: string | null
          source_file_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inspection_reports_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
        ]
      }
      issue_attachments: {
        Row: {
          created_at: string | null
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          issue_id: string
          mime_type: string | null
          uploaded_by: string
        }
        Insert: {
          created_at?: string | null
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          issue_id: string
          mime_type?: string | null
          uploaded_by: string
        }
        Update: {
          created_at?: string | null
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          issue_id?: string
          mime_type?: string | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "issue_attachments_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "issues"
            referencedColumns: ["id"]
          },
        ]
      }
      issue_comments: {
        Row: {
          content: string
          created_at: string | null
          id: string
          issue_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          issue_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          issue_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "issue_comments_issue_id_fkey"
            columns: ["issue_id"]
            isOneToOne: false
            referencedRelation: "issues"
            referencedColumns: ["id"]
          },
        ]
      }
      issues: {
        Row: {
          assigned_to: string | null
          category: Database["public"]["Enums"]["issue_category_enum"]
          created_at: string | null
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          inspection_record_id: string | null
          priority: Database["public"]["Enums"]["issue_priority_enum"]
          resolved_at: string | null
          status: Database["public"]["Enums"]["issue_status_enum"]
          title: string
          updated_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["issue_category_enum"]
          created_at?: string | null
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          inspection_record_id?: string | null
          priority?: Database["public"]["Enums"]["issue_priority_enum"]
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["issue_status_enum"]
          title: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          category?: Database["public"]["Enums"]["issue_category_enum"]
          created_at?: string | null
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          inspection_record_id?: string | null
          priority?: Database["public"]["Enums"]["issue_priority_enum"]
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["issue_status_enum"]
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "issues_inspection_record_id_fkey"
            columns: ["inspection_record_id"]
            isOneToOne: false
            referencedRelation: "acceptance_inspection_records"
            referencedColumns: ["id"]
          },
        ]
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
      material_inspection_reports: {
        Row: {
          chemical_composition: Json | null
          created_at: string | null
          id: string
          manufacturing_no: string | null
          mechanical_properties: Json | null
          ocr_confidence_score: number | null
          ocr_processing_status: string | null
          part_name: string | null
          product_spec: string | null
          raw_ocr_text: string | null
          source_file_id: string | null
          updated_at: string | null
        }
        Insert: {
          chemical_composition?: Json | null
          created_at?: string | null
          id?: string
          manufacturing_no?: string | null
          mechanical_properties?: Json | null
          ocr_confidence_score?: number | null
          ocr_processing_status?: string | null
          part_name?: string | null
          product_spec?: string | null
          raw_ocr_text?: string | null
          source_file_id?: string | null
          updated_at?: string | null
        }
        Update: {
          chemical_composition?: Json | null
          created_at?: string | null
          id?: string
          manufacturing_no?: string | null
          mechanical_properties?: Json | null
          ocr_confidence_score?: number | null
          ocr_processing_status?: string | null
          part_name?: string | null
          product_spec?: string | null
          raw_ocr_text?: string | null
          source_file_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_inspection_reports_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
        ]
      }
      mill_sheet_lists: {
        Row: {
          container_no: string | null
          cover_ring_no: string | null
          created_at: string | null
          id: string
          ocr_confidence_score: number | null
          ocr_processing_status: string | null
          raw_ocr_text: string | null
          shell_flange_a_no: string | null
          shell_flange_b_no: string | null
          shell_no: string | null
          source_file_id: string | null
          updated_at: string | null
        }
        Insert: {
          container_no?: string | null
          cover_ring_no?: string | null
          created_at?: string | null
          id?: string
          ocr_confidence_score?: number | null
          ocr_processing_status?: string | null
          raw_ocr_text?: string | null
          shell_flange_a_no?: string | null
          shell_flange_b_no?: string | null
          shell_no?: string | null
          source_file_id?: string | null
          updated_at?: string | null
        }
        Update: {
          container_no?: string | null
          cover_ring_no?: string | null
          created_at?: string | null
          id?: string
          ocr_confidence_score?: number | null
          ocr_processing_status?: string | null
          raw_ocr_text?: string | null
          shell_flange_a_no?: string | null
          shell_flange_b_no?: string | null
          shell_no?: string | null
          source_file_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mill_sheet_lists_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "uploaded_files"
            referencedColumns: ["id"]
          },
        ]
      }
      participants: {
        Row: {
          company_id: string | null
          created_at: string | null
          department: string | null
          id: string
          name: string
          position: string | null
          role: string | null
          updated_at: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          department?: string | null
          id?: string
          name: string
          position?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          department?: string | null
          id?: string
          name?: string
          position?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "participants_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      system_config: {
        Row: {
          category: string
          created_at: string | null
          data_type: string
          description: string | null
          id: string
          is_sensitive: boolean | null
          key: string
          updated_at: string | null
          value: string
        }
        Insert: {
          category: string
          created_at?: string | null
          data_type?: string
          description?: string | null
          id?: string
          is_sensitive?: boolean | null
          key: string
          updated_at?: string | null
          value: string
        }
        Update: {
          category?: string
          created_at?: string | null
          data_type?: string
          description?: string | null
          id?: string
          is_sensitive?: boolean | null
          key?: string
          updated_at?: string | null
          value?: string
        }
        Relationships: []
      }
      themes: {
        Row: {
          background: string | null
          category: string | null
          company_id: string | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          purpose: string | null
          refs: string | null
          updated_at: string | null
        }
        Insert: {
          background?: string | null
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          purpose?: string | null
          refs?: string | null
          updated_at?: string | null
        }
        Update: {
          background?: string | null
          category?: string | null
          company_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          purpose?: string | null
          refs?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "themes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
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
      user_profiles: {
        Row: {
          company_id: string | null
          created_at: string | null
          department: string | null
          display_name: string | null
          email: string
          id: string
          is_active: boolean | null
          last_login_at: string | null
          role: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string | null
          department?: string | null
          display_name?: string | null
          email: string
          id?: string
          is_active?: boolean | null
          last_login_at?: string | null
          role?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string | null
          department?: string | null
          display_name?: string | null
          email?: string
          id?: string
          is_active?: boolean | null
          last_login_at?: string | null
          role?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_user_profiles_company"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      validation_rules: {
        Row: {
          actions: Json
          conditions: Json
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          priority: number | null
          rule_name: string
          rule_type: string
          updated_at: string | null
        }
        Insert: {
          actions: Json
          conditions: Json
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number | null
          rule_name: string
          rule_type: string
          updated_at?: string | null
        }
        Update: {
          actions?: Json
          conditions?: Json
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number | null
          rule_name?: string
          rule_type?: string
          updated_at?: string | null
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
      issue_category_enum:
        | "quality"
        | "process"
        | "equipment"
        | "documentation"
        | "safety"
        | "other"
      issue_priority_enum: "low" | "medium" | "high" | "critical"
      issue_status_enum: "open" | "in_progress" | "resolved" | "closed"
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
      issue_category_enum: [
        "quality",
        "process",
        "equipment",
        "documentation",
        "safety",
        "other",
      ],
      issue_priority_enum: ["low", "medium", "high", "critical"],
      issue_status_enum: ["open", "in_progress", "resolved", "closed"],
    },
  },
} as const