/**
 * 受入検査記録表の項目分類定義
 */

export type FieldClassification = 'comparison' | 'transfer' | 'manual';

export interface FieldClassificationConfig {
  // 基本情報フィールド
  product_grade: FieldClassification;
  container_serial_no: FieldClassification;
  quantity: FieldClassification;
  dimension_drawing_no: FieldClassification;
  assembly_drawing_no: FieldClassification;
  inspection_date: FieldClassification;
  inspector_name: FieldClassification;
  
  // 材質フィールド
  shell_material_spec: FieldClassification;
  shell_flange_a_material_spec: FieldClassification;
  shell_flange_b_material_spec: FieldClassification;
  cover_ring_material_spec: FieldClassification;
  
  // 製造番号フィールド
  shell_manufacturing_no: FieldClassification;
  shell_flange_a_manufacturing_no: FieldClassification;
  shell_flange_b_manufacturing_no: FieldClassification;
  cover_ring_manufacturing_no: FieldClassification;
  
  // 検査結果フィールド
  dimension_result_abnormal: FieldClassification;
  ndt_result_abnormal: FieldClassification;
  appearance_result_abnormal: FieldClassification;
  color_tone_result_abnormal: FieldClassification;
}

// デフォルトの項目分類設定
export const DEFAULT_FIELD_CLASSIFICATION: FieldClassificationConfig = {
  // 照合項目（受入規格標準書と照合）
  product_grade: 'comparison',
  dimension_drawing_no: 'comparison',
  assembly_drawing_no: 'comparison',
  shell_material_spec: 'comparison',
  shell_flange_a_material_spec: 'comparison',
  shell_flange_b_material_spec: 'comparison',
  cover_ring_material_spec: 'comparison',
  
  // 転記項目（OCRから自動転記）
  container_serial_no: 'transfer',
  quantity: 'transfer',
  dimension_result_abnormal: 'transfer',
  ndt_result_abnormal: 'transfer',
  appearance_result_abnormal: 'transfer',
  color_tone_result_abnormal: 'transfer',
  shell_manufacturing_no: 'transfer',
  shell_flange_a_manufacturing_no: 'transfer',
  shell_flange_b_manufacturing_no: 'transfer',
  cover_ring_manufacturing_no: 'transfer',
  
  // 手動項目（手動入力）
  inspection_date: 'manual',
  inspector_name: 'manual',
};

// 項目分類の表示名
export const FIELD_CLASSIFICATION_LABELS = {
  comparison: '照合項目',
  transfer: '転記項目',
  manual: '手動項目'
};

// 項目分類の説明
export const FIELD_CLASSIFICATION_DESCRIPTIONS = {
  comparison: '受入規格標準書と照合される項目（編集制限あり）',
  transfer: 'OCRから自動転記される項目',
  manual: '手動で入力される項目'
};

// 項目分類の色分け
export const FIELD_CLASSIFICATION_COLORS = {
  comparison: 'bg-blue-50 text-blue-700 border-blue-200',
  transfer: 'bg-green-50 text-green-700 border-green-200',
  manual: 'bg-gray-50 text-gray-700 border-gray-200'
};

// フィールド名の日本語表示名
export const FIELD_DISPLAY_NAMES: Record<keyof FieldClassificationConfig, string> = {
  product_grade: 'グレード',
  container_serial_no: '容器番号',
  quantity: '数量',
  dimension_drawing_no: '寸法図面番号',
  assembly_drawing_no: '組立図面番号',
  inspection_date: '検査日',
  inspector_name: '検査員',
  shell_material_spec: 'シェル材質',
  shell_flange_a_material_spec: 'フランジA材質',
  shell_flange_b_material_spec: 'フランジB材質',
  cover_ring_material_spec: 'カバーリング材質',
  shell_manufacturing_no: 'シェル製造番号',
  shell_flange_a_manufacturing_no: 'フランジA製造番号',
  shell_flange_b_manufacturing_no: 'フランジB製造番号',
  cover_ring_manufacturing_no: 'カバーリング製造番号',
  dimension_result_abnormal: '寸法検査結果',
  ndt_result_abnormal: '非破壊検査結果',
  appearance_result_abnormal: '外観検査結果',
  color_tone_result_abnormal: '色調検査結果',
};
