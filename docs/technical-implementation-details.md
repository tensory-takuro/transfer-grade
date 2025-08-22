# OCRシステム技術実装詳細

## ファイル構成

### コアコンポーネント

```
components/
├── inspection/
│   ├── acceptance-record-detail.tsx     # メイン記録表画面
│   ├── ocr-transfer-panel-fixed.tsx     # OCR転記パネル
│   └── master-data-editor.tsx           # マスタデータ編集
├── ocr/
│   ├── ocr-result-modal.tsx             # OCR結果確認・編集
│   ├── dimension-detail-modal.tsx       # 寸法データ詳細表示
│   └── ocr-preview-editor.tsx           # OCRプレビュー編集
├── ui/
│   ├── data-field-with-status.tsx       # 状態付きデータフィールド
│   └── inspection-status-select.tsx     # 検査結果選択
└── management/
    ├── management-dashboard.tsx         # 管理ダッシュボード
    ├── staff-management.tsx             # 職員管理
    └── user-auth-management.tsx         # ユーザー認証管理
```

### APIエンドポイント

```
app/api/
├── ocr/
│   └── extract/route.ts                 # OCR処理API
├── inspection-records/
│   └── route.ts                         # 検査記録CRUD
└── master-data/
    └── route.ts                         # マスタデータCRUD
```

### ライブラリ・ユーティリティ

```
lib/
├── ai/
│   ├── gemini-client.ts                 # Gemini AI OCR処理
│   └── inspection-report-ocr.ts         # 検査成績表専用OCR
├── types/
│   ├── field-classification.ts          # 項目分類型定義
│   ├── staff-management.ts              # 職員管理型定義
│   └── database.ts                      # データベース型定義
└── validation/
    └── dimension-tolerance-validator.ts  # 寸法公差検証
```

## データフローの詳細実装

### 1. OCR処理パイプライン

#### Step 1: ファイルアップロード
```typescript
// OCRTransferPanel.tsx
const handleFileUpload = async (files: FileList) => {
  // Supabase Storageにアップロード
  // uploaded_filesテーブルに記録
}
```

#### Step 2: OCR実行
```typescript
// /api/ocr/extract
export async function POST(request: NextRequest) {
  // 高速処理: extractStructuredDataDirectly()
  // フォールバック: extractTextFromFile() + generateStructuredData()
}
```

#### Step 3: 構造化データ生成
```typescript
// lib/ai/gemini-client.ts
const fastPrompt = `
この検査成績表から以下のJSONデータを抽出してください：
{
  "grade": "製品グレード",
  "measurements": [{"container_no": "容器番号", "A": 測定値A, ...}],
  "nondestructive_inspection": "非破壊検査結果",
  // ...
}
`;
```

### 2. 転記・照合処理

#### データマッピング実装
```typescript
// acceptance-record-detail.tsx
const fieldMappings = {
  // 照合対象項目
  'product_grade': 'product_grade',
  'dimension_drawing_no': 'dimension_drawing_no', 
  'assembly_drawing_no': 'assembly_drawing_no',
  
  // 転記対象項目
  'container_serial_no_text': 'container_serial_no',
  'declared_quantity': 'quantity',
  
  // 検査結果
  'ndt_inspection_result': 'ndt_result_abnormal',
  'appearance_inspection_result': 'appearance_result_abnormal',
  'color_tone_inspection_result': 'color_tone_result_abnormal',
  
  // 材質情報
  'shell_material_spec': 'shell_material_spec',
  'shell_flange_a_material_spec': 'shell_flange_a_material_spec',
  'shell_flange_b_material_spec': 'shell_flange_b_material_spec',
  'cover_ring_material_spec': 'cover_ring_material_spec'
};
```

#### 照合処理実装
```typescript
const performComparison = async (extractedData: any) => {
  // 受入規格標準書データを取得
  const { data: standardData } = await supabase
    .from('acceptance_standards')
    .select('*')
    .eq('product_grade', record.product_grade)
    .single();

  // 照合対象項目の比較
  const comparisonFields = {
    'product_grade': { 
      ocr: extractedData.product_grade, 
      standard: standardData.product_grade 
    },
    // ...
  };

  // 一致・不一致判定
  Object.entries(comparisonFields).forEach(([fieldName, { ocr, standard }]) => {
    newComparisonResults[fieldName] = ocr === standard ? 'match' : 'mismatch';
  });
};
```

### 3. 検査結果自動判定

#### 寸法検査判定
```typescript
const performDimensionInspectionJudgment = async (extractedData: any) => {
  // 寸法測定データの存在確認
  if (!extractedData.measurements || extractedData.measurements.length === 0) {
    // OCRから寸法データを再取得
    const dimensionData = await fetchDimensionDataFromOCR();
  }

  // 受入規格標準書から寸法範囲を取得
  const { data: standardData } = await supabase
    .from('acceptance_standards')
    .select('*')
    .eq('product_grade', record.product_grade);

  // 各測定値の範囲チェック
  for (const measurement of extractedData.measurements) {
    const dimensionKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    
    for (const key of dimensionKeys) {
      const measuredValue = parseFloat(measurement[key]);
      const rangeField = `dimension_${key.toLowerCase()}_range`;
      const rangeData = standardData[rangeField];
      
      if (rangeData) {
        const upperLimit = rangeData.upper_limit || rangeData.max;
        const lowerLimit = rangeData.lower_limit || rangeData.min;
        
        if (measuredValue < lowerLimit || measuredValue > upperLimit) {
          hasAbnormal = true; // 範囲外 = 異常
        }
      }
    }
  }
  
  handleFieldChange('dimension_result_abnormal', hasAbnormal);
};
```

#### その他検査判定
```typescript
const performOtherInspectionJudgments = (extractedData: any) => {
  // 非破壊検査
  if (extractedData.ndt_inspection_result) {
    const hasAbnormal = judgeInspectionResult(extractedData.ndt_inspection_result);
    handleFieldChange('ndt_result_abnormal', hasAbnormal);
  }
  
  // 外観検査・色調検査も同様
};

const judgeInspectionResult = (resultText: string): boolean => {
  const normalizedText = resultText.toLowerCase().trim();
  
  // 「有」→異常、「無」→正常
  if (normalizedText.includes('有')) return true;
  if (normalizedText.includes('無') && !normalizedText.includes('有')) return false;
  
  // その他のキーワード判定
  const abnormalKeywords = ['異常', '不良', 'ng', '×', 'fail'];
  const normalKeywords = ['正常', '良好', 'ok', '○', 'pass'];
  
  if (abnormalKeywords.some(keyword => normalizedText.includes(keyword))) return true;
  if (normalKeywords.some(keyword => normalizedText.includes(keyword))) return false;
  
  return false; // 判定不能時は正常扱い
};
```

## 項目分類システム実装

### 1. マスタデータでの設定

#### データベーススキーマ
```sql
ALTER TABLE acceptance_standards 
ADD COLUMN field_classification JSONB DEFAULT NULL;
```

#### 保存・読み込み処理
```typescript
// 保存時：オブジェクト → JSON文字列
field_classification: JSON.stringify(formData.field_classification)

// 読み込み時：JSON文字列 → オブジェクト
const classification = typeof data.field_classification === 'string' 
  ? JSON.parse(data.field_classification)
  : data.field_classification;
```

### 2. 動的UI制御

#### フィールドタイプの動的決定
```typescript
// 項目分類設定に基づいてtypeを決定
type={fieldClassification.product_grade === 'comparison' ? 'comparison' : 'transfer'}
disabled={fieldClassification.product_grade === 'comparison'}
```

#### 状態管理
```typescript
const getFieldStatus = (fieldName: string): 'pending' | 'completed' | 'failed' => {
  if (transferredFields.has(fieldName)) {
    // 照合対象項目の場合は照合結果も考慮
    if (comparisonResults[fieldName]) {
      return comparisonResults[fieldName] === 'match' ? 'completed' : 'failed';
    }
    return 'completed'; // 転記完了
  }
  return 'pending'; // 未処理
};
```

## セキュリティ・権限制御

### 1. 編集制限実装

```typescript
const isEditable = () => {
  // 転記項目は常に編集可能
  if (type === 'transfer') return true;
  
  // 照合項目は編集モードでのみ編集可能
  if (type === 'comparison') {
    return isEditMode || allowEditInNonEditMode;
  }
  
  return true;
};
```

### 2. 権限レベル制御

```typescript
// 権限レベル別のデフォルト権限
DEFAULT_PERMISSIONS: {
  admin: { can_create_inspection_records: true, ... },
  manager: { can_create_inspection_records: true, can_delete_master_data: false, ... },
  inspector: { can_create_inspection_records: true, can_manage_users: false, ... },
  viewer: { can_create_inspection_records: false, ... }
}
```

---

**最終更新**: 2025年1月21日  
**バージョン**: 1.0  
**技術スタック**: Next.js 15, React 19, TypeScript, Supabase, Gemini AI
