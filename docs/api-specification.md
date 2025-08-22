# API仕様書

## 概要

受入検査自動化システムのREST API仕様書です。本システムは検査成績表、ミルシート、材料検査成績表のOCR処理、LLM検証、データ照合を自動化し、受入検査記録の管理を行います。

## 認証

全てのAPIエンドポイントは認証が必要です。

```
Authorization: Bearer <access_token>
```

## APIエンドポイント一覧

### 1. 管理機能 (Admin)

#### 1.1 監査ログ

##### 監査ログ取得
- **エンドポイント**: `GET /api/admin/audit-logs`
- **説明**: システムの操作履歴を取得
- **パラメータ**:
  - `page` (optional): ページ番号 (デフォルト: 1)
  - `limit` (optional): 取得件数 (デフォルト: 50)
  - `action` (optional): アクション種別フィルタ
  - `table_name` (optional): テーブル名フィルタ
  - `user_id` (optional): ユーザーIDフィルタ
- **レスポンス**:
```json
{
  "logs": [
    {
      "id": "string",
      "user_id": "string",
      "action": "create|update|delete|approve|reject",
      "table_name": "string",
      "record_id": "string",
      "old_values": {},
      "new_values": {},
      "ip_address": "string",
      "user_agent": "string",
      "created_at": "ISO 8601"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100,
    "pages": 2
  },
  "message": "監査ログを取得しました（モックデータ）"
}
```

##### 監査ログCSVエクスポート
- **エンドポイント**: `GET /api/admin/audit-logs/export`
- **説明**: 監査ログをCSV形式でエクスポート
- **レスポンス**: CSVファイル

#### 1.2 システム設定

##### システム設定取得
- **エンドポイント**: `GET /api/admin/system-config`
- **説明**: システム設定を取得
- **レスポンス**:
```json
{
  "configs": {
    "general": [
      {
        "key": "system_name",
        "value": "受入検査自動化システム",
        "is_sensitive": false,
        "data_type": "string"
      }
    ],
    "ai": [
      {
        "key": "llm_model",
        "value": "gemini-2.0-flash",
        "is_sensitive": false,
        "data_type": "string"
      }
    ]
  },
  "message": "システム設定を取得しました"
}
```

##### システム設定更新
- **エンドポイント**: `PUT /api/admin/system-config`
- **説明**: システム設定を更新
- **リクエストボディ**:
```json
{
  "category": "string",
  "key": "string",
  "value": "string",
  "data_type": "string",
  "is_sensitive": false
}
```

#### 1.3 検証ルール

##### 検証ルール取得
- **エンドポイント**: `GET /api/admin/validation-rules`
- **説明**: 検証ルールを取得
- **レスポンス**:
```json
{
  "rules": [
    {
      "id": "string",
      "rule_name": "検査基準チェック",
      "rule_type": "inspection_criteria",
      "conditions": { "min_score": 0.8 },
      "actions": { "alert": true },
      "is_active": true,
      "priority": 1
    }
  ],
  "total": 2,
  "message": "検証ルールを取得しました"
}
```

##### 検証ルール作成
- **エンドポイント**: `POST /api/admin/validation-rules`
- **説明**: 新しい検証ルールを作成
- **リクエストボディ**:
```json
{
  "rule_name": "string",
  "rule_type": "string",
  "conditions": {},
  "actions": {},
  "is_active": true,
  "priority": 1
}
```

##### 検証ルール更新
- **エンドポイント**: `PUT /api/admin/validation-rules`
- **説明**: 既存の検証ルールを更新

### 2. ファイル管理

#### 2.1 ファイルアップロード

##### 単一ファイルアップロード
- **エンドポイント**: `POST /api/files/upload`
- **説明**: 検査関連ファイルをアップロード
- **Content-Type**: `multipart/form-data`
- **フォームデータ**:
  - `file`: ファイル（PDF、PNG、JPEG対応、最大50MB）
  - `file_type`: ファイル種別 (`inspection_report`|`mill_sheet_list`|`material_inspection_report`)
  - `filename`: ファイル名
- **レスポンス**:
```json
{
  "id": "string",
  "filename": "string",
  "storage_path": "string",
  "file_type": "inspection_report",
  "file_size": 1024,
  "success": true,
  "extracted_date": "2024-01-01"
}
```

##### バッチファイルアップロード
- **エンドポイント**: `PUT /api/files/upload`
- **説明**: 複数ファイルを一括アップロード
- **Content-Type**: `multipart/form-data`
- **フォームデータ**:
  - `files`: ファイル配列
  - `file_types`: ファイル種別配列
  - `filenames`: ファイル名配列

### 3. 検査記録管理

#### 3.1 検査記録

##### 検査記録一覧取得
- **エンドポイント**: `GET /api/inspection-records`
- **説明**: 検査記録の一覧を取得
- **パラメータ**:
  - `limit` (optional): 取得件数 (デフォルト: 50)
  - `offset` (optional): オフセット (デフォルト: 0)
  - `status` (optional): ステータスフィルタ (`pass`|`fail`|`processing`)
- **レスポンス**:
```json
{
  "records": [
    {
      "id": "string",
      "product_grade": "string",
      "quantity": 100,
      "dimension_drawing_no": "string",
      "assembly_drawing_no": "string",
      "approval_status": "pending",
      "dimension_result_abnormal": null,
      "ndt_result_abnormal": null,
      "appearance_result_abnormal": null,
      "color_tone_result_abnormal": null,
      "created_at": "ISO 8601",
      "inspection_report": {
        "filename": "string",
        "storage_path": "string"
      },
      "mill_sheet": {
        "filename": "string",
        "storage_path": "string"
      },
      "material_report": {
        "filename": "string",
        "storage_path": "string"
      }
    }
  ],
  "total": 100,
  "limit": 50,
  "offset": 0
}
```

##### 検査記録作成
- **エンドポイント**: `POST /api/inspection-records`
- **説明**: 新しい検査記録を作成
- **リクエストボディ**:
```json
{
  "inspection_report_file_id": "string",
  "mill_sheet_file_id": "string",
  "material_report_file_id": "string",
  "auto_generate_from_files": true
}
```

##### 検査記録詳細取得
- **エンドポイント**: `GET /api/inspection-records/{id}`
- **説明**: 指定された検査記録の詳細を取得
- **パラメータ**:
  - `id`: 検査記録ID
- **レスポンス**:
```json
{
  "record": {
    "id": "string",
    "product_grade": "string",
    "quantity": 100,
    "container_serial_no": "string",
    "dimension_drawing_no": "string",
    "assembly_drawing_no": "string",
    "dimension_result_abnormal": false,
    "ndt_result_abnormal": false,
    "appearance_result_abnormal": false,
    "color_tone_result_abnormal": false,
    "shell_material_spec": "string",
    "shell_material_consistency": true,
    "shell_flange_a_material_spec": "string",
    "shell_flange_a_material_consistency": true,
    "shell_flange_b_material_spec": "string",
    "shell_flange_b_material_consistency": true,
    "cover_ring_material_spec": "string",
    "cover_ring_material_consistency": true,
    "approval_status": "pending",
    "created_at": "ISO 8601",
    "updated_at": "ISO 8601"
  },
  "overall_assessment": {
    "total_checks": 9,
    "passed_checks": 7,
    "failed_checks": 2,
    "pass_rate": 77.8,
    "overall_status": "pending"
  }
}
```

##### 検査記録更新
- **エンドポイント**: `PUT /api/inspection-records/{id}`
- **説明**: 検査記録を更新
- **パラメータ**:
  - `id`: 検査記録ID
- **リクエストボディ**:
```json
{
  "product_grade": "string",
  "quantity": 100,
  "dimension_result_abnormal": false,
  "ndt_result_abnormal": false,
  "appearance_result_abnormal": false,
  "color_tone_result_abnormal": false
}
```

##### 検査記録削除
- **エンドポイント**: `DELETE /api/inspection-records/{id}`
- **説明**: 検査記録を削除
- **パラメータ**:
  - `id`: 検査記録ID

#### 3.2 検査記録承認

##### 検査記録承認・差し戻し
- **エンドポイント**: `POST /api/inspection-records/{id}/approve`
- **説明**: 検査記録を承認または差し戻し
- **パラメータ**:
  - `id`: 検査記録ID
- **リクエストボディ**:
```json
{
  "action": "approve|reject",
  "comments": "string"
}
```
- **レスポンス**:
```json
{
  "message": "検査記録が承認されました",
  "record": {
    "id": "string",
    "approval_status": "approved",
    "approved_by": "string",
    "approved_at": "ISO 8601"
  }
}
```

#### 3.3 自動判定

##### 自動判定実行
- **エンドポイント**: `POST /api/inspection-records/auto-judgment`
- **説明**: OCR照合・転記完了後の自動判定を実行
- **リクエストボディ**:
```json
{
  "record_id": "string",
  "force_execution": false
}
```
- **レスポンス**:
```json
{
  "success": true,
  "record_id": "string",
  "judgments": {
    "dimension": "normal|abnormal|uninspected",
    "ndt": "normal|abnormal|uninspected",
    "appearance": "normal|abnormal|uninspected",
    "color_tone": "normal|abnormal|uninspected"
  },
  "comparison_results": [
    {
      "item": "グレード",
      "ocr_value": "string",
      "master_value": "string",
      "is_match": true,
      "confidence": 0.95
    }
  ],
  "tolerance_results": {
    "validation_results": [],
    "summary": {
      "total_dimensions": 5,
      "pass_count": 4,
      "fail_count": 1,
      "warning_count": 0,
      "overall_status": "fail"
    }
  },
  "message": "自動判定が完了しました"
}
```

### 4. OCR処理

#### 4.1 OCR抽出

##### 単一ファイルOCR処理
- **エンドポイント**: `POST /api/ocr/extract`
- **説明**: アップロード済みファイルのOCR処理を実行
- **リクエストボディ**:
```json
{
  "file_id": "string",
  "file_type": "inspection_report|mill_sheet_list|material_inspection_report"
}
```
- **レスポンス**:
```json
{
  "file_id": "string",
  "filename": "string",
  "file_type": "inspection_report",
  "ocr_result": {
    "extractedText": "string",
    "confidence": 0.85,
    "processing_time": 2500
  },
  "structured_data": {
    "grade": "string",
    "container_numbers": ["string"],
    "quantity": 100,
    "measurements": {},
    "confidence_score": 0.85
  },
  "processing_status": "success|partial|failed"
}
```

##### バッチOCR処理
- **エンドポイント**: `PUT /api/ocr/extract`
- **説明**: 複数ファイルのOCR処理を一括実行
- **リクエストボディ**:
```json
{
  "file_ids": ["string"]
}
```

#### 4.2 OCR結果

##### OCR結果一覧取得
- **エンドポイント**: `GET /api/ocr/results`
- **説明**: ユーザーのOCR処理済みファイル一覧を取得
- **レスポンス**:
```json
{
  "results": [
    {
      "file_id": "string",
      "filename": "string",
      "file_type": "inspection_report",
      "ocr_result": {
        "extractedText": "string",
        "confidence": 0.85,
        "processing_time": 0
      },
      "structured_data": {},
      "processing_status": "completed",
      "storage_path": "string",
      "created_at": "ISO 8601",
      "updated_at": "ISO 8601"
    }
  ],
  "count": 10,
  "message": "10件のOCR結果を取得しました"
}
```

### 5. LLM検証

#### 5.1 LLM検証実行

##### 単一ファイルLLM検証
- **エンドポイント**: `POST /api/llm/validate`
- **説明**: OCR抽出データのLLM検証を実行
- **リクエストボディ**:
```json
{
  "file_id": "string",
  "extracted_data": {},
  "file_type": "inspection_report"
}
```
- **レスポンス**:
```json
{
  "message": "LLM検証が完了しました",
  "file_id": "string",
  "validation_result": {
    "passFailJudgment": "pass|fail",
    "overallScore": 0.85,
    "validationDetails": {
      "dimensionalInspection": {
        "status": "pass",
        "confidence": 0.9
      },
      "nonDestructiveInspection": {
        "status": "pass",
        "confidence": 0.8
      }
    }
  },
  "processing_status": "llm_completed"
}
```

##### バッチLLM検証
- **エンドポイント**: `POST /api/llm/validate`
- **説明**: 複数ファイルのLLM検証を一括実行
- **リクエストボディ**:
```json
{
  "batch_mode": true,
  "batch_data": [
    {
      "fileId": "string",
      "extractedData": {},
      "fileType": "inspection_report"
    }
  ]
}
```

##### LLM検証結果取得
- **エンドポイント**: `GET /api/llm/validate?file_id={file_id}`
- **説明**: 指定ファイルのLLM検証結果を取得
- **パラメータ**:
  - `file_id`: ファイルID

### 6. マスタデータ管理

#### 6.1 マスタデータ

##### マスタデータ取得
- **エンドポイント**: `GET /api/master-data`
- **説明**: マスタデータを取得
- **パラメータ**:
  - `category` (optional): カテゴリフィルタ
- **レスポンス**:
```json
{
  "categories": {
    "standard_grades": "標準グレード",
    "dimension_specs": "寸法規格",
    "dimension_methods": "測定法",
    "inspection_frequencies": "検査頻度",
    "tolerances": "公差設定",
    "drawing_mappings": "図番号マッピング",
    "validation_rules": "検証ルール"
  },
  "data": {
    "standard_grades": [
      {
        "id": "string",
        "category": "standard_grades",
        "key": "string",
        "value": "string",
        "description": "string"
      }
    ]
  },
  "total": 100
}
```

##### マスタデータ作成
- **エンドポイント**: `POST /api/master-data`
- **説明**: 新しいマスタデータを作成
- **リクエストボディ**:
```json
{
  "category": "standard_grades",
  "key": "string",
  "value": "string",
  "description": "string"
}
```

##### マスタデータ更新
- **エンドポイント**: `PUT /api/master-data`
- **説明**: マスタデータを更新
- **リクエストボディ**:
```json
{
  "id": "string",
  "category": "standard_grades",
  "key": "string",
  "value": "string",
  "description": "string"
}
```

#### 6.2 個別マスタデータ操作

##### 個別マスタデータ取得
- **エンドポイント**: `GET /api/master-data/{id}`
- **説明**: 指定されたマスタデータを取得
- **パラメータ**:
  - `id`: マスタデータID

##### マスタデータ削除
- **エンドポイント**: `DELETE /api/master-data/{id}`
- **説明**: マスタデータを論理削除
- **パラメータ**:
  - `id`: マスタデータID
- **レスポンス**:
```json
{
  "success": true,
  "deleted_data": {
    "id": "string",
    "product_grade": "string",
    "version": 1
  },
  "message": "マスタデータ「Grade-A」を削除しました"
}
```

##### マスタデータ更新（個別）
- **エンドポイント**: `PUT /api/master-data/{id}`
- **説明**: 指定されたマスタデータを更新
- **パラメータ**:
  - `id`: マスタデータID

### 7. 公差判定

#### 7.1 寸法公差判定

##### 公差判定実行
- **エンドポイント**: `POST /api/tolerance-validation`
- **説明**: 実測値と受入規格標準書の公差を比較して合否判定
- **リクエストボディ**:
```json
{
  "product_grade": "string",
  "measurements": [
    {
      "dimension": "A",
      "measured_value": 100.5,
      "unit": "mm"
    }
  ],
  "ocr_data": {}
}
```
- **レスポンス**:
```json
{
  "success": true,
  "product_grade": "string",
  "acceptance_standard": {
    "id": "string",
    "product_grade": "string",
    "version": 1
  },
  "validation_results": [
    {
      "dimension": "A",
      "measured_value": 100.5,
      "standard_value": 100.0,
      "tolerance_upper": 1.0,
      "tolerance_lower": -1.0,
      "status": "pass",
      "deviation": 0.5,
      "message": "A寸法: 合格 (基準値100.0±1.0mm、実測値100.5mm)"
    }
  ],
  "summary": {
    "total_dimensions": 5,
    "pass_count": 4,
    "fail_count": 1,
    "warning_count": 0,
    "overall_status": "fail",
    "pass_rate": 80.0
  },
  "measurement_count": 5,
  "message": "5件の寸法を判定しました。合格: 4件、不合格: 1件、要注意: 0件"
}
```

##### 単一寸法判定
- **エンドポイント**: `GET /api/tolerance-validation?product_grade={grade}&dimension={dim}&measured_value={value}`
- **説明**: 特定の寸法のみの判定
- **パラメータ**:
  - `product_grade`: 製品グレード
  - `dimension`: 寸法記号（A、B、C等）
  - `measured_value`: 実測値

### 8. 検査レポート処理

#### 8.1 基本情報抽出

##### 基本情報抽出
- **エンドポイント**: `POST /api/inspection-reports/extract-basic-info`
- **説明**: 検査成績表からの基本情報抽出
- **リクエストボディ**:
```json
{
  "file_id": "string",
  "receipt_record_id": "string"
}
```
- **レスポンス**:
```json
{
  "file_id": "string",
  "filename": "string",
  "inspection_data": {
    "grade": "string",
    "container_numbers": ["string"],
    "quantity": 100,
    "overall_confidence": 0.85
  },
  "matching_result": {
    "grade_validation": {
      "is_match": true
    },
    "container_validation": {
      "is_match": true
    },
    "quantity_validation": {
      "is_match": true
    },
    "overall_assessment": {
      "is_valid": true
    }
  },
  "processing_status": "success",
  "can_auto_transfer": true
}
```

#### 8.2 自動転記

##### 自動転記実行
- **エンドポイント**: `POST /api/inspection-reports/auto-transfer`
- **説明**: 抽出データの受入検査記録表への自動転記
- **リクエストボディ**:
```json
{
  "file_id": "string",
  "inspection_data": {
    "grade": "string",
    "container_numbers": ["string"],
    "quantity": 100
  },
  "receipt_record_id": "string",
  "force_transfer": false
}
```
- **レスポンス**:
```json
{
  "success": true,
  "file_id": "string",
  "receipt_record_id": "string",
  "transferred_data": {
    "grade": "string",
    "container_start": "string",
    "container_end": "string",
    "quantity": 100
  },
  "transfer_timestamp": "ISO 8601",
  "message": "新規記録を作成しました"
}
```

#### 8.3 製造番号転記

##### 製造番号転記
- **エンドポイント**: `POST /api/inspection-reports/manufacturing-transfer`
- **説明**: 製造番号の自動転記
- **リクエストボディ**:
```json
{
  "shell_manufacturing_no": "string",
  "shell_flange_a_manufacturing_no": "string",
  "shell_flange_b_manufacturing_no": "string",
  "cover_ring_manufacturing_no": "string",
  "mill_sheet_containers": [
    {
      "certificate_no": "string",
      "part_type": "SHELL"
    }
  ]
}
```

#### 8.4 材質照合

##### 材質照合実行
- **エンドポイント**: `POST /api/inspection-reports/material-matching`
- **説明**: 材質情報の照合
- **リクエストボディ**:
```json
{
  "material_spec": "string",
  "material_grade": "string",
  "manufacturing_no": "string"
}
```
- **レスポンス**:
```json
{
  "match_result": true,
  "details": "標準材質と一致しました（シェル）",
  "standard_material": {
    "id": "string",
    "product_grade": "string"
  },
  "searched_terms": {
    "material_spec": "string",
    "material_grade": "string",
    "manufacturing_no": "string"
  },
  "timestamp": "ISO 8601"
}
```

### 9. テスト・デバッグ

#### 9.1 環境テスト

##### 環境テスト実行
- **エンドポイント**: `GET /api/test/environment`
- **説明**: システム環境とAPI接続状況のテスト
- **レスポンス**:
```json
{
  "timestamp": "ISO 8601",
  "environment_variables": {
    "supabase_url": true,
    "supabase_anon_key": true,
    "gemini_api_key": true
  },
  "connections": {
    "supabase": true,
    "gemini": true
  },
  "errors": {
    "gemini_error": null
  },
  "overall_status": "success|partial|failed"
}
```

## エラーレスポンス

全てのAPIエンドポイントは、エラー時に以下の形式でレスポンスを返します：

```json
{
  "error": "エラーメッセージ",
  "details": "詳細なエラー情報",
  "timestamp": "ISO 8601"
}
```

### 共通HTTPステータスコード

- `200 OK`: 成功
- `201 Created`: 作成成功
- `400 Bad Request`: リクエストエラー
- `401 Unauthorized`: 認証エラー
- `403 Forbidden`: 権限エラー
- `404 Not Found`: リソースが見つからない
- `409 Conflict`: 競合エラー
- `500 Internal Server Error`: サーバーエラー

## データ型定義

### ファイル種別
```typescript
type FileType = 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report';
```

### 承認ステータス
```typescript
type ApprovalStatus = 'pending' | 'approved' | 'rejected';
```

### 処理ステータス
```typescript
type ProcessingStatus = 'success' | 'partial' | 'failed';
```

### 判定結果
```typescript
type JudgmentResult = 'normal' | 'abnormal' | 'uninspected';
```

## 備考

- 全てのAPIは認証が必要です
- ファイルアップロードは最大50MBまで対応
- OCR処理は非同期で実行され、結果はデータベースに保存されます
- LLM検証は高精度な判定のため、OCR処理完了後に実行することを推奨します
- 公差判定は受入規格標準書のマスタデータが必要です
- バッチ処理は負荷軽減のため順次処理されます
