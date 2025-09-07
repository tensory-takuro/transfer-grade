import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from './supabase';

// Supabaseクライアントの型定義
export type TypedSupabaseClient = SupabaseClient<Database>;

// データベース操作の共通レスポンス型
export interface DatabaseResponse<T> {
  data: T | null;
  error: {
    message: string;
    details?: string;
    hint?: string;
    code?: string;
  } | null;
}

// ファイルデータ抽出用の型定義
export interface FileExtractionData {
  inspection_report_id?: string;
  mill_sheet_id?: string;
  material_report_id?: string;
}

export interface ExtractedFileData {
  [key: string]: string | number | boolean | null | undefined;
}
