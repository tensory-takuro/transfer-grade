// 照合ステータス管理の型定義

export type MatchingStatus = 
  | 'pending'      // 照合待ち
  | 'processing'   // 照合中
  | 'completed'    // 照合完了
  | 'failed'       // 照合失敗
  | 'partial'      // 部分照合
  | 'skipped';     // 照合スキップ

export interface MaterialMatchingResult {
  work_number_match: boolean;
  material_spec_match: boolean;
  overall_match: boolean;
  match_details: string;
  matching_status: MatchingStatus;
  matched_record_id?: string;
  timestamp: string;
}

export interface MatchingProgress {
  total_items: number;
  matched_items: number;
  failed_items: number;
  completion_percentage: number;
  last_updated: string;
}

// 照合項目の定義
export interface MatchingItem {
  key: string;
  label: string;
  ocr_value: string | null;
  master_value: string | null;
  is_match: boolean;
  confidence: number;
  status: MatchingStatus;
}

// 総合照合結果
export interface ComprehensiveMatchingResult {
  material_matching: MaterialMatchingResult;
  master_data_matching: MatchingProgress;
  overall_status: MatchingStatus;
  completion_timestamp?: string;
}
