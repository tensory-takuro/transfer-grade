import { Json } from './supabase';

// 検査記録データの型定義
export interface InspectionRecordData {
  id: string;
  record_title?: string;
  record_description?: string;
  status?: string;
  approval_status?: string;
  inspection_date?: string;
  inspector_name?: string;
  product_grade?: string;
  quantity?: number;
  container_serial_no?: string;
  dimension_drawing_no?: string;
  assembly_drawing_no?: string;
  inspection_report_file_id?: string;
  mill_sheet_file_id?: string;
  material_report_file_id?: string;
  ocr_status?: string;
  ocr_processed_at?: string;
  ocr_summary?: Json;
  created_at: string;
  updated_at: string;
}

// 検査記録作成用の型定義
export interface CreateInspectionRecordRequest {
  inspection_report_file_id?: string;
  mill_sheet_file_id?: string;
  material_report_file_id?: string;
  auto_generate_from_files?: boolean;
}

// 検査記録更新用の型定義
export interface UpdateInspectionRecordData {
  record_title?: string;
  record_description?: string;
  status?: string;
  approval_status?: string;
  inspection_date?: string;
  inspector_name?: string;
  product_grade?: string;
  quantity?: number;
  container_serial_no?: string;
  dimension_drawing_no?: string;
  assembly_drawing_no?: string;
  ocr_status?: string;
  ocr_processed_at?: string;
  ocr_summary?: Json;
  updated_at: string;
}

// AI判定結果の型定義
export interface AIJudgmentResult {
  overall_judgment: 'pass' | 'fail' | 'warning';
  confidence_score: number;
  judgment_details: {
    dimension_check?: {
      status: 'pass' | 'fail' | 'warning';
      details: string;
    };
    material_check?: {
      status: 'pass' | 'fail' | 'warning';
      details: string;
    };
    appearance_check?: {
      status: 'pass' | 'fail' | 'warning';
      details: string;
    };
  };
  recommendations?: string[];
  processed_at: string;
}

// メールドラフト用の型定義
export interface EmailDraftData {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  attachments?: {
    filename: string;
    file_id: string;
  }[];
}

// 承認処理用の型定義
export interface ApprovalRequest {
  action: 'approve' | 'reject';
  comments?: string;
}

// 承認データの型定義
export interface ApprovalData {
  approval_status: 'approved' | 'rejected';
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  updated_at: string;
}
