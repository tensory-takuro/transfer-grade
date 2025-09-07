// 実際のSupabaseデータベース構造に基づく型定義

// acceptance_standards テーブルの型定義
export interface AcceptanceStandard {
  id: string;
  created_at: string | null;
  updated_at: string | null;
  product_grade: string; // 例: NM-810FC
  dimension_a_method: string | null;
  dimension_b_method: string | null;
  dimension_c_method: string | null;
  dimension_d_method: string | null;
  dimension_e_method: string | null;
  dimension_f_method: string | null;
  dimension_g_method: string | null;
  dimension_h_method: string | null;
  dimension_i_method: string | null;
  dimension_j_method: string | null;
  dimension_a_tolerance: any | null; // JSON形式: {"plus": 0.0, "minus": -0.25}
  dimension_b_tolerance: any | null;
  dimension_c_tolerance: any | null;
  dimension_d_tolerance: any | null;
  dimension_e_tolerance: any | null;
  dimension_f_tolerance: any | null;
  dimension_g_tolerance: any | null;
  dimension_h_tolerance: any | null;
  dimension_i_tolerance: any | null;
  dimension_j_tolerance: any | null;
  dimension_a_frequency: string | null;
  dimension_b_frequency: string | null;
  dimension_c_frequency: string | null;
  dimension_d_frequency: string | null;
  dimension_e_frequency: string | null;
  dimension_f_frequency: string | null;
  dimension_g_frequency: string | null;
  dimension_h_frequency: string | null;
  dimension_i_frequency: string | null;
  dimension_j_frequency: string | null;
  dimension_a_range: any | null; // JSON形式: {"min": 12.75, "max": 13.00}
  dimension_b_range: any | null;
  dimension_c_range: any | null;
  dimension_d_range: any | null;
  dimension_e_range: any | null;
  dimension_f_range: any | null;
  dimension_g_range: any | null;
  dimension_h_range: any | null;
  dimension_i_range: any | null;
  dimension_j_range: any | null;
  shell_part_name: string | null;
  shell_standard_material: string | null; // 例: A5052TD-H32
  shell_flange_part_name: string | null;
  shell_flange_standard_material: string | null;
  cover_ring_part_name: string | null;
  cover_ring_standard_material: string | null;
  hex_socket_bolt_part_name: string | null;
  hex_socket_bolt_standard_material: string | null;
  standard_dimension_drawing: string | null;
  standard_assembly_drawing: string | null;
  is_active: boolean | null;
  version: number | null;
  created_by: string | null;
  updated_by: string | null;
  field_classification: any | null;
}

// acceptance_inspection_records テーブルの型定義
export interface AcceptanceInspectionRecord {
  id: string;
  created_at: string | null;
  updated_at: string | null;
  product_grade: string | null;
  container_serial_no: string | null;
  quantity: number | null;
  dimension_drawing_no: string | null;
  assembly_drawing_no: string | null;
  dimension_result_abnormal: boolean | null;
  ndt_result_abnormal: boolean | null;
  appearance_result_abnormal: boolean | null;
  color_tone_result_abnormal: boolean | null;
  shell_manufacturing_no: string | null;
  shell_material_spec: string | null;
  shell_material_consistency: boolean | null;
  shell_flange_a_manufacturing_no: string | null;
  shell_flange_a_material_spec: string | null;
  shell_flange_a_material_consistency: boolean | null;
  shell_flange_b_manufacturing_no: string | null;
  shell_flange_b_material_spec: string | null;
  shell_flange_b_material_consistency: boolean | null;
  cover_ring_manufacturing_no: string | null;
  cover_ring_material_spec: string | null;
  cover_ring_material_consistency: boolean | null;
  inspection_report_file_id: string | null;
  mill_sheet_file_id: string | null;
  material_report_file_id: string | null;
  approval_status: string | null; // 'pending', 'approved', 'rejected'
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  record_title: string | null;
  record_description: string | null;
  inspection_date: string | null;
  inspector_name: string | null;
  status: string | null; // 'draft', 'in_progress', 'completed', 'archived'
  ocr_status: string | null; // 'pending', 'processing', 'completed', 'failed'
  ocr_processed_at: string | null;
  ocr_summary: any | null;
  ai_judgment_result: any | null;
  ai_judgment_timestamp: string | null;
  overall_pass_fail: boolean | null;
}

// master_data テーブルの型定義
export interface MasterData {
  id: string;
  category: string;
  key: string;
  value: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}
