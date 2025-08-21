/**
 * 検査記録の状態管理と照合・転記分類
 */

// 照合・転記項目の分類
export type DataItemType = 'transfer' | 'comparison';

// 照合・転記状態
export type DataItemStatus = 'pending' | 'completed' | 'failed' | 'not_applicable';

// 検査結果の判定状態
export type InspectionStatus = 'uninspected' | 'normal' | 'abnormal';

// データ項目の定義
export interface DataItemDefinition {
  key: string;                    // フィールドキー
  label: string;                  // 表示名
  type: DataItemType;             // 転記 or 照合
  required: boolean;              // 必須項目か
  editable_when_comparison: boolean; // 照合項目として編集可能か
  source: 'ocr' | 'master' | 'manual'; // データソース
}

// 検査記録の状態
export interface InspectionRecordState {
  // 基本状態
  ocr_completed: boolean;         // OCR処理完了
  comparison_completed: boolean;  // 照合処理完了
  transfer_completed: boolean;    // 転記処理完了
  
  // 項目別状態
  data_items: {
    [key: string]: {
      status: DataItemStatus;
      last_updated: string;
      source_confidence?: number;
    };
  };
  
  // 検査結果状態
  inspection_results: {
    dimension: InspectionStatus;
    ndt: InspectionStatus;
    appearance: InspectionStatus;
    color_tone: InspectionStatus;
  };
}

// データ項目の定義
export const DATA_ITEM_DEFINITIONS: DataItemDefinition[] = [
  // 転記項目
  {
    key: 'inspection_date',
    label: '検査日',
    type: 'transfer',
    required: true,
    editable_when_comparison: false,
    source: 'ocr'
  },
  {
    key: 'quantity',
    label: '数量',
    type: 'transfer',
    required: true,
    editable_when_comparison: false,
    source: 'ocr'
  },
  {
    key: 'container_serial_no',
    label: '容器番号',
    type: 'transfer',
    required: true,
    editable_when_comparison: false,
    source: 'ocr'
  },
  
  // 照合項目
  {
    key: 'product_grade',
    label: 'グレード',
    type: 'comparison',
    required: true,
    editable_when_comparison: false,
    source: 'master'
  },
  {
    key: 'dimension_drawing_no',
    label: '寸法図面番号',
    type: 'comparison',
    required: true,
    editable_when_comparison: false,
    source: 'master'
  },
  {
    key: 'assembly_drawing_no',
    label: '組立図面番号',
    type: 'comparison',
    required: true,
    editable_when_comparison: false,
    source: 'master'
  },
  {
    key: 'shell_material_spec',
    label: 'シェル材質',
    type: 'comparison',
    required: true,
    editable_when_comparison: false,
    source: 'master'
  },
  {
    key: 'shell_flange_a_material_spec',
    label: 'フランジA材質',
    type: 'comparison',
    required: true,
    editable_when_comparison: false,
    source: 'master'
  },
  {
    key: 'shell_flange_b_material_spec',
    label: 'フランジB材質',
    type: 'comparison',
    required: true,
    editable_when_comparison: false,
    source: 'master'
  },
  {
    key: 'cover_ring_material_spec',
    label: 'カバーリング材質',
    type: 'comparison',
    required: true,
    editable_when_comparison: false,
    source: 'master'
  }
];

// 検査結果選択肢
export const INSPECTION_STATUS_OPTIONS = [
  { value: 'uninspected', label: '未検査', color: 'bg-gray-100 text-gray-800' },
  { value: 'normal', label: '正常', color: 'bg-green-100 text-green-800' },
  { value: 'abnormal', label: '異常', color: 'bg-red-100 text-red-800' }
];

// データ項目の分類取得
export function getDataItemsByType(type: DataItemType): DataItemDefinition[] {
  return DATA_ITEM_DEFINITIONS.filter(item => item.type === type);
}

// 照合完了チェック
export function isComparisonCompleted(state: InspectionRecordState): boolean {
  const comparisonItems = getDataItemsByType('comparison');
  return comparisonItems.every(item => 
    state.data_items[item.key]?.status === 'completed'
  );
}

// 転記完了チェック
export function isTransferCompleted(state: InspectionRecordState): boolean {
  const transferItems = getDataItemsByType('transfer');
  return transferItems.every(item => 
    state.data_items[item.key]?.status === 'completed'
  );
}
