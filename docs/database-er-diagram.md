# データベースER図
## 受入検査自動化システム

**作成日**: 2025年1月21日  
**バージョン**: 1.0

---

## ER図（Entity Relationship Diagram）

```mermaid
erDiagram
    %% 認証・ユーザー管理
    users ||--|| user_profiles : "1:1"
    user_profiles }o--|| companies : "N:1"
    
    %% ファイル管理
    users ||--o{ uploaded_files : "1:N uploads"
    uploaded_files ||--o{ acceptance_inspection_records : "1:N inspection_report"
    uploaded_files ||--o{ acceptance_inspection_records : "1:N mill_sheet"
    uploaded_files ||--o{ acceptance_inspection_records : "1:N material_report"
    uploaded_files ||--o| inspection_reports : "1:1"
    uploaded_files ||--o| mill_sheet_lists : "1:1"
    uploaded_files ||--o| material_inspection_reports : "1:1"
    
    %% 検査記録
    users ||--o{ acceptance_inspection_records : "1:N approves"
    
    %% マスタデータ
    users ||--o{ acceptance_standards : "1:N creates"
    users ||--o{ acceptance_standards : "1:N updates"
    
    %% システム管理
    users ||--o{ audit_logs : "1:N"
    users ||--o{ validation_rules : "1:N creates"
    
    %% エンティティ定義
    users {
        uuid id PK
        string email
        string encrypted_password
        timestamp created_at
        timestamp updated_at
    }
    
    user_profiles {
        uuid id PK
        uuid user_id FK
        string email
        string display_name
        string role "admin|inspector|operator|viewer"
        string department
        boolean is_active
        timestamp last_login_at
        timestamp created_at
        timestamp updated_at
        uuid company_id FK
    }
    
    companies {
        uuid id PK
        string name
        string slug
        text description
        timestamp created_at
        timestamp updated_at
    }
    
    uploaded_files {
        uuid id PK
        string filename
        string storage_path
        string file_type "inspection_report|mill_sheet_list|material_inspection_report|unassigned"
        timestamp uploaded_at
        uuid uploaded_by FK
        uuid related_record_id FK
        bigint file_size
        string mime_type
        string llm_validation_status "pass|fail|conditional_pass|requires_review"
        numeric llm_validation_score
        jsonb llm_validation_details
        date extracted_date
        jsonb ocr_extracted_data
        numeric ocr_confidence_score
        string ocr_processing_status "pending|processing|success|partial|failed|completed"
        timestamp created_at
        timestamp updated_at
    }
    
    acceptance_inspection_records {
        uuid id PK
        text product_grade
        text container_serial_no
        integer quantity
        text dimension_drawing_no
        text assembly_drawing_no
        boolean dimension_result_abnormal
        boolean ndt_result_abnormal
        boolean appearance_result_abnormal
        boolean color_tone_result_abnormal
        text shell_manufacturing_no
        text shell_material_spec
        boolean shell_material_consistency
        text shell_flange_a_manufacturing_no
        text shell_flange_a_material_spec
        boolean shell_flange_a_material_consistency
        text shell_flange_b_manufacturing_no
        text shell_flange_b_material_spec
        boolean shell_flange_b_material_consistency
        text cover_ring_manufacturing_no
        text cover_ring_material_spec
        boolean cover_ring_material_consistency
        uuid inspection_report_file_id FK
        uuid mill_sheet_file_id FK
        uuid material_report_file_id FK
        string approval_status "pending|approved|rejected"
        uuid approved_by FK
        timestamp approved_at
        text rejection_reason
        text record_title
        text record_description
        date inspection_date
        text inspector_name
        string status "draft|in_progress|completed|archived"
        string ocr_status "pending|processing|completed|failed"
        timestamp ocr_processed_at
        jsonb ocr_summary
        jsonb ai_judgment_result
        timestamp ai_judgment_timestamp
        boolean overall_pass_fail
        timestamp created_at
        timestamp updated_at
    }
    
    inspection_reports {
        uuid id PK
        text product_grade
        text file_name
        text container_serial_no_text
        integer declared_quantity
        text dimension_drawing_no
        text assembly_drawing_no
        jsonb measurements
        text ndt_inspection_result
        text appearance_inspection_result
        text color_tone_inspection_result
        numeric ocr_confidence_score
        string ocr_processing_status "pending|processing|completed|failed"
        text raw_ocr_text
        uuid source_file_id FK
        timestamp created_at
        timestamp updated_at
    }
    
    mill_sheet_lists {
        uuid id PK
        text container_no
        text shell_no
        text shell_flange_a_no
        text shell_flange_b_no
        text cover_ring_no
        numeric ocr_confidence_score
        string ocr_processing_status "pending|processing|completed|failed"
        text raw_ocr_text
        uuid source_file_id FK
        timestamp created_at
        timestamp updated_at
    }
    
    material_inspection_reports {
        uuid id PK
        text product_spec
        text part_name
        text manufacturing_no
        jsonb chemical_composition
        jsonb mechanical_properties
        numeric ocr_confidence_score
        string ocr_processing_status "pending|processing|completed|failed"
        text raw_ocr_text
        uuid source_file_id FK
        timestamp created_at
        timestamp updated_at
    }
    
    acceptance_standards {
        uuid id PK
        text product_grade
        text dimension_a_method
        text dimension_b_method
        text dimension_c_method
        text dimension_d_method
        text dimension_e_method
        text dimension_f_method
        text dimension_g_method
        text dimension_h_method
        text dimension_i_method
        text dimension_j_method
        jsonb dimension_a_tolerance
        jsonb dimension_b_tolerance
        jsonb dimension_c_tolerance
        jsonb dimension_d_tolerance
        jsonb dimension_e_tolerance
        jsonb dimension_f_tolerance
        jsonb dimension_g_tolerance
        jsonb dimension_h_tolerance
        jsonb dimension_i_tolerance
        jsonb dimension_j_tolerance
        text dimension_a_frequency
        text dimension_b_frequency
        text dimension_c_frequency
        text dimension_d_frequency
        text dimension_e_frequency
        text dimension_f_frequency
        text dimension_g_frequency
        text dimension_h_frequency
        text dimension_i_frequency
        text dimension_j_frequency
        jsonb dimension_a_range
        jsonb dimension_b_range
        jsonb dimension_c_range
        jsonb dimension_d_range
        jsonb dimension_e_range
        jsonb dimension_f_range
        jsonb dimension_g_range
        jsonb dimension_h_range
        jsonb dimension_i_range
        jsonb dimension_j_range
        text shell_part_name
        text shell_standard_material
        text shell_flange_part_name
        text shell_flange_standard_material
        text cover_ring_part_name
        text cover_ring_standard_material
        text hex_socket_bolt_part_name
        text hex_socket_bolt_standard_material
        text standard_dimension_drawing
        text standard_assembly_drawing
        boolean is_active
        integer version
        uuid created_by FK
        uuid updated_by FK
        jsonb field_classification
        timestamp created_at
        timestamp updated_at
    }
    
    master_data {
        uuid id PK
        string category
        string key
        text value
        text description
        timestamp created_at
        timestamp updated_at
    }
    
    system_config {
        uuid id PK
        string category
        string key
        text value
        string data_type "string|number|boolean|json"
        text description
        boolean is_sensitive
        timestamp created_at
        timestamp updated_at
    }
    
    validation_rules {
        uuid id PK
        string rule_name
        string rule_type "dimensional|container_number|grade_matching|tolerance|appearance|material|custom"
        jsonb conditions
        jsonb actions
        boolean is_active
        integer priority
        text description
        uuid created_by FK
        timestamp created_at
        timestamp updated_at
    }
    
    audit_logs {
        uuid id PK
        uuid user_id FK
        string action
        string table_name
        uuid record_id
        jsonb old_values
        jsonb new_values
        inet ip_address
        text user_agent
        timestamp created_at
    }
```

---

## エンティティ詳細説明

### 1. 認証・ユーザー管理系

#### users（認証ユーザー）
- **目的**: Supabase Auth による認証情報
- **特徴**: システム標準の認証テーブル
- **関連**: user_profiles と1:1関係

#### user_profiles（ユーザープロファイル）
- **目的**: 業務用のユーザー情報管理
- **特徴**: 
  - 4段階のロール管理（admin, inspector, operator, viewer）
  - 部署情報・アクティブ状態管理
  - 最終ログイン時刻の記録
- **関連**: companies との多対一関係

#### companies（会社・組織）
- **目的**: 複数組織対応のための会社マスタ
- **特徴**: 将来的な複数テナント対応

### 2. ファイル管理系

#### uploaded_files（アップロードファイル）
- **目的**: 全ファイルの統一管理
- **特徴**:
  - 4種類のファイルタイプ対応
  - OCR処理状況・結果の管理
  - LLM検証結果の保存
  - 抽出データのJSONB形式保存
- **関連**: 各種データテーブルとの1:1関係

### 3. 検査データ系

#### acceptance_inspection_records（受入検査記録）
- **目的**: 最終的な検査記録の管理
- **特徴**:
  - マスタデータ・OCR抽出データ・システム計算結果の統合
  - 4種類の検査結果（寸法・非破壊・外観・色調）
  - 4部品の材質整合性情報
  - AI判定結果・承認ワークフロー
- **関連**: 3つのファイルテーブルとの関係

#### inspection_reports（検査成績表）
- **目的**: OCR抽出された検査成績表データ
- **特徴**:
  - 製品グレード・容器番号・測定データ
  - 測定値のJSONB形式保存
  - 検査結果テキスト

#### mill_sheet_lists（ミルシート一覧）
- **目的**: 各容器の部材シリアル情報
- **特徴**:
  - 4部品（SHELL, SHELL FLANGE A/B, COVER RING）の管理
  - 製造番号による照合機能

#### material_inspection_reports（材料検査成績表）
- **目的**: 各部材の材質規格情報
- **特徴**:
  - 化学成分・機械的性質のJSONB保存
  - 材質照合のための規格情報

### 4. マスタデータ系

#### acceptance_standards（受入規格標準書）
- **目的**: 照合・判定基準の管理
- **特徴**:
  - グレード別の詳細設定
  - 10次元（A～J）の寸法管理
  - 公差・測定方法・検査頻度
  - 項目分類設定（照合・転記）

#### master_data（汎用マスタデータ）
- **目的**: カテゴリ別の基本マスタ管理
- **特徴**: 
  - 7種類のカテゴリ対応
  - キー・値・説明の構造

### 5. システム管理系

#### system_config（システム設定）
- **目的**: システム全体の設定管理
- **特徴**:
  - カテゴリ別設定
  - データ型対応
  - 機密情報フラグ

#### validation_rules（検証ルール）
- **目的**: AI検証・データ検証のルール定義
- **特徴**:
  - 7種類のルールタイプ
  - 条件・アクションのJSONB保存
  - 優先度制御

#### audit_logs（監査ログ）
- **目的**: 全操作の追跡可能な監査証跡
- **特徴**:
  - 操作前後の値保存
  - IPアドレス・ユーザーエージェント記録
  - セキュリティ監査対応

---

## リレーション詳細

### 主要な外部キー制約

```sql
-- ユーザー関連
ALTER TABLE user_profiles 
ADD CONSTRAINT fk_user_profiles_user 
FOREIGN KEY (user_id) REFERENCES auth.users(id);

ALTER TABLE user_profiles 
ADD CONSTRAINT fk_user_profiles_company 
FOREIGN KEY (company_id) REFERENCES companies(id);

-- ファイル関連
ALTER TABLE uploaded_files 
ADD CONSTRAINT fk_uploaded_files_user 
FOREIGN KEY (uploaded_by) REFERENCES auth.users(id);

ALTER TABLE inspection_reports 
ADD CONSTRAINT fk_inspection_reports_file 
FOREIGN KEY (source_file_id) REFERENCES uploaded_files(id);

ALTER TABLE mill_sheet_lists 
ADD CONSTRAINT fk_mill_sheet_lists_file 
FOREIGN KEY (source_file_id) REFERENCES uploaded_files(id);

ALTER TABLE material_inspection_reports 
ADD CONSTRAINT fk_material_reports_file 
FOREIGN KEY (source_file_id) REFERENCES uploaded_files(id);

-- 検査記録関連
ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT fk_records_inspection_file 
FOREIGN KEY (inspection_report_file_id) REFERENCES uploaded_files(id);

ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT fk_records_mill_sheet_file 
FOREIGN KEY (mill_sheet_file_id) REFERENCES uploaded_files(id);

ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT fk_records_material_file 
FOREIGN KEY (material_report_file_id) REFERENCES uploaded_files(id);

ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT fk_records_approved_by 
FOREIGN KEY (approved_by) REFERENCES auth.users(id);

-- マスタデータ関連
ALTER TABLE acceptance_standards 
ADD CONSTRAINT fk_standards_created_by 
FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE acceptance_standards 
ADD CONSTRAINT fk_standards_updated_by 
FOREIGN KEY (updated_by) REFERENCES auth.users(id);

-- システム管理関連
ALTER TABLE validation_rules 
ADD CONSTRAINT fk_validation_rules_created_by 
FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE audit_logs 
ADD CONSTRAINT fk_audit_logs_user 
FOREIGN KEY (user_id) REFERENCES auth.users(id);
```

---

## インデックス設計

### パフォーマンス最適化のためのインデックス

```sql
-- ユーザー検索用
CREATE INDEX idx_user_profiles_email ON user_profiles(email);
CREATE INDEX idx_user_profiles_role ON user_profiles(role);
CREATE INDEX idx_user_profiles_company ON user_profiles(company_id);

-- ファイル検索用
CREATE INDEX idx_uploaded_files_type ON uploaded_files(file_type);
CREATE INDEX idx_uploaded_files_user ON uploaded_files(uploaded_by);
CREATE INDEX idx_uploaded_files_date ON uploaded_files(uploaded_at);
CREATE INDEX idx_uploaded_files_status ON uploaded_files(ocr_processing_status);

-- 検査記録検索用
CREATE INDEX idx_inspection_records_grade ON acceptance_inspection_records(product_grade);
CREATE INDEX idx_inspection_records_status ON acceptance_inspection_records(approval_status);
CREATE INDEX idx_inspection_records_date ON acceptance_inspection_records(created_at);
CREATE INDEX idx_inspection_records_inspector ON acceptance_inspection_records(approved_by);

-- マスタデータ検索用
CREATE INDEX idx_acceptance_standards_grade ON acceptance_standards(product_grade);
CREATE INDEX idx_master_data_category ON master_data(category);
CREATE INDEX idx_master_data_key ON master_data(key);

-- 監査ログ検索用
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_table ON audit_logs(table_name);
CREATE INDEX idx_audit_logs_date ON audit_logs(created_at);
```

---

## データ整合性制約

### チェック制約

```sql
-- ファイルタイプ制約
ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_file_type 
CHECK (file_type IN ('inspection_report', 'mill_sheet_list', 'material_inspection_report', 'unassigned'));

-- 処理ステータス制約
ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_ocr_status 
CHECK (ocr_processing_status IN ('pending', 'processing', 'success', 'partial', 'failed', 'completed'));

-- LLM検証ステータス制約
ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_llm_status 
CHECK (llm_validation_status IN ('pass', 'fail', 'conditional_pass', 'requires_review'));

-- ユーザーロール制約
ALTER TABLE user_profiles 
ADD CONSTRAINT chk_user_role 
CHECK (role IN ('admin', 'inspector', 'operator', 'viewer'));

-- 承認ステータス制約
ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT chk_approval_status 
CHECK (approval_status IN ('pending', 'approved', 'rejected'));

-- 検査記録ステータス制約
ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT chk_record_status 
CHECK (status IN ('draft', 'in_progress', 'completed', 'archived'));

-- 信頼度スコア制約
ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_confidence_score 
CHECK (ocr_confidence_score >= 0 AND ocr_confidence_score <= 1);

ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_llm_score 
CHECK (llm_validation_score >= 0 AND llm_validation_score <= 1);
```

---

## Row Level Security (RLS) ポリシー

### セキュリティポリシー例

```sql
-- ユーザープロファイルのRLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON user_profiles
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile" ON user_profiles
FOR UPDATE USING (auth.uid() = user_id);

-- ファイルのRLS
ALTER TABLE uploaded_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own uploaded files" ON uploaded_files
FOR SELECT USING (auth.uid() = uploaded_by);

CREATE POLICY "Users can upload files" ON uploaded_files
FOR INSERT WITH CHECK (auth.uid() = uploaded_by);

-- 検査記録のRLS
ALTER TABLE acceptance_inspection_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view inspection records based on role" ON acceptance_inspection_records
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'inspector', 'operator')
  )
);

-- 監査ログのRLS（管理者のみ）
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only admins can view audit logs" ON audit_logs
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM user_profiles 
    WHERE user_id = auth.uid() 
    AND role = 'admin'
  )
);
```

---

## データ型詳細

### JSONB フィールドの構造

#### ocr_extracted_data（OCR抽出データ）
```json
{
  "product_grade": "NM-810FC",
  "container_numbers": ["252296", "252297", "252298"],
  "measurements": [
    {
      "container_no": "252296",
      "A": 12.87,
      "B": 1000.0,
      "C": 238.74,
      "D": null,
      "E": 7.63
    }
  ],
  "confidence_score": 0.85,
  "extraction_timestamp": "2025-01-21T10:30:00Z"
}
```

#### ai_judgment_result（AI判定結果）
```json
{
  "overall_judgment": "pass",
  "individual_judgments": {
    "dimension": "pass",
    "ndt": "pass", 
    "appearance": "pass",
    "color_tone": "pass"
  },
  "confidence_scores": {
    "dimension": 0.92,
    "ndt": 0.88,
    "appearance": 0.95,
    "color_tone": 0.90
  },
  "judgment_timestamp": "2025-01-21T10:35:00Z"
}
```

#### field_classification（項目分類）
```json
{
  "product_grade": "comparison",
  "container_serial_no": "transfer",
  "quantity": "transfer",
  "dimension_drawing_no": "comparison",
  "assembly_drawing_no": "comparison"
}
```

---

**文書管理**
- **作成者**: システム設計チーム
- **レビュー日**: 2025年1月21日
- **承認者**: データベース設計責任者














