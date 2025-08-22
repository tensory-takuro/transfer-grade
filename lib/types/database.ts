/**
 * Feature 1.1 対応: 新しいデータベース型定義
 */

// 1. 受入検査記録表
export interface AcceptanceInspectionRecord {
  // システム管理
  id: string;
  created_at: string;
  updated_at: string;
  
  // 基本情報
  product_grade?: string;           // グレード(製品名)
  container_serial_no?: string;     // シリアルNo. (検査成績表の容器番号)
  quantity?: number;                // 本数
  dimension_drawing_no?: string;    // 寸法測定箇所指定図
  assembly_drawing_no?: string;     // 組立・部品図番号
  
  // 各種検査結果
  dimension_result_abnormal: boolean;    // 容器寸法測定結果異常(無/有)
  ndt_result_abnormal: boolean;          // 非破壊検査結果異常(無/有)
  appearance_result_abnormal: boolean;   // 外観検査結果異常(無/有)
  color_tone_result_abnormal: boolean;   // 色調検査結果異常(無/有)
  
  // ミルシート・材質情報
  shell_manufacturing_no?: string;                    // シェル: 製造番号 or 作業番号
  shell_material_spec?: string;                       // シェル: 材質 (規格、種類・質別)
  shell_material_consistency: boolean;                // シェル: 整合確認 (有・無)
  
  shell_flange_a_manufacturing_no?: string;           // シェルフランジA: 製造番号 or 作業番号
  shell_flange_a_material_spec?: string;              // シェルフランジA: 材質 (規格、種類・質別)
  shell_flange_a_material_consistency: boolean;       // シェルフランジA: 整合確認 (有・無)
  
  shell_flange_b_manufacturing_no?: string;           // シェルフランジB: 製造番号 or 作業番号
  shell_flange_b_material_spec?: string;              // シェルフランジB: 材質 (規格、種類・質別)
  shell_flange_b_material_consistency: boolean;       // シェルフランジB: 整合確認 (有・無)
  
  cover_ring_manufacturing_no?: string;               // カバーリング: 製造番号 or 作業番号
  cover_ring_material_spec?: string;                  // カバーリング: 材質 (規格、種類・質別)
  cover_ring_material_consistency: boolean;           // カバーリング: 整合確認 (有・無)
  
  // 関連ファイル
  inspection_report_file_id?: string;
  mill_sheet_file_id?: string;
  material_report_file_id?: string;
  
  // 承認ワークフロー
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
}

// 2. 検査成績表
export interface InspectionReport {
  // システム管理
  id: string;
  created_at: string;
  updated_at: string;
  
  // 基本情報
  product_grade?: string;              // グレード(製品名)
  file_name?: string;                  // ファイル名
  container_serial_no_text?: string;   // 容器番号 (OCR読み取りそのまま)
  declared_quantity?: number;          // 本数 (申告値)
  
  // 図面情報
  dimension_drawing_no?: string;       // 寸法測定箇所指定図番号
  assembly_drawing_no?: string;        // 組立・部品図番号
  
  // 寸法測定結果
  measurements?: MeasurementData[];    // 測定データ配列
  
  // 非破壊・外観・色調検査結果
  ndt_inspection_result?: string;      // 非破壊検査結果 (テキスト)
  appearance_inspection_result?: string; // 外観検査結果 (テキスト)
  color_tone_inspection_result?: string; // 色調検査結果 (テキスト)
  
  // OCRメタデータ
  ocr_confidence_score?: number;
  ocr_processing_status?: 'pending' | 'processing' | 'completed' | 'failed';
  raw_ocr_text?: string;               // OCR抽出生テキスト
  
  // 関連ファイル
  source_file_id?: string;
}

// 測定データの型定義
export interface MeasurementData {
  container_no: string;
  A?: number;
  B?: number;
  C?: number;
  D?: number;
  E?: number;
  F?: number;
  G?: number;
  H?: number;
  I?: number;
  J?: number;
}

// 3. ミルシート一覧表
export interface MillSheetList {
  // システム管理
  id: string;
  created_at: string;
  updated_at: string;
  
  // 各部材のシリアル情報
  container_no?: string;               // 容器 No.
  shell_no?: string;                   // SHELL の No.
  shell_flange_a_no?: string;          // SHELL FRANGE-A の No.
  shell_flange_b_no?: string;          // SHELL FRANGE-B の No.
  cover_ring_no?: string;              // COVER RING の No.
  
  // OCRメタデータ
  ocr_confidence_score?: number;
  ocr_processing_status?: 'pending' | 'processing' | 'completed' | 'failed';
  raw_ocr_text?: string;               // OCR抽出生テキスト
  
  // 関連ファイル
  source_file_id?: string;
}

// 4. 材料検査成績表
export interface MaterialInspectionReport {
  // システム管理
  id: string;
  created_at: string;
  updated_at: string;
  
  // 材質情報
  product_spec?: string;               // Product の規格
  part_name?: string;                  // 部品名
  manufacturing_no?: string;           // 製造番号
  
  // 化学成分情報
  chemical_composition?: ChemicalComposition;
  
  // 機械的性質
  mechanical_properties?: MechanicalProperties;
  
  // OCRメタデータ
  ocr_confidence_score?: number;
  ocr_processing_status?: 'pending' | 'processing' | 'completed' | 'failed';
  raw_ocr_text?: string;               // OCR抽出生テキスト
  
  // 関連ファイル
  source_file_id?: string;
}

// 化学成分の型定義
export interface ChemicalComposition {
  Si?: number;    // シリコン
  Fe?: number;    // 鉄
  Cu?: number;    // 銅
  Mn?: number;    // マンガン
  Mg?: number;    // マグネシウム
  Cr?: number;    // クロム
  Zn?: number;    // 亜鉛
  Al?: number;    // アルミニウム
  [key: string]: number | undefined; // その他の成分
}

// 機械的性質の型定義
export interface MechanicalProperties {
  tensile_strength?: number;    // 引張強さ (N/mm²)
  yield_strength?: number;      // 耐力 (N/mm²)
  elongation?: number;          // 伸び (%)
  [key: string]: number | undefined; // その他の性質
}

// 5. 受入規格標準書
export interface AcceptanceStandard {
  // システム管理
  id: string;
  created_at: string;
  updated_at: string;
  
  // 基本情報
  product_grade: string;               // グレード名 (製品名)
  
  // 寸法測定の共通情報 (測定法)
  dimension_a_method?: string;
  dimension_b_method?: string;
  dimension_c_method?: string;
  dimension_d_method?: string;
  dimension_e_method?: string;
  dimension_f_method?: string;
  dimension_g_method?: string;
  dimension_h_method?: string;
  dimension_i_method?: string;
  dimension_j_method?: string;
  
  // 公差情報
  dimension_a_tolerance?: ToleranceInfo;
  dimension_b_tolerance?: ToleranceInfo;
  dimension_c_tolerance?: ToleranceInfo;
  dimension_d_tolerance?: ToleranceInfo;
  dimension_e_tolerance?: ToleranceInfo;
  dimension_f_tolerance?: ToleranceInfo;
  dimension_g_tolerance?: ToleranceInfo;
  dimension_h_tolerance?: ToleranceInfo;
  dimension_i_tolerance?: ToleranceInfo;
  dimension_j_tolerance?: ToleranceInfo;
  
  // 頻度情報
  dimension_a_frequency?: string;
  dimension_b_frequency?: string;
  dimension_c_frequency?: string;
  dimension_d_frequency?: string;
  dimension_e_frequency?: string;
  dimension_f_frequency?: string;
  dimension_g_frequency?: string;
  dimension_h_frequency?: string;
  dimension_i_frequency?: string;
  dimension_j_frequency?: string;
  
  // 寸法範囲情報
  dimension_a_range?: DimensionRange;
  dimension_b_range?: DimensionRange;
  dimension_c_range?: DimensionRange;
  dimension_d_range?: DimensionRange;
  dimension_e_range?: DimensionRange;
  dimension_f_range?: DimensionRange;
  dimension_g_range?: DimensionRange;
  dimension_h_range?: DimensionRange;
  dimension_i_range?: DimensionRange;
  dimension_j_range?: DimensionRange;
  
  // 部品ごとの材質情報
  shell_part_name?: string;
  shell_standard_material?: string;
  shell_flange_part_name?: string;
  shell_flange_standard_material?: string;
  cover_ring_part_name?: string;
  cover_ring_standard_material?: string;
  hex_socket_bolt_part_name?: string;
  hex_socket_bolt_standard_material?: string;
  
  // 図面番号情報
  standard_dimension_drawing?: string;  // 寸法測定箇所指定図 (標準)
  standard_assembly_drawing?: string;   // 組立・部品図番号 (標準)
  
  // 項目分類設定（新規追加）
  field_classification?: {
    [key: string]: 'comparison' | 'transfer' | 'manual';
  };
  
  // 管理情報
  is_active: boolean;
  version: number;
  created_by?: string;
  updated_by?: string;
}

// 公差情報の型定義
export interface ToleranceInfo {
  plus: number;    // プラス公差
  minus: number;   // マイナス公差
}

// 寸法範囲の型定義
export interface DimensionRange {
  min: number;     // 最小値
  max: number;     // 最大値
}

// OCR抽出結果の統合型
export interface OCRExtractionResult {
  inspection_report?: InspectionReport;
  mill_sheet_data?: MillSheetList[];
  material_reports?: MaterialInspectionReport[];
  confidence_scores: {
    overall: number;
    inspection_report: number;
    mill_sheet: number;
    material_report: number;
  };
  processing_status: 'success' | 'partial' | 'failed';
  extraction_timestamp: string;
}
