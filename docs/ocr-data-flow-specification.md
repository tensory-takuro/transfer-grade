# OCR データ転記・照合システム仕様書

## 概要

受入検査記録表の自動化を実現するOCRシステムの詳細仕様です。検査成績表、ミルシート一覧、材料検査成績表からデータを抽出し、受入検査記録表に自動転記・照合を行います。

## システム構成

### 入力資料（3種類）

| 資料名 | ファイルタイプ | 主要抽出データ | 備考 |
|--------|---------------|----------------|------|
| 📄 **検査成績表** | `inspection_report` | グレード、容器番号、寸法測定値、検査結果 | メイン資料 |
| 📋 **ミルシート一覧** | `mill_sheet_list` | 材質情報、製造番号 | 材質照合用 |
| 🧪 **材料検査成績表** | `material_inspection_report` | 材質規格、化学成分 | 詳細材質情報 |

### OCR処理フロー

```
📄 資料アップロード
    ↓
🤖 OCR処理 (/api/ocr/extract)
    ↓
🧠 Gemini AI構造化
    ↓
📝 OCR結果モーダル
    ↓
✏️ ユーザー編集・確認
    ↓
🔄 照合・転記処理
    ↓
📋 受入検査記録表
```

## データマッピング仕様

### 1. 照合項目（受入規格標準書と照合）

| OCR抽出データ | 記録表項目 | データ型 | 照合方法 |
|---------------|------------|----------|----------|
| `product_grade` | `product_grade` | string | 完全一致 |
| `dimension_drawing_no` | `dimension_drawing_no` | string | 完全一致 |
| `assembly_drawing_no` | `assembly_drawing_no` | string | 完全一致 |
| `shell_material_spec` | `shell_material_spec` | string | 完全一致 |
| `shell_flange_a_material_spec` | `shell_flange_a_material_spec` | string | 完全一致 |
| `shell_flange_b_material_spec` | `shell_flange_b_material_spec` | string | 完全一致 |
| `cover_ring_material_spec` | `cover_ring_material_spec` | string | 完全一致 |

**照合処理**：
- 受入規格標準書の対応フィールドと値を比較
- 一致：`match`、不一致：`mismatch`、未処理：`pending`
- UI表示：一致時は緑色、不一致時は赤色

### 2. 転記項目（OCRから自動転記）

| OCR抽出データ | 記録表項目 | データ型 | 変換処理 |
|---------------|------------|----------|----------|
| `container_serial_no_text` | `container_serial_no` | string | そのまま転記 |
| `container_serial_no` | `container_serial_no` | string | そのまま転記（別名対応） |
| `declared_quantity` | `quantity` | number | 数値変換 |
| `quantity` | `quantity` | number | 数値変換（別名対応） |

**転記処理**：
- OCRデータをそのまま記録表に設定
- UI表示：転記完了時は濃い緑色

### 3. 検査結果項目（OCRから判定結果に変換）

#### 寸法検査
| OCR抽出データ | 記録表項目 | 判定ロジック |
|---------------|------------|-------------|
| `measurements[]` | `dimension_result_abnormal` | 寸法範囲チェック |

**判定処理**：
```typescript
// measurements配列の各容器のA～J測定値
measurements: [
  { 
    container_no: "252296", 
    A: 12.85,    // 測定値
    B: 13.00, 
    C: null,     // 頻度1/5で欠損（正常）
    // ... 
  }
]

// 受入規格標準書の寸法範囲と照合
dimension_a_range: { min: 12.75, max: 13.00 }

// 判定：測定値が範囲外があれば異常
if (measuredValue < lowerLimit || measuredValue > upperLimit) {
  dimension_result_abnormal = true;  // 異常
} else {
  dimension_result_abnormal = false; // 正常
}
```

#### 外観・非破壊・色調検査
| OCR抽出データ | 記録表項目 | 判定ロジック |
|---------------|------------|-------------|
| `ndt_inspection_result` | `ndt_result_abnormal` | 文字列判定 |
| `appearance_inspection_result` | `appearance_result_abnormal` | 文字列判定 |
| `color_tone_inspection_result` | `color_tone_result_abnormal` | 文字列判定 |

**判定処理**：
```typescript
// 文字列による判定
"無" → false (正常)
"有" → true (異常)
"正常" → false (正常)
"異常" → true (異常)
"良好" → false (正常)
"不良" → true (異常)
```

## 項目分類システム

### マスタデータでの項目分類設定

```json
{
  "product_grade": "comparison",           // 照合項目
  "container_serial_no": "transfer",       // 転記項目  
  "quantity": "transfer",                  // 転記項目
  "dimension_drawing_no": "comparison",    // 照合項目
  "assembly_drawing_no": "comparison",     // 照合項目
  "inspection_date": "manual",             // 手動項目
  "inspector_name": "manual",              // 手動項目
  "shell_material_spec": "comparison",     // 照合項目
  "shell_manufacturing_no": "manual"       // 手動項目
}
```

### UI制御ルール

| 分類 | 背景色 | 編集可否 | 説明 |
|------|--------|----------|------|
| **comparison** | 薄い灰色 | ❌ 編集不可 | 受入規格標準書と照合 |
| **transfer** | 白色→緑色 | ✅ 編集可能 | OCRから自動転記 |
| **manual** | 白色 | ✅ 編集可能 | 手動入力 |

## OCR処理詳細

### 1. 高速OCR処理

**実装場所**: `lib/ai/gemini-client.ts`

```typescript
// 1回のAPI呼び出しで構造化データを直接取得
const structuredData = await extractStructuredDataDirectly(
  fileBuffer, mimeType, fileName, fileType
);
```

**処理時間改善**：
- 従来：20-60秒（2回のAPI呼び出し）
- 高速版：5-15秒（1回のAPI呼び出し）
- キャッシュ：0.1秒（即座に返却）

### 2. 寸法データ抽出

**Geminiプロンプト**：
```
この検査成績表から以下のJSONデータを抽出してください：
{
  "measurements": [
    {
      "container_no": "容器番号",
      "A": 測定値A, "B": 測定値B, "C": 測定値C,
      "D": 測定値D, "E": 測定値E, "F": 測定値F,
      "G": 測定値G, "H": 測定値H, "I": 測定値I, "J": 測定値J
    }
  ]
}
```

**フォールバック処理**：
```typescript
// 正規表現による表形式データ抽出
const containerMatch = line.match(/(\d{6}|\d{5})/);
const numbers = line.match(/(\d+\.?\d*)/g);
```

### 3. 検査結果正規化

**実装場所**: `components/ocr/ocr-result-modal.tsx`

```typescript
const normalizeInspectionResult = (result: string) => {
  // 「無」→「正常」変換
  if (normalizedText.includes('無') && !normalizedText.includes('有')) {
    return { text: '正常', status: 'normal' };
  }
  
  // 「有」→「異常」変換
  if (normalizedText.includes('有')) {
    return { text: '異常', status: 'abnormal' };
  }
}
```

## データ保持・キャッシュ機能

### 1. OCRデータのローカル保持

**実装場所**: `components/inspection/acceptance-record-detail.tsx`

```typescript
const [cachedOCRData, setCachedOCRData] = useState<any>(null);

// OCR転記時にローカルキャッシュに保存
setCachedOCRData(extractedData);
```

**目的**：
- 検査記録画面を離れてもOCRデータを保持
- 寸法詳細確認で保持されたデータを表示
- 再OCR処理を避けてパフォーマンス向上

### 2. データベースキャッシュ

**実装場所**: `app/api/ocr/extract/route.ts`

```typescript
// 既処理ファイルのキャッシュチェック
if (fileData.ocr_extracted_data && fileData.ocr_processing_status === 'completed') {
  return cachedResult; // 即座に返却
}
```

## UI設計仕様

### 1. 寸法データ表示

#### メイン画面（簡略表示）
```
寸法測定結果: [10容器] [詳細確認]
容器番号範囲: 252296 ～ 252305
A: データあり  B: データあり  C: 欠損  D: データあり  E: 欠損
```

#### 詳細モーダル（1500px幅）
```
┌─────────────────────────────────────────────────────────────┐
│ 寸法測定データ詳細                                            │
├─────────────────────────────────────────────────────────────┤
│ [容器数: 10] [測定データ: 45] [欠損データ: 15] [充足率: 75%]   │
├─────────────────────────────────────────────────────────────┤
│ 容器番号 │  A  │  B  │  C  │  D  │  E  │  F  │  G  │  H  │  I  │  J  │
│ 252296  │12.85│13.00│ -  │12.95│ -  │50.25│ -  │25.30│ -  │15.75│
│ 252297  │12.88│13.02│ -  │12.97│ -  │50.28│ -  │25.32│ -  │15.78│
└─────────────────────────────────────────────────────────────┘
```

### 2. 検査結果表示

```typescript
// 色分け表示
🟢 正常: bg-green-100 text-green-800 (CheckCircle icon)
🔴 異常: bg-red-100 text-red-800 (AlertTriangle icon)  
⚪ 未確認: variant="outline" (デフォルト)
```

### 3. 項目分類表示

```typescript
// 照合項目
🔵 照合項目: bg-blue-50 text-blue-700 (Eye icon)
🟢 転記項目: bg-green-50 text-green-700 (Upload icon)
⚪ 手動項目: bg-gray-50 text-gray-700 (Edit icon)
```

## エラーハンドリング

### 1. OCR処理エラー

- **404エラー**: APIエンドポイント不正
- **認証エラー**: セッション期限切れ
- **ファイルエラー**: ファイル読み込み失敗
- **AI処理エラー**: Gemini API呼び出し失敗

### 2. 転記処理エラー

- **データマッピングエラー**: フィールド名不一致
- **型変換エラー**: 数値変換失敗
- **照合エラー**: 受入規格標準書取得失敗

### 3. フォールバック処理

- **高速処理失敗** → 従来の2段階処理に自動切り替え
- **構造化失敗** → 正規表現による簡易抽出
- **照合失敗** → デフォルト設定を使用

## パフォーマンス最適化

### 1. 処理速度改善

- **API呼び出し回数**: 2回 → 1回
- **プロンプト簡略化**: 1000文字 → 300文字
- **出力制限**: maxOutputTokens: 2048
- **画像最適化**: 10MB以上で警告

### 2. キャッシュ戦略

- **ローカルキャッシュ**: React状態での一時保存
- **データベースキャッシュ**: `ocr_extracted_data`での永続化
- **セッションキャッシュ**: 検査記録中のデータ保持

## 今後の拡張予定

### 1. API実装

- `/api/staff` - 職員管理API
- `/api/user-auth` - ユーザー認証管理API
- `/api/departments` - 部署管理API
- `/api/positions` - 役職管理API

### 2. 機能拡張

- **画像リサイズ**: Sharp.jsによる画像最適化
- **バッチ処理**: 複数ファイル同時処理
- **エクスポート**: Excel/PDF出力機能
- **監査ログ**: 変更履歴の記録

---

**最終更新**: 2025年1月21日  
**バージョン**: 1.0  
**作成者**: AI Assistant
