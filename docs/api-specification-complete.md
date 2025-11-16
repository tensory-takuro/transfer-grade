# API仕様書（完全版）
## 受入検査自動化システム

**作成日**: 2025年1月21日  
**バージョン**: 2.0  
**ベースURL**: `https://your-domain.com/api`

---

## 目次

1. [API概要](#1-api概要)
2. [認証・認可](#2-認証認可)
3. [共通仕様](#3-共通仕様)
4. [エンドポイント仕様](#4-エンドポイント仕様)
5. [エラーハンドリング](#5-エラーハンドリング)
6. [レート制限](#6-レート制限)
7. [データ型定義](#7-データ型定義)

---

## 1. API概要

### 1.1 システム概要

受入検査自動化システムのREST API仕様書です。本システムは検査成績表、ミルシート、材料検査成績表のOCR処理、LLM検証、データ照合を自動化し、受入検査記録の管理を行います。

### 1.2 API設計原則

- **RESTful設計**: HTTP動詞とリソース指向の設計
- **JSON形式**: リクエスト・レスポンスはJSON形式
- **ステートレス**: サーバー側でセッション状態を保持しない
- **統一インターフェース**: 一貫したURL構造とレスポンス形式
- **セキュリティファースト**: 全エンドポイントで認証・認可を実装

### 1.3 API バージョン管理

- **現在バージョン**: v1
- **バージョン指定**: URLパスまたはヘッダーで指定
- **後方互換性**: マイナーバージョンアップでは後方互換性を維持

---

## 2. 認証・認可

### 2.1 認証方式

全てのAPIエンドポイントはJWTトークンによる認証が必要です。

```http
Authorization: Bearer <access_token>
```

### 2.2 トークン取得

Supabase Authを使用してトークンを取得します。

```javascript
// JavaScript例
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password'
});

const token = data.session?.access_token;
```

### 2.3 権限レベル

| ロール | 権限レベル | 説明 |
|--------|------------|------|
| admin | 4 | システム全体の管理権限 |
| inspector | 3 | 検査業務・承認権限 |
| operator | 2 | 日常的な検査処理権限 |
| viewer | 1 | 閲覧のみ |

---

## 3. 共通仕様

### 3.1 ベースURL

```
https://your-domain.com/api/v1
```

### 3.2 共通ヘッダー

#### リクエストヘッダー
```http
Content-Type: application/json
Authorization: Bearer <access_token>
Accept: application/json
X-Request-ID: <unique-request-id>
```

#### レスポンスヘッダー
```http
Content-Type: application/json
X-Request-ID: <request-id>
X-RateLimit-Limit: <limit>
X-RateLimit-Remaining: <remaining>
X-RateLimit-Reset: <reset-timestamp>
```

### 3.3 共通レスポンス形式

#### 成功レスポンス
```json
{
  "success": true,
  "data": {
    // レスポンスデータ
  },
  "message": "操作が成功しました",
  "timestamp": "2025-01-21T10:30:00Z",
  "request_id": "req_abc123"
}
```

#### エラーレスポンス
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "入力データが無効です",
    "details": [
      {
        "field": "email",
        "message": "有効なメールアドレスを入力してください"
      }
    ]
  },
  "timestamp": "2025-01-21T10:30:00Z",
  "request_id": "req_abc123"
}
```

### 3.4 ページネーション

```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 150,
    "pages": 3,
    "has_next": true,
    "has_prev": false
  }
}
```

---

## 4. エンドポイント仕様

### 4.1 認証・ユーザー管理

#### 4.1.1 ユーザープロファイル取得

**GET** `/auth/profile`

現在のユーザーのプロファイル情報を取得します。

**必要権限**: 認証済みユーザー

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "user_id": "uuid",
    "email": "user@example.com",
    "display_name": "田中太郎",
    "role": "inspector",
    "department": "品質管理部",
    "is_active": true,
    "last_login_at": "2025-01-21T09:00:00Z",
    "created_at": "2025-01-01T00:00:00Z",
    "permissions": [
      "file:upload",
      "inspection:create",
      "inspection:approve"
    ]
  }
}
```

#### 4.1.2 ユーザープロファイル更新

**PUT** `/auth/profile`

現在のユーザーのプロファイル情報を更新します。

**必要権限**: 認証済みユーザー（自分のプロファイルのみ）

**リクエストボディ**:
```json
{
  "display_name": "田中太郎",
  "department": "品質管理部"
}
```

#### 4.1.3 ユーザー管理（管理者用）

**GET** `/admin/users`

全ユーザーの一覧を取得します。

**必要権限**: admin

**クエリパラメータ**:
- `page`: ページ番号（デフォルト: 1）
- `limit`: 取得件数（デフォルト: 50、最大: 100）
- `role`: ロールフィルタ
- `is_active`: アクティブ状態フィルタ
- `search`: 検索キーワード（名前・メール）

**レスポンス**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "display_name": "田中太郎",
      "role": "inspector",
      "department": "品質管理部",
      "is_active": true,
      "last_login_at": "2025-01-21T09:00:00Z",
      "created_at": "2025-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 25,
    "pages": 1
  }
}
```

**POST** `/admin/users/{id}/role`

ユーザーのロールを変更します。

**必要権限**: admin

**リクエストボディ**:
```json
{
  "role": "inspector"
}
```

### 4.2 ファイル管理

#### 4.2.1 ファイルアップロード

**POST** `/files/upload`

検査関連ファイルをアップロードします。

**必要権限**: file:upload

**Content-Type**: `multipart/form-data`

**フォームデータ**:
- `file`: ファイル（PDF、PNG、JPEG、最大50MB）
- `file_type`: ファイル種別（`inspection_report`|`mill_sheet_list`|`material_inspection_report`）
- `filename`: ファイル名（オプション）

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "filename": "inspection_report_20250121.pdf",
    "storage_path": "inspection-files/2025/01/uuid.pdf",
    "file_type": "inspection_report",
    "file_size": 2048576,
    "mime_type": "application/pdf",
    "uploaded_at": "2025-01-21T10:30:00Z",
    "ocr_processing_status": "pending"
  }
}
```

#### 4.2.2 ファイル一覧取得

**GET** `/files`

アップロード済みファイルの一覧を取得します。

**必要権限**: file:download

**クエリパラメータ**:
- `page`: ページ番号
- `limit`: 取得件数
- `file_type`: ファイル種別フィルタ
- `ocr_status`: OCR処理状況フィルタ
- `uploaded_by`: アップロードユーザーフィルタ
- `date_from`: アップロード日時フィルタ（開始）
- `date_to`: アップロード日時フィルタ（終了）

**レスポンス**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "filename": "inspection_report_20250121.pdf",
      "file_type": "inspection_report",
      "file_size": 2048576,
      "uploaded_at": "2025-01-21T10:30:00Z",
      "uploaded_by": {
        "id": "uuid",
        "display_name": "田中太郎"
      },
      "ocr_processing_status": "completed",
      "ocr_confidence_score": 0.85,
      "llm_validation_status": "pass"
    }
  ]
}
```

#### 4.2.3 ファイル詳細取得

**GET** `/files/{id}`

指定されたファイルの詳細情報を取得します。

**必要権限**: file:download

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "filename": "inspection_report_20250121.pdf",
    "storage_path": "inspection-files/2025/01/uuid.pdf",
    "file_type": "inspection_report",
    "file_size": 2048576,
    "mime_type": "application/pdf",
    "uploaded_at": "2025-01-21T10:30:00Z",
    "uploaded_by": {
      "id": "uuid",
      "display_name": "田中太郎"
    },
    "ocr_processing_status": "completed",
    "ocr_confidence_score": 0.85,
    "ocr_extracted_data": {
      "product_grade": "NM-810FC",
      "container_numbers": ["252296", "252297"],
      "measurements": [...]
    },
    "llm_validation_status": "pass",
    "llm_validation_score": 0.92,
    "llm_validation_details": {...}
  }
}
```

#### 4.2.4 ファイル削除

**DELETE** `/files/{id}`

指定されたファイルを削除します。

**必要権限**: file:delete

**レスポンス**:
```json
{
  "success": true,
  "message": "ファイルが削除されました"
}
```

### 4.3 OCR処理

#### 4.3.1 OCR処理実行

**POST** `/ocr/extract`

アップロード済みファイルのOCR処理を実行します。

**必要権限**: ai:ocr_process

**リクエストボディ**:
```json
{
  "file_id": "uuid",
  "file_type": "inspection_report",
  "options": {
    "fast_mode": true,
    "confidence_threshold": 0.7
  }
}
```

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "file_id": "uuid",
    "filename": "inspection_report_20250121.pdf",
    "file_type": "inspection_report",
    "processing_status": "completed",
    "processing_time": 45000,
    "ocr_result": {
      "extracted_text": "検査成績表...",
      "confidence": 0.85
    },
    "structured_data": {
      "product_grade": "NM-810FC",
      "container_numbers": ["252296", "252297"],
      "declared_quantity": 2,
      "measurements": [
        {
          "container_no": "252296",
          "A": 12.87,
          "B": 1000.0,
          "C": 238.74
        }
      ],
      "ndt_inspection_result": "異常なし",
      "appearance_inspection_result": "良好",
      "color_tone_inspection_result": "基準内",
      "confidence_score": 0.85
    }
  }
}
```

#### 4.3.2 バッチOCR処理

**POST** `/ocr/batch`

複数ファイルのOCR処理を一括実行します。

**必要権限**: ai:ocr_process

**リクエストボディ**:
```json
{
  "file_ids": ["uuid1", "uuid2", "uuid3"],
  "options": {
    "fast_mode": true,
    "parallel_processing": true
  }
}
```

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "batch_id": "batch_uuid",
    "total_files": 3,
    "estimated_completion": "2025-01-21T10:45:00Z",
    "status": "processing"
  }
}
```

#### 4.3.3 OCR結果取得

**GET** `/ocr/results/{file_id}`

指定ファイルのOCR結果を取得します。

**必要権限**: ai:ocr_process

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "file_id": "uuid",
    "processing_status": "completed",
    "ocr_result": {
      "extracted_text": "検査成績表...",
      "confidence": 0.85,
      "processing_time": 45000
    },
    "structured_data": {
      "product_grade": "NM-810FC",
      "container_numbers": ["252296", "252297"],
      "measurements": [...]
    }
  }
}
```

### 4.4 LLM検証

#### 4.4.1 LLM検証実行

**POST** `/llm/validate`

OCR抽出データのLLM検証を実行します。

**必要権限**: ai:llm_validate

**リクエストボディ**:
```json
{
  "file_id": "uuid",
  "extracted_data": {
    "product_grade": "NM-810FC",
    "measurements": [...]
  },
  "validation_rules": ["dimensional", "grade_matching"],
  "options": {
    "strict_mode": false
  }
}
```

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "file_id": "uuid",
    "validation_result": {
      "overall_judgment": "pass",
      "overall_score": 0.92,
      "individual_judgments": {
        "dimensional_inspection": {
          "status": "pass",
          "confidence": 0.95,
          "details": "全ての寸法が規格範囲内"
        },
        "ndt_inspection": {
          "status": "pass",
          "confidence": 0.88,
          "details": "非破壊検査で異常なし"
        },
        "appearance_inspection": {
          "status": "pass",
          "confidence": 0.94,
          "details": "外観に問題なし"
        },
        "color_tone_inspection": {
          "status": "pass",
          "confidence": 0.89,
          "details": "色調は基準範囲内"
        }
      },
      "validation_timestamp": "2025-01-21T10:35:00Z"
    },
    "processing_status": "completed"
  }
}
```

#### 4.4.2 検証ルール管理

**GET** `/llm/validation-rules`

検証ルールの一覧を取得します。

**必要権限**: system:admin

**レスポンス**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "rule_name": "寸法検査ルール",
      "rule_type": "dimensional",
      "conditions": {
        "tolerance_check": true,
        "measurement_completeness": 0.8
      },
      "actions": {
        "alert_on_failure": true,
        "auto_reject": false
      },
      "is_active": true,
      "priority": 1
    }
  ]
}
```

**POST** `/llm/validation-rules`

新しい検証ルールを作成します。

**必要権限**: system:admin

**リクエストボディ**:
```json
{
  "rule_name": "材質照合ルール",
  "rule_type": "material",
  "conditions": {
    "material_match_threshold": 0.9
  },
  "actions": {
    "alert_on_failure": true
  },
  "is_active": true,
  "priority": 2
}
```

### 4.5 検査記録管理

#### 4.5.1 検査記録一覧取得

**GET** `/inspection-records`

検査記録の一覧を取得します。

**必要権限**: inspection:read

**クエリパラメータ**:
- `page`: ページ番号
- `limit`: 取得件数
- `status`: ステータスフィルタ（`draft`|`in_progress`|`completed`|`archived`）
- `approval_status`: 承認状況フィルタ（`pending`|`approved`|`rejected`）
- `product_grade`: 製品グレードフィルタ
- `inspector`: 検査員フィルタ
- `date_from`: 作成日フィルタ（開始）
- `date_to`: 作成日フィルタ（終了）
- `search`: 検索キーワード

**レスポンス**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "record_title": "NM-810FC 検査記録 #001",
      "product_grade": "NM-810FC",
      "container_serial_no": "252296-252297",
      "quantity": 2,
      "status": "completed",
      "approval_status": "approved",
      "overall_pass_fail": true,
      "inspection_date": "2025-01-21",
      "inspector_name": "田中太郎",
      "created_at": "2025-01-21T10:00:00Z",
      "updated_at": "2025-01-21T14:30:00Z",
      "files": {
        "inspection_report": {
          "id": "uuid",
          "filename": "inspection_report.pdf"
        },
        "mill_sheet": {
          "id": "uuid", 
          "filename": "mill_sheet.pdf"
        }
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 150,
    "pages": 3
  }
}
```

#### 4.5.2 検査記録作成

**POST** `/inspection-records`

新しい検査記録を作成します。

**必要権限**: inspection:create

**リクエストボディ**:
```json
{
  "inspection_report_file_id": "uuid",
  "mill_sheet_file_id": "uuid",
  "material_report_file_id": "uuid",
  "auto_generate_from_files": true,
  "record_title": "NM-810FC 検査記録",
  "record_description": "2025年1月分の検査記録"
}
```

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "record_title": "NM-810FC 検査記録",
    "status": "draft",
    "approval_status": "pending",
    "created_at": "2025-01-21T10:00:00Z",
    "processing_status": {
      "ocr_processing": "in_progress",
      "data_extraction": "pending",
      "validation": "pending"
    }
  }
}
```

#### 4.5.3 検査記録詳細取得

**GET** `/inspection-records/{id}`

指定された検査記録の詳細を取得します。

**必要権限**: inspection:read

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "record_title": "NM-810FC 検査記録 #001",
    "product_grade": "NM-810FC",
    "container_serial_no": "252296-252297",
    "quantity": 2,
    "dimension_drawing_no": "DWG-001 REV.C",
    "assembly_drawing_no": "ASM-001 REV.G",
    
    "inspection_results": {
      "dimension_result_abnormal": false,
      "ndt_result_abnormal": false,
      "appearance_result_abnormal": false,
      "color_tone_result_abnormal": false
    },
    
    "material_consistency": {
      "shell_material_spec": "A5052TD-H32",
      "shell_material_consistency": true,
      "shell_flange_a_material_spec": "A5052TD-H32",
      "shell_flange_a_material_consistency": true,
      "shell_flange_b_material_spec": "A5052TD-H32",
      "shell_flange_b_material_consistency": true,
      "cover_ring_material_spec": "A5052TD-H32",
      "cover_ring_material_consistency": true
    },
    
    "manufacturing_numbers": {
      "shell_manufacturing_no": "SH-001234",
      "shell_flange_a_manufacturing_no": "FA-001234",
      "shell_flange_b_manufacturing_no": "FB-001234",
      "cover_ring_manufacturing_no": "CR-001234"
    },
    
    "files": {
      "inspection_report": {
        "id": "uuid",
        "filename": "inspection_report.pdf",
        "ocr_status": "completed",
        "confidence_score": 0.85
      },
      "mill_sheet": {
        "id": "uuid",
        "filename": "mill_sheet.pdf",
        "ocr_status": "completed",
        "confidence_score": 0.92
      },
      "material_report": {
        "id": "uuid",
        "filename": "material_report.pdf",
        "ocr_status": "completed",
        "confidence_score": 0.88
      }
    },
    
    "status": "completed",
    "approval_status": "approved",
    "approved_by": {
      "id": "uuid",
      "display_name": "佐藤花子"
    },
    "approved_at": "2025-01-21T14:30:00Z",
    "overall_pass_fail": true,
    
    "ai_judgment_result": {
      "overall_judgment": "pass",
      "overall_score": 0.92,
      "individual_judgments": {...},
      "judgment_timestamp": "2025-01-21T12:00:00Z"
    },
    
    "created_at": "2025-01-21T10:00:00Z",
    "updated_at": "2025-01-21T14:30:00Z"
  }
}
```

#### 4.5.4 検査記録更新

**PUT** `/inspection-records/{id}`

検査記録を更新します。

**必要権限**: inspection:update

**リクエストボディ**:
```json
{
  "product_grade": "NM-810FC",
  "quantity": 2,
  "dimension_result_abnormal": false,
  "ndt_result_abnormal": false,
  "appearance_result_abnormal": false,
  "color_tone_result_abnormal": false,
  "inspector_name": "田中太郎",
  "record_description": "更新されたコメント"
}
```

#### 4.5.5 検査記録承認・差し戻し

**POST** `/inspection-records/{id}/approve`

検査記録を承認または差し戻しします。

**必要権限**: inspection:approve

**リクエストボディ**:
```json
{
  "action": "approve",
  "comments": "検査結果に問題ありません。承認いたします。"
}
```

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "approval_status": "approved",
    "approved_by": {
      "id": "uuid",
      "display_name": "佐藤花子"
    },
    "approved_at": "2025-01-21T14:30:00Z",
    "comments": "検査結果に問題ありません。承認いたします。"
  },
  "message": "検査記録が承認されました"
}
```

#### 4.5.6 自動判定実行

**POST** `/inspection-records/{id}/auto-judgment`

OCR照合・転記完了後の自動判定を実行します。

**必要権限**: ai:llm_validate

**リクエストボディ**:
```json
{
  "force_execution": false,
  "judgment_rules": ["dimensional", "material", "appearance"]
}
```

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "record_id": "uuid",
    "judgment_result": {
      "overall_judgment": "pass",
      "individual_judgments": {
        "dimension": "normal",
        "ndt": "normal", 
        "appearance": "normal",
        "color_tone": "normal"
      }
    },
    "comparison_results": [
      {
        "item": "製品グレード",
        "ocr_value": "NM-810FC",
        "master_value": "NM-810FC",
        "is_match": true,
        "confidence": 0.95
      }
    ],
    "tolerance_results": {
      "validation_results": [
        {
          "dimension": "A",
          "measured_value": 12.87,
          "standard_value": 12.75,
          "tolerance_upper": 0.25,
          "tolerance_lower": 0,
          "status": "pass",
          "deviation": 0.12
        }
      ],
      "summary": {
        "total_dimensions": 5,
        "pass_count": 5,
        "fail_count": 0,
        "overall_status": "pass",
        "pass_rate": 100.0
      }
    },
    "judgment_timestamp": "2025-01-21T12:00:00Z"
  },
  "message": "自動判定が完了しました"
}
```

### 4.6 マスタデータ管理

#### 4.6.1 マスタデータ取得

**GET** `/master-data`

マスタデータを取得します。

**必要権限**: master_data:read

**クエリパラメータ**:
- `category`: カテゴリフィルタ
- `search`: 検索キーワード
- `page`: ページ番号
- `limit`: 取得件数

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "categories": {
      "standard_grades": "標準グレード",
      "dimension_specs": "寸法規格",
      "dimension_methods": "測定法",
      "inspection_frequencies": "検査頻度",
      "tolerances": "公差設定",
      "drawing_mappings": "図番号マッピング",
      "validation_rules": "検証ルール"
    },
    "items": [
      {
        "id": "uuid",
        "category": "standard_grades",
        "key": "NM-810FC",
        "value": "NM-810FC フランジ型容器",
        "description": "標準的なフランジ型容器の規格",
        "created_at": "2025-01-01T00:00:00Z"
      }
    ]
  },
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 100,
    "pages": 2
  }
}
```

#### 4.6.2 マスタデータ作成

**POST** `/master-data`

新しいマスタデータを作成します。

**必要権限**: master_data:create

**リクエストボディ**:
```json
{
  "category": "standard_grades",
  "key": "NM-820FC",
  "value": "NM-820FC フランジ型容器",
  "description": "新規追加のフランジ型容器規格"
}
```

#### 4.6.3 受入規格標準書管理

**GET** `/master-data/acceptance-standards`

受入規格標準書の一覧を取得します。

**必要権限**: master_data:read

**レスポンス**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "product_grade": "NM-810FC",
      "dimension_specs": {
        "A": {
          "method": "ノギス測定",
          "tolerance": {"plus": 0.0, "minus": -0.25},
          "frequency": "全数検査",
          "range": {"min": 12.75, "max": 13.00}
        },
        "B": {
          "method": "ノギス測定",
          "tolerance": {"plus": 0.0, "minus": -0.5},
          "frequency": "全数検査",
          "range": {"min": 999.5, "max": 1000.0}
        }
      },
      "material_specs": {
        "shell": {
          "part_name": "シェル",
          "standard_material": "A5052TD-H32"
        },
        "shell_flange": {
          "part_name": "シェルフランジ",
          "standard_material": "A5052TD-H32"
        }
      },
      "drawing_info": {
        "dimension_drawing": "DWG-810FC-001 REV.C",
        "assembly_drawing": "ASM-810FC-001 REV.G"
      },
      "field_classification": {
        "product_grade": "comparison",
        "container_serial_no": "transfer",
        "quantity": "transfer",
        "dimension_drawing_no": "comparison"
      },
      "is_active": true,
      "version": 1,
      "created_at": "2025-01-01T00:00:00Z"
    }
  ]
}
```

**POST** `/master-data/acceptance-standards`

新しい受入規格標準書を作成します。

**必要権限**: master_data:create

**リクエストボディ**:
```json
{
  "product_grade": "NM-820FC",
  "dimension_specs": {
    "A": {
      "method": "ノギス測定",
      "tolerance": {"plus": 0.0, "minus": -0.25},
      "frequency": "全数検査",
      "range": {"min": 12.75, "max": 13.00}
    }
  },
  "material_specs": {
    "shell": {
      "part_name": "シェル",
      "standard_material": "A5052TD-H32"
    }
  },
  "field_classification": {
    "product_grade": "comparison",
    "container_serial_no": "transfer"
  }
}
```

### 4.7 公差判定

#### 4.7.1 公差判定実行

**POST** `/tolerance-validation`

実測値と受入規格標準書の公差を比較して合否判定を行います。

**必要権限**: inspection:create

**リクエストボディ**:
```json
{
  "product_grade": "NM-810FC",
  "measurements": [
    {
      "dimension": "A",
      "measured_value": 12.87,
      "unit": "mm"
    },
    {
      "dimension": "B", 
      "measured_value": 1000.0,
      "unit": "mm"
    }
  ],
  "ocr_data": {
    "confidence_score": 0.85,
    "source_file_id": "uuid"
  }
}
```

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "product_grade": "NM-810FC",
    "acceptance_standard": {
      "id": "uuid",
      "product_grade": "NM-810FC",
      "version": 1
    },
    "validation_results": [
      {
        "dimension": "A",
        "measured_value": 12.87,
        "standard_value": 12.75,
        "tolerance_upper": 0.0,
        "tolerance_lower": -0.25,
        "acceptable_range": {
          "min": 12.50,
          "max": 12.75
        },
        "status": "fail",
        "deviation": 0.12,
        "message": "A寸法: 不合格 (基準値12.75±0.25mm、実測値12.87mm) - 上限超過"
      },
      {
        "dimension": "B",
        "measured_value": 1000.0,
        "standard_value": 1000.0,
        "tolerance_upper": 0.0,
        "tolerance_lower": -0.5,
        "acceptable_range": {
          "min": 999.5,
          "max": 1000.0
        },
        "status": "pass",
        "deviation": 0.0,
        "message": "B寸法: 合格 (基準値1000.0±0.5mm、実測値1000.0mm)"
      }
    ],
    "summary": {
      "total_dimensions": 2,
      "pass_count": 1,
      "fail_count": 1,
      "warning_count": 0,
      "overall_status": "fail",
      "pass_rate": 50.0
    },
    "validation_timestamp": "2025-01-21T12:00:00Z"
  },
  "message": "2件の寸法を判定しました。合格: 1件、不合格: 1件"
}
```

### 4.8 システム管理

#### 4.8.1 監査ログ

**GET** `/admin/audit-logs`

システムの操作履歴を取得します。

**必要権限**: system:audit_log

**クエリパラメータ**:
- `page`: ページ番号
- `limit`: 取得件数
- `action`: アクション種別フィルタ
- `table_name`: テーブル名フィルタ
- `user_id`: ユーザーIDフィルタ
- `date_from`: 日時フィルタ（開始）
- `date_to`: 日時フィルタ（終了）

**レスポンス**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "user": {
        "id": "uuid",
        "display_name": "田中太郎",
        "email": "tanaka@example.com"
      },
      "action": "update",
      "table_name": "acceptance_inspection_records",
      "record_id": "uuid",
      "old_values": {
        "approval_status": "pending"
      },
      "new_values": {
        "approval_status": "approved",
        "approved_by": "uuid",
        "approved_at": "2025-01-21T14:30:00Z"
      },
      "ip_address": "192.168.1.100",
      "user_agent": "Mozilla/5.0...",
      "created_at": "2025-01-21T14:30:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 500,
    "pages": 10
  }
}
```

#### 4.8.2 システム設定

**GET** `/admin/system-config`

システム設定を取得します。

**必要権限**: system:admin

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "general": [
      {
        "key": "system_name",
        "value": "受入検査自動化システム",
        "data_type": "string",
        "is_sensitive": false,
        "description": "システム名称"
      }
    ],
    "ai": [
      {
        "key": "llm_model",
        "value": "gemini-2.0-flash-exp",
        "data_type": "string",
        "is_sensitive": false,
        "description": "使用するLLMモデル"
      },
      {
        "key": "ocr_confidence_threshold",
        "value": "0.7",
        "data_type": "number",
        "is_sensitive": false,
        "description": "OCR信頼度の閾値"
      }
    ],
    "security": [
      {
        "key": "session_timeout",
        "value": "8",
        "data_type": "number",
        "is_sensitive": false,
        "description": "セッションタイムアウト（時間）"
      }
    ]
  }
}
```

**PUT** `/admin/system-config`

システム設定を更新します。

**必要権限**: system:admin

**リクエストボディ**:
```json
{
  "category": "ai",
  "key": "ocr_confidence_threshold",
  "value": "0.75",
  "data_type": "number",
  "description": "OCR信頼度の閾値（更新）"
}
```

#### 4.8.3 システム統計

**GET** `/admin/statistics`

システム利用統計を取得します。

**必要権限**: system:admin

**クエリパラメータ**:
- `period`: 集計期間（`daily`|`weekly`|`monthly`）
- `date_from`: 集計開始日
- `date_to`: 集計終了日

**レスポンス**:
```json
{
  "success": true,
  "data": {
    "period": "monthly",
    "date_range": {
      "from": "2025-01-01",
      "to": "2025-01-31"
    },
    "user_statistics": {
      "total_users": 25,
      "active_users": 18,
      "new_users": 3
    },
    "file_statistics": {
      "total_uploads": 150,
      "successful_ocr": 142,
      "failed_ocr": 8,
      "average_confidence": 0.87
    },
    "inspection_statistics": {
      "total_records": 89,
      "approved_records": 76,
      "rejected_records": 5,
      "pending_records": 8,
      "pass_rate": 85.4
    },
    "performance_statistics": {
      "average_ocr_time": 45.2,
      "average_llm_time": 12.8,
      "system_uptime": 99.5
    }
  }
}
```

---

## 5. エラーハンドリング

### 5.1 エラーレスポンス形式

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "エラーメッセージ",
    "details": "詳細なエラー情報",
    "field_errors": [
      {
        "field": "email",
        "message": "有効なメールアドレスを入力してください"
      }
    ]
  },
  "timestamp": "2025-01-21T10:30:00Z",
  "request_id": "req_abc123"
}
```

### 5.2 エラーコード一覧

#### 5.2.1 認証・認可エラー
| コード | HTTPステータス | 説明 |
|--------|----------------|------|
| AUTH_REQUIRED | 401 | 認証が必要です |
| AUTH_INVALID | 401 | 認証情報が無効です |
| AUTH_EXPIRED | 401 | 認証トークンが期限切れです |
| PERMISSION_DENIED | 403 | 権限が不足しています |
| ACCOUNT_INACTIVE | 403 | アカウントが無効です |

#### 5.2.2 バリデーションエラー
| コード | HTTPステータス | 説明 |
|--------|----------------|------|
| VALIDATION_ERROR | 400 | 入力データが無効です |
| REQUIRED_FIELD | 400 | 必須フィールドが不足しています |
| INVALID_FORMAT | 400 | データ形式が無効です |
| VALUE_OUT_OF_RANGE | 400 | 値が許可範囲外です |

#### 5.2.3 リソースエラー
| コード | HTTPステータス | 説明 |
|--------|----------------|------|
| RESOURCE_NOT_FOUND | 404 | リソースが見つかりません |
| RESOURCE_CONFLICT | 409 | リソースが競合しています |
| RESOURCE_LOCKED | 423 | リソースがロックされています |

#### 5.2.4 ファイル処理エラー
| コード | HTTPステータス | 説明 |
|--------|----------------|------|
| FILE_TOO_LARGE | 413 | ファイルサイズが上限を超えています |
| FILE_TYPE_NOT_SUPPORTED | 415 | サポートされていないファイル形式です |
| OCR_PROCESSING_FAILED | 422 | OCR処理に失敗しました |
| LLM_VALIDATION_FAILED | 422 | LLM検証に失敗しました |

#### 5.2.5 システムエラー
| コード | HTTPステータス | 説明 |
|--------|----------------|------|
| INTERNAL_SERVER_ERROR | 500 | 内部サーバーエラーが発生しました |
| SERVICE_UNAVAILABLE | 503 | サービスが一時的に利用できません |
| RATE_LIMIT_EXCEEDED | 429 | レート制限に達しました |
| MAINTENANCE_MODE | 503 | メンテナンス中です |

---

## 6. レート制限

### 6.1 制限設定

| ユーザーロール | 時間窓 | 最大リクエスト数 |
|----------------|--------|------------------|
| admin | 1分 | 1000 |
| inspector | 1分 | 500 |
| operator | 1分 | 300 |
| viewer | 1分 | 100 |

### 6.2 レスポンスヘッダー

```http
X-RateLimit-Limit: 500
X-RateLimit-Remaining: 450
X-RateLimit-Reset: 1642781400
```

### 6.3 制限超過時のレスポンス

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "レート制限に達しました。しばらく待ってから再試行してください。",
    "details": "1分間に500リクエストの制限を超過しました"
  },
  "retry_after": 60,
  "timestamp": "2025-01-21T10:30:00Z"
}
```

---

## 7. データ型定義

### 7.1 基本データ型

#### UserRole
```typescript
type UserRole = 'admin' | 'inspector' | 'operator' | 'viewer';
```

#### FileType
```typescript
type FileType = 'inspection_report' | 'mill_sheet_list' | 'material_inspection_report' | 'unassigned';
```

#### ProcessingStatus
```typescript
type ProcessingStatus = 'pending' | 'processing' | 'success' | 'partial' | 'failed' | 'completed';
```

#### ApprovalStatus
```typescript
type ApprovalStatus = 'pending' | 'approved' | 'rejected';
```

#### InspectionStatus
```typescript
type InspectionStatus = 'draft' | 'in_progress' | 'completed' | 'archived';
```

#### JudgmentResult
```typescript
type JudgmentResult = 'normal' | 'abnormal' | 'uninspected';
```

### 7.2 複合データ型

#### MeasurementData
```typescript
interface MeasurementData {
  container_no: string;
  A?: number | null;
  B?: number | null;
  C?: number | null;
  D?: number | null;
  E?: number | null;
  F?: number | null;
  G?: number | null;
  H?: number | null;
  I?: number | null;
  J?: number | null;
}
```

#### ToleranceRange
```typescript
interface ToleranceRange {
  plus: number;
  minus: number;
}
```

#### DimensionRange
```typescript
interface DimensionRange {
  min: number;
  max: number;
}
```

#### ValidationResult
```typescript
interface ValidationResult {
  dimension: string;
  measured_value: number;
  standard_value: number;
  tolerance_upper: number;
  tolerance_lower: number;
  status: 'pass' | 'fail' | 'warning';
  deviation: number;
  message: string;
}
```

#### OCRResult
```typescript
interface OCRResult {
  extracted_text: string;
  confidence: number;
  processing_time: number;
  error?: string;
}
```

#### StructuredData
```typescript
interface StructuredData {
  product_grade?: string;
  container_numbers?: string[];
  declared_quantity?: number;
  measurements?: MeasurementData[];
  ndt_inspection_result?: string;
  appearance_inspection_result?: string;
  color_tone_inspection_result?: string;
  confidence_score: number;
  extraction_timestamp: string;
  [key: string]: any;
}
```

---

## 付録

### A. 認証フロー例

```javascript
// 1. ログイン
const { data: authData, error } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'password'
});

// 2. トークン取得
const token = authData.session?.access_token;

// 3. API呼び出し
const response = await fetch('/api/inspection-records', {
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});
```

### B. エラーハンドリング例

```javascript
try {
  const response = await fetch('/api/files/upload', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`
    },
    body: formData
  });
  
  const result = await response.json();
  
  if (!result.success) {
    // エラーハンドリング
    console.error('API Error:', result.error);
    
    if (result.error.code === 'FILE_TOO_LARGE') {
      alert('ファイルサイズが大きすぎます。50MB以下のファイルを選択してください。');
    } else if (result.error.code === 'AUTH_REQUIRED') {
      // 再ログインを促す
      window.location.href = '/login';
    }
  }
  
} catch (error) {
  console.error('Network Error:', error);
}
```

### C. バッチ処理の状況確認例

```javascript
// バッチOCR処理開始
const batchResponse = await fetch('/api/ocr/batch', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    file_ids: ['uuid1', 'uuid2', 'uuid3']
  })
});

const batchData = await batchResponse.json();
const batchId = batchData.data.batch_id;

// 処理状況をポーリング
const checkBatchStatus = async () => {
  const statusResponse = await fetch(`/api/ocr/batch/${batchId}/status`, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  
  const statusData = await statusResponse.json();
  
  if (statusData.data.status === 'completed') {
    console.log('バッチ処理完了');
    // 結果を取得
  } else if (statusData.data.status === 'failed') {
    console.error('バッチ処理失敗');
  } else {
    // 3秒後に再確認
    setTimeout(checkBatchStatus, 3000);
  }
};

checkBatchStatus();
```

---

**文書管理**
- **作成者**: API設計チーム
- **レビュー日**: 2025年1月21日
- **承認者**: システムアーキテクト
- **次回レビュー予定**: 2025年4月21日











