/**
 * OCR処理関連の統一型定義
 * 
 * 注意: この型定義は以下のテーブルスキーマと完全に整合しています：
 * - inspection_reports
 * - mill_sheet_lists  
 * - material_inspection_reports
 * - acceptance_inspection_records
 */

// ファイルタイプの定義
export type FileType = 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';

// OCR処理結果の基本型
export interface OCRResult {
  extractedText: string;
  confidence: number;
  processing_time: number;
  error?: string;
}

// 寸法測定データの型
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

// 化学成分データの型
export interface ChemicalComposition {
  Si?: number;  // シリコン含有率（%）
  Fe?: number;  // 鉄含有率（%）
  Cu?: number;  // 銅含有率（%）
  Mn?: number;  // マンガン含有率（%）
  Mg?: number;  // マグネシウム含有率（%）
  Cr?: number;  // クロム含有率（%）
  Zn?: number;  // 亜鉛含有率（%）
  Al?: number;  // アルミニウム含有率（%）
}

// 機械的性質データの型
export interface MechanicalProperties {
  tensile_strength?: number;  // 引張強さ（N/mm²）
  yield_strength?: number;    // 耐力（N/mm²）
  elongation?: number;        // 伸び（%）
}

// OCR構造化データの統一型定義
export interface StructuredData {
  // 共通項目
  confidence_score: number;
  extraction_timestamp: string;
  extracted_text?: string;
  
  // 検査成績表項目（データベーステーブル: inspection_reports）
  product_grade?: string;                    // 製品グレード
  file_name?: string;                        // ファイル名
  container_serial_no_text?: string;        // 容器番号テキスト（OCR読み取りそのまま）
  container_numbers?: string[];             // 容器番号配列
  declared_quantity?: number;               // 申告数量
  dimension_drawing_no?: string;            // 寸法図面番号
  assembly_drawing_no?: string;             // 組立図面番号
  measurements?: MeasurementData[];         // 寸法測定データ配列
  ndt_inspection_result?: string;           // 非破壊検査結果
  appearance_inspection_result?: string;    // 外観検査結果
  color_tone_inspection_result?: string;    // 色調検査結果
  
  // ミルシート一覧項目（データベーステーブル: mill_sheet_lists）
  container_no?: string;                    // 容器No.
  shell_no?: string;                        // SHELL No.
  shell_flange_a_no?: string;              // SHELL FRANGE-A No.
  shell_flange_b_no?: string;              // SHELL FRANGE-B No.
  cover_ring_no?: string;                  // COVER RING No.
  mill_sheet_data?: Array<{                // ミルシート配列データ
    container_no: string;
    shell_no?: string;
    shell_flange_a_no?: string;
    shell_flange_b_no?: string;
    cover_ring_no?: string;
  }>;
  
  // 材料検査成績表項目（データベーステーブル: material_inspection_reports）
  work_number?: string;                     // 作業番号（製造番号照合用）
  material_specification?: string;          // 材質規格（材質照合用）
  
  // 照合用の特別フィールド
  manufacturing_no_for_matching?: string;   // 製造番号照合用
  material_spec_for_matching?: string;      // 材質照合用
  
  // ミルシート製造番号情報（転記用）
  shell_manufacturing_no?: string;
  shell_flange_a_manufacturing_no?: string;
  shell_flange_b_manufacturing_no?: string;
  cover_ring_manufacturing_no?: string;
  
  // 材料検査成績表の追加フィールド
  material_spec?: string;
  
  // 後方互換性用フィールド（段階的廃止予定）
  grade?: string;                          // 旧: グレード → product_grade
  quantity?: number;                       // 旧: 数量 → declared_quantity
  assembly_part_drawing_no?: string;      // 旧: 組立図面番号 → assembly_drawing_no
  specifications?: Array<{                 // 旧: 仕様データ（現在は使用していない）
    item: string;
    specification: string;
    method: string;
    frequency: string;
    measured_value: string;
    tolerance: string;
  }>;
  nondestructive_inspection?: string;      // 旧: 非破壊検査 → ndt_inspection_result
  appearance?: string;                     // 旧: 外観検査 → appearance_inspection_result
  color_tone?: string;                     // 旧: 色調検査 → color_tone_inspection_result
  product_name?: string;                   // 旧: 製品名（現在は使用していない）
  material?: string;                       // 旧: 材質（現在は使用していない）
  issue_date?: string;                     // 旧: 発行日（現在は使用していない）
  mill_sheet_grade?: string;              // 旧: ミルシートグレード（現在は使用していない）
  mill_sheet_containers?: Array<{         // 旧: ミルシート容器配列（現在は使用していない）
    certificate_no: string;
    part_type: string;
  }>;
  material_grade?: string;                 // 旧: 材質グレード（現在は使用していない）
  
  // 動的フィールドアクセス用のインデックスシグネチャ
  [key: string]: any;
}

// OCR処理結果の統一型
export interface OCRProcessingResult {
  file_id: string;
  filename: string;
  file_type: FileType;
  ocr_result: OCRResult;
  structured_data: StructuredData;
  processing_status: 'success' | 'partial' | 'failed';
  error_message?: string;
  storage_path?: string;
}

// 転記先フィールドマッピングの型定義
export interface FieldMapping {
  [ocrField: string]: string; // OCRフィールド名 → 受入検査記録表フィールド名
}

// ファイルタイプ別フィールドマッピング
export const FIELD_MAPPINGS: Record<FileType, FieldMapping> = {
  inspection_report: {
    // 照合項目
    'product_grade': 'product_grade',
    'dimension_drawing_no': 'dimension_drawing_no',
    'assembly_drawing_no': 'assembly_drawing_no',
    
    // 転記項目
    'container_serial_no_text': 'container_serial_no',
    'declared_quantity': 'quantity',
    
    // 検査結果項目
    'ndt_inspection_result': 'ndt_result_abnormal',
    'appearance_inspection_result': 'appearance_result_abnormal',
    'color_tone_inspection_result': 'color_tone_result_abnormal',
    
    // 後方互換性
    'grade': 'product_grade',
    'container_numbers': 'container_serial_no', // 配列は特別処理
    'quantity': 'quantity',
    'nondestructive_inspection': 'ndt_result_abnormal',
    'appearance': 'appearance_result_abnormal',
    'color_tone': 'color_tone_result_abnormal',
  },
  
  mill_sheet_list: {
    // 照合項目（受入規格標準書と照合）
    'product_grade': 'product_grade',
    
    // 転記項目（ミルシート一覧から製造番号を転記）
    'container_no': 'container_serial_no',
    'shell_no': 'shell_manufacturing_no',
    'shell_flange_a_no': 'shell_flange_a_manufacturing_no',
    'shell_flange_b_no': 'shell_flange_b_manufacturing_no',
    'cover_ring_no': 'cover_ring_manufacturing_no',
  },
  
  material_inspection_report: {
    // 材料検査成績表から作業番号と規格のみを抽出・照合
    'work_number': 'manufacturing_no_for_matching',     // 作業番号 → 製造番号照合用
    'material_specification': 'material_spec_for_matching', // 規格 → 材質照合用
    
    // 注意: この2項目は直接転記ではなく、照合処理で使用される
    // work_number: 検査記録表の製造番号との照合に使用
    // material_specification: 検査成績表の材質との照合に使用
  }
};

// 検査結果の判定値変換
export const INSPECTION_RESULT_MAPPING = {
  // 正常を示す値 → false (異常なし)
  '合格': false,
  'OK': false,
  '正常': false,
  '良好': false,
  '無': false,
  
  // 異常を示す値 → true (異常あり)
  '不合格': true,
  'NG': true,
  '異常': true,
  '不良': true,
  '有': true,
} as const;

// ファイルタイプラベル
export const FILE_TYPE_LABELS: Record<FileType, string> = {
  inspection_report: '検査成績表',
  mill_sheet_list: 'ミルシート一覧',
  material_inspection_report: '材料検査成績表',
};

// 処理ステータスラベル
export const PROCESSING_STATUS_LABELS = {
  success: '成功',
  partial: '部分的',
  failed: '失敗',
} as const;

export type ProcessingStatus = keyof typeof PROCESSING_STATUS_LABELS;
