import { Json } from './supabase';

// OCR処理結果の基本型定義
export interface OCRExtractedData {
  extracted_text: string;
  edited_at?: string;
  edited_by?: string;
  confidence_score: number;
  extraction_timestamp: string;
  
  // 検査成績表用のフィールド
  product_grade?: string;
  file_name?: string;
  container_serial_no_text?: string;
  declared_quantity?: number;
  dimension_drawing_no?: string;
  assembly_drawing_no?: string;
  ndt_inspection_result?: string;
  appearance_inspection_result?: string;
  color_tone_inspection_result?: string;
  container_numbers?: string[];
  
  // ミルシート一覧用のフィールド
  container_no?: string;
  shell_no?: string;
  shell_flange_a_no?: string;
  shell_flange_b_no?: string;
  cover_ring_no?: string;
  
  // 材料検査成績表用のフィールド
  product_spec?: string;
  part_name?: string;
  manufacturing_no?: string;
  
  // フォールバック用フィールド
  grade?: string;
  product_name?: string;
  material?: string;
  issue_date?: string;
  material_grade?: string;
}

// ファイルアップロード用の型定義
export interface UploadedFileData {
  id: string;
  filename: string;
  storage_path: string;
  file_type: string;
  file_size: number;
  uploaded_by?: string;
  created_at: string;
  updated_at: string;
  ocr_extracted_data?: Json;
  ocr_processing_status?: string;
  ocr_confidence_score?: number;
  extracted_date?: string;
}

// データベース挿入用の型定義
export interface UploadedFileInsert {
  filename: string;
  storage_path: string;
  file_type: string;
  file_size: number;
  uploaded_by?: string;
  mime_type?: string;
  ocr_extracted_data?: Json;
  ocr_processing_status?: string;
  ocr_confidence_score?: number;
  extracted_date?: string;
}

// Supabaseクライアント用の型定義
export interface SupabaseResponse<T> {
  data: T | null;
  error: {
    message: string;
    details?: string;
    hint?: string;
    code?: string;
  } | null;
}

// ファイルアップロード処理用の型定義
export interface FileUploadResult {
  id: string;
  filename: string;
  storage_path: string;
  file_type: string;
  file_size: number;
  success: boolean;
  extracted_date?: string;
}

// エラーハンドリング用の型定義
export interface FileUploadError {
  error: string;
  details?: string;
}

// Supabaseクライアント型定義の簡略版
export interface SimpleSupabaseClient {
  from: (table: string) => {
    insert: (data: UploadedFileInsert) => {
      select: () => {
        single: () => Promise<SupabaseResponse<UploadedFileData>>;
      };
    };
  };
  storage: {
    from: (bucket: string) => {
      upload: (path: string, file: File, options: Record<string, unknown>) => Promise<{
        error: {
          message?: string;
        } | null;
      }>;
    };
  };
}

// ファイル処理関数用の型定義
export interface ProcessSingleFileParams {
  file: File;
  fileType: string;
  originalFilename: string;
  user: {
    id: string;
  };
  supabase: SimpleSupabaseClient;
}
