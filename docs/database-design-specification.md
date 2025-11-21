# データベース設計書
## 受入検査自動化システム

**作成日**: 2025年1月21日  
**バージョン**: 1.0  
**DBMS**: PostgreSQL (Supabase)

---

## 目次

1. [データベース概要](#1-データベース概要)
2. [テーブル設計](#2-テーブル設計)
3. [インデックス設計](#3-インデックス設計)
4. [制約設計](#4-制約設計)
5. [セキュリティ設計](#5-セキュリティ設計)
6. [パフォーマンス設計](#6-パフォーマンス設計)
7. [バックアップ・復旧設計](#7-バックアップ復旧設計)

---

## 1. データベース概要

### 1.1 設計方針

- **正規化レベル**: 第3正規形を基本とし、パフォーマンスを考慮した適度な非正規化
- **データ整合性**: 外部キー制約・チェック制約による厳密な整合性管理
- **セキュリティ**: Row Level Security (RLS) による行レベルアクセス制御
- **拡張性**: 将来の機能拡張を考慮した柔軟な設計
- **監査性**: 全操作の追跡可能な監査ログ設計

### 1.2 技術仕様

- **DBMS**: PostgreSQL 15.x (Supabase)
- **文字セット**: UTF-8
- **タイムゾーン**: UTC
- **JSON型**: JSONB を活用した半構造化データ管理
- **UUID**: 主キーは UUID を使用

### 1.3 データベース構成

```
transfer_grade_db/
├── auth/                    # Supabase Auth スキーマ
│   └── users               # 認証ユーザー（システム管理）
├── public/                 # アプリケーションスキーマ
│   ├── user_profiles       # ユーザープロファイル
│   ├── companies           # 会社・組織
│   ├── uploaded_files      # ファイル管理
│   ├── inspection_reports  # 検査成績表
│   ├── mill_sheet_lists    # ミルシート一覧
│   ├── material_inspection_reports  # 材料検査成績表
│   ├── acceptance_inspection_records  # 受入検査記録
│   ├── acceptance_standards  # 受入規格標準書
│   ├── master_data         # 汎用マスタデータ
│   ├── system_config       # システム設定
│   ├── validation_rules    # 検証ルール
│   └── audit_logs          # 監査ログ
└── storage/                # Supabase Storage
    ├── inspection-files/   # 検査関連ファイル
    └── temp-files/         # 一時ファイル
```

---

## 2. テーブル設計

### 2.1 認証・ユーザー管理系

#### 2.1.1 user_profiles（ユーザープロファイル）

**目的**: 業務用ユーザー情報の管理

```sql
CREATE TABLE user_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(100),
    role VARCHAR(20) NOT NULL DEFAULT 'viewer' 
        CHECK (role IN ('admin', 'inspector', 'operator', 'viewer')),
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    company_id UUID REFERENCES companies(id)
);

-- インデックス
CREATE INDEX idx_user_profiles_email ON user_profiles(email);
CREATE INDEX idx_user_profiles_role ON user_profiles(role);
CREATE INDEX idx_user_profiles_company ON user_profiles(company_id);
CREATE INDEX idx_user_profiles_active ON user_profiles(is_active);

-- RLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
```

**フィールド詳細**:
- `role`: 4段階のユーザーロール（admin: 管理者, inspector: 検査員, operator: オペレーター, viewer: 閲覧者）
- `is_active`: アカウントの有効/無効状態
- `last_login_at`: セキュリティ監査用の最終ログイン時刻

#### 2.1.2 companies（会社・組織）

**目的**: 複数組織対応のための会社マスタ

```sql
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE UNIQUE INDEX idx_companies_slug ON companies(slug);
```

### 2.2 ファイル管理系

#### 2.2.1 uploaded_files（アップロードファイル）

**目的**: 全ファイルの統一管理とOCR処理状況管理

```sql
CREATE TABLE uploaded_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    filename VARCHAR(255) NOT NULL,
    storage_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(50) NOT NULL DEFAULT 'unassigned'
        CHECK (file_type IN ('inspection_report', 'mill_sheet_list', 
                             'material_inspection_report', 'unassigned')),
    uploaded_at TIMESTAMPTZ DEFAULT now(),
    uploaded_by UUID REFERENCES auth.users(id),
    related_record_id UUID,
    file_size BIGINT,
    mime_type VARCHAR(100),
    
    -- LLM検証関連
    llm_validation_status TEXT 
        CHECK (llm_validation_status IN ('pass', 'fail', 'conditional_pass', 'requires_review')),
    llm_validation_score NUMERIC(3,2) 
        CHECK (llm_validation_score >= 0 AND llm_validation_score <= 1),
    llm_validation_details JSONB,
    
    -- OCR処理関連
    extracted_date DATE,
    ocr_extracted_data JSONB,
    ocr_confidence_score NUMERIC(3,2) 
        CHECK (ocr_confidence_score >= 0 AND ocr_confidence_score <= 1),
    ocr_processing_status TEXT DEFAULT 'pending'
        CHECK (ocr_processing_status IN ('pending', 'processing', 'success', 
                                        'partial', 'failed', 'completed')),
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE INDEX idx_uploaded_files_type ON uploaded_files(file_type);
CREATE INDEX idx_uploaded_files_user ON uploaded_files(uploaded_by);
CREATE INDEX idx_uploaded_files_date ON uploaded_files(uploaded_at);
CREATE INDEX idx_uploaded_files_status ON uploaded_files(ocr_processing_status);
CREATE INDEX idx_uploaded_files_llm_status ON uploaded_files(llm_validation_status);

-- JSONB インデックス（OCR抽出データ用）
CREATE INDEX idx_uploaded_files_ocr_data ON uploaded_files USING GIN (ocr_extracted_data);
```

**JSONB構造例**:
```json
-- ocr_extracted_data
{
  "product_grade": "NM-810FC",
  "container_numbers": ["252296", "252297"],
  "measurements": [
    {"container_no": "252296", "A": 12.87, "B": 1000.0}
  ],
  "confidence_score": 0.85,
  "extraction_timestamp": "2025-01-21T10:30:00Z"
}

-- llm_validation_details
{
  "overall_score": 0.92,
  "validation_details": {
    "dimensional_inspection": {"status": "pass", "confidence": 0.95},
    "ndt_inspection": {"status": "pass", "confidence": 0.88}
  },
  "validation_timestamp": "2025-01-21T10:35:00Z"
}
```

### 2.3 検査データ系

#### 2.3.1 acceptance_inspection_records（受入検査記録）

**目的**: 最終的な検査記録の管理（マスタデータ・OCR抽出データ・システム計算結果の統合）

```sql
CREATE TABLE acceptance_inspection_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- 基本情報（OCR抽出またはマスタ管理）
    product_grade TEXT,
    container_serial_no TEXT,
    quantity INTEGER,
    dimension_drawing_no TEXT,
    assembly_drawing_no TEXT,
    
    -- 検査結果（システム自動判定）
    dimension_result_abnormal BOOLEAN DEFAULT false,
    ndt_result_abnormal BOOLEAN DEFAULT false,
    appearance_result_abnormal BOOLEAN DEFAULT false,
    color_tone_result_abnormal BOOLEAN DEFAULT false,
    
    -- 材質情報・整合性
    shell_manufacturing_no TEXT,
    shell_material_spec TEXT,
    shell_material_consistency BOOLEAN DEFAULT false,
    shell_flange_a_manufacturing_no TEXT,
    shell_flange_a_material_spec TEXT,
    shell_flange_a_material_consistency BOOLEAN DEFAULT false,
    shell_flange_b_manufacturing_no TEXT,
    shell_flange_b_material_spec TEXT,
    shell_flange_b_material_consistency BOOLEAN DEFAULT false,
    cover_ring_manufacturing_no TEXT,
    cover_ring_material_spec TEXT,
    cover_ring_material_consistency BOOLEAN DEFAULT false,
    
    -- ファイル関連
    inspection_report_file_id UUID REFERENCES uploaded_files(id),
    mill_sheet_file_id UUID REFERENCES uploaded_files(id),
    material_report_file_id UUID REFERENCES uploaded_files(id),
    
    -- 承認ワークフロー
    approval_status TEXT DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    approved_by UUID REFERENCES auth.users(id),
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    
    -- メタ情報
    record_title TEXT,
    record_description TEXT,
    inspection_date DATE,
    inspector_name TEXT,
    status TEXT DEFAULT 'draft'
        CHECK (status IN ('draft', 'in_progress', 'completed', 'archived')),
    
    -- OCR・AI処理状況
    ocr_status TEXT DEFAULT 'pending'
        CHECK (ocr_status IN ('pending', 'processing', 'completed', 'failed')),
    ocr_processed_at TIMESTAMPTZ,
    ocr_summary JSONB,
    ai_judgment_result JSONB,
    ai_judgment_timestamp TIMESTAMPTZ,
    overall_pass_fail BOOLEAN,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE INDEX idx_inspection_records_grade ON acceptance_inspection_records(product_grade);
CREATE INDEX idx_inspection_records_status ON acceptance_inspection_records(approval_status);
CREATE INDEX idx_inspection_records_date ON acceptance_inspection_records(created_at);
CREATE INDEX idx_inspection_records_inspector ON acceptance_inspection_records(approved_by);
CREATE INDEX idx_inspection_records_ocr_status ON acceptance_inspection_records(ocr_status);

-- JSONB インデックス
CREATE INDEX idx_inspection_records_ocr_summary ON acceptance_inspection_records USING GIN (ocr_summary);
CREATE INDEX idx_inspection_records_ai_judgment ON acceptance_inspection_records USING GIN (ai_judgment_result);
```

#### 2.3.2 inspection_reports（検査成績表）

**目的**: OCR抽出された検査成績表の生データ保存

```sql
CREATE TABLE inspection_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_grade TEXT,
    file_name TEXT,
    container_serial_no_text TEXT,
    declared_quantity INTEGER,
    dimension_drawing_no TEXT,
    assembly_drawing_no TEXT,
    
    -- 寸法測定データ（JSONB）
    measurements JSONB,
    
    -- 検査結果
    ndt_inspection_result TEXT,
    appearance_inspection_result TEXT,
    color_tone_inspection_result TEXT,
    
    -- OCR処理情報
    ocr_confidence_score NUMERIC(3,2) 
        CHECK (ocr_confidence_score >= 0 AND ocr_confidence_score <= 1),
    ocr_processing_status TEXT 
        CHECK (ocr_processing_status IN ('pending', 'processing', 'completed', 'failed')),
    raw_ocr_text TEXT,
    
    source_file_id UUID REFERENCES uploaded_files(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE INDEX idx_inspection_reports_grade ON inspection_reports(product_grade);
CREATE INDEX idx_inspection_reports_file ON inspection_reports(source_file_id);
CREATE INDEX idx_inspection_reports_status ON inspection_reports(ocr_processing_status);

-- JSONB インデックス（測定データ用）
CREATE INDEX idx_inspection_reports_measurements ON inspection_reports USING GIN (measurements);
```

**measurements JSONB構造例**:
```json
[
  {
    "container_no": "252296",
    "A": 12.87,
    "B": 1000.0,
    "C": 238.74,
    "D": 215.27,
    "E": 7.63,
    "F": 229.98,
    "G": 248.72,
    "H": 215.22,
    "I": 7.63,
    "J": 239.94
  },
  {
    "container_no": "252297",
    "A": null,
    "B": 1000.0,
    "C": 238.74,
    "D": 215.13,
    "E": null,
    "F": 229.98,
    "G": 248.72,
    "H": 215.23,
    "I": null,
    "J": 239.94
  }
]
```

#### 2.3.3 mill_sheet_lists（ミルシート一覧）

**目的**: 各容器の各部材シリアル情報管理

```sql
CREATE TABLE mill_sheet_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    container_no TEXT,
    shell_no TEXT,
    shell_flange_a_no TEXT,
    shell_flange_b_no TEXT,
    cover_ring_no TEXT,
    
    -- OCR処理情報
    ocr_confidence_score NUMERIC(3,2) 
        CHECK (ocr_confidence_score >= 0 AND ocr_confidence_score <= 1),
    ocr_processing_status TEXT 
        CHECK (ocr_processing_status IN ('pending', 'processing', 'completed', 'failed')),
    raw_ocr_text TEXT,
    
    source_file_id UUID REFERENCES uploaded_files(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE INDEX idx_mill_sheet_container ON mill_sheet_lists(container_no);
CREATE INDEX idx_mill_sheet_shell ON mill_sheet_lists(shell_no);
CREATE INDEX idx_mill_sheet_file ON mill_sheet_lists(source_file_id);
```

#### 2.3.4 material_inspection_reports（材料検査成績表）

**目的**: 各部材の材質規格情報管理

```sql
CREATE TABLE material_inspection_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_spec TEXT,
    part_name TEXT,
    manufacturing_no TEXT,
    
    -- 化学成分・機械的性質（JSONB）
    chemical_composition JSONB,
    mechanical_properties JSONB,
    
    -- OCR処理情報
    ocr_confidence_score NUMERIC(3,2) 
        CHECK (ocr_confidence_score >= 0 AND ocr_confidence_score <= 1),
    ocr_processing_status TEXT 
        CHECK (ocr_processing_status IN ('pending', 'processing', 'completed', 'failed')),
    raw_ocr_text TEXT,
    
    source_file_id UUID REFERENCES uploaded_files(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE INDEX idx_material_reports_spec ON material_inspection_reports(product_spec);
CREATE INDEX idx_material_reports_part ON material_inspection_reports(part_name);
CREATE INDEX idx_material_reports_mfg_no ON material_inspection_reports(manufacturing_no);
CREATE INDEX idx_material_reports_file ON material_inspection_reports(source_file_id);

-- JSONB インデックス
CREATE INDEX idx_material_reports_chemical ON material_inspection_reports USING GIN (chemical_composition);
CREATE INDEX idx_material_reports_mechanical ON material_inspection_reports USING GIN (mechanical_properties);
```

### 2.4 マスタデータ系

#### 2.4.1 acceptance_standards（受入規格標準書）

**目的**: 照合・判定基準の管理

```sql
CREATE TABLE acceptance_standards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_grade TEXT NOT NULL UNIQUE,
    
    -- 寸法測定方法（A～J）
    dimension_a_method TEXT,
    dimension_b_method TEXT,
    dimension_c_method TEXT,
    dimension_d_method TEXT,
    dimension_e_method TEXT,
    dimension_f_method TEXT,
    dimension_g_method TEXT,
    dimension_h_method TEXT,
    dimension_i_method TEXT,
    dimension_j_method TEXT,
    
    -- 寸法公差（JSONB）
    dimension_a_tolerance JSONB,  -- {"plus": 0.0, "minus": -0.25}
    dimension_b_tolerance JSONB,
    dimension_c_tolerance JSONB,
    dimension_d_tolerance JSONB,
    dimension_e_tolerance JSONB,
    dimension_f_tolerance JSONB,
    dimension_g_tolerance JSONB,
    dimension_h_tolerance JSONB,
    dimension_i_tolerance JSONB,
    dimension_j_tolerance JSONB,
    
    -- 検査頻度
    dimension_a_frequency TEXT,
    dimension_b_frequency TEXT,
    dimension_c_frequency TEXT,
    dimension_d_frequency TEXT,
    dimension_e_frequency TEXT,
    dimension_f_frequency TEXT,
    dimension_g_frequency TEXT,
    dimension_h_frequency TEXT,
    dimension_i_frequency TEXT,
    dimension_j_frequency TEXT,
    
    -- 寸法範囲（JSONB）
    dimension_a_range JSONB,  -- {"min": 12.75, "max": 13.00}
    dimension_b_range JSONB,
    dimension_c_range JSONB,
    dimension_d_range JSONB,
    dimension_e_range JSONB,
    dimension_f_range JSONB,
    dimension_g_range JSONB,
    dimension_h_range JSONB,
    dimension_i_range JSONB,
    dimension_j_range JSONB,
    
    -- 部品・材質情報
    shell_part_name TEXT,
    shell_standard_material TEXT,
    shell_flange_part_name TEXT,
    shell_flange_standard_material TEXT,
    cover_ring_part_name TEXT,
    cover_ring_standard_material TEXT,
    hex_socket_bolt_part_name TEXT,
    hex_socket_bolt_standard_material TEXT,
    
    -- 図面情報
    standard_dimension_drawing TEXT,
    standard_assembly_drawing TEXT,
    
    -- 管理情報
    is_active BOOLEAN DEFAULT true,
    version INTEGER DEFAULT 1,
    created_by UUID REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    
    -- 項目分類設定（JSONB）
    field_classification JSONB,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE UNIQUE INDEX idx_acceptance_standards_grade ON acceptance_standards(product_grade);
CREATE INDEX idx_acceptance_standards_active ON acceptance_standards(is_active);
CREATE INDEX idx_acceptance_standards_version ON acceptance_standards(version);

-- JSONB インデックス
CREATE INDEX idx_acceptance_standards_classification ON acceptance_standards USING GIN (field_classification);
```

#### 2.4.2 master_data（汎用マスタデータ）

**目的**: カテゴリ別の基本マスタ管理

```sql
CREATE TABLE master_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(100) NOT NULL,
    key VARCHAR(255) NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(category, key)
);

-- インデックス
CREATE INDEX idx_master_data_category ON master_data(category);
CREATE INDEX idx_master_data_key ON master_data(key);
CREATE UNIQUE INDEX idx_master_data_category_key ON master_data(category, key);
```

**カテゴリ例**:
- `standard_grades`: 標準グレード
- `dimension_specs`: 寸法規格
- `dimension_methods`: 測定法
- `inspection_frequencies`: 検査頻度
- `tolerances`: 公差設定
- `drawing_mappings`: 図番号マッピング
- `validation_rules`: 検証ルール

### 2.5 システム管理系

#### 2.5.1 system_config（システム設定）

**目的**: システム全体の設定管理

```sql
CREATE TABLE system_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(100) NOT NULL,
    key VARCHAR(255) NOT NULL,
    value TEXT NOT NULL,
    data_type VARCHAR(20) DEFAULT 'string'
        CHECK (data_type IN ('string', 'number', 'boolean', 'json')),
    description TEXT,
    is_sensitive BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(category, key)
);

-- インデックス
CREATE INDEX idx_system_config_category ON system_config(category);
CREATE INDEX idx_system_config_sensitive ON system_config(is_sensitive);
```

#### 2.5.2 validation_rules（検証ルール）

**目的**: AI検証・データ検証のルール定義

```sql
CREATE TABLE validation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rule_name VARCHAR(255) NOT NULL,
    rule_type VARCHAR(50) NOT NULL
        CHECK (rule_type IN ('dimensional', 'container_number', 'grade_matching', 
                            'tolerance', 'appearance', 'material', 'custom')),
    conditions JSONB NOT NULL,
    actions JSONB NOT NULL,
    is_active BOOLEAN DEFAULT true,
    priority INTEGER DEFAULT 1,
    description TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- インデックス
CREATE INDEX idx_validation_rules_type ON validation_rules(rule_type);
CREATE INDEX idx_validation_rules_active ON validation_rules(is_active);
CREATE INDEX idx_validation_rules_priority ON validation_rules(priority);

-- JSONB インデックス
CREATE INDEX idx_validation_rules_conditions ON validation_rules USING GIN (conditions);
CREATE INDEX idx_validation_rules_actions ON validation_rules USING GIN (actions);
```

#### 2.5.3 audit_logs（監査ログ）

**目的**: 全操作の追跡可能な監査証跡

```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- インデックス
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_table ON audit_logs(table_name);
CREATE INDEX idx_audit_logs_date ON audit_logs(created_at);
CREATE INDEX idx_audit_logs_record ON audit_logs(record_id);

-- JSONB インデックス
CREATE INDEX idx_audit_logs_old_values ON audit_logs USING GIN (old_values);
CREATE INDEX idx_audit_logs_new_values ON audit_logs USING GIN (new_values);

-- パーティショニング（月別）
CREATE TABLE audit_logs_y2025m01 PARTITION OF audit_logs 
FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
```

---

## 3. インデックス設計

### 3.1 パフォーマンス最適化戦略

#### 3.1.1 B-Tree インデックス
```sql
-- 頻繁な検索条件
CREATE INDEX idx_user_profiles_email ON user_profiles(email);
CREATE INDEX idx_uploaded_files_type_status ON uploaded_files(file_type, ocr_processing_status);
CREATE INDEX idx_inspection_records_grade_status ON acceptance_inspection_records(product_grade, approval_status);

-- 複合インデックス（検索パターン最適化）
CREATE INDEX idx_inspection_records_date_status ON acceptance_inspection_records(created_at DESC, approval_status);
CREATE INDEX idx_uploaded_files_user_date ON uploaded_files(uploaded_by, uploaded_at DESC);
```

#### 3.1.2 GIN インデックス（JSONB用）
```sql
-- 全文検索対応
CREATE INDEX idx_uploaded_files_ocr_data_gin ON uploaded_files USING GIN (ocr_extracted_data);
CREATE INDEX idx_inspection_reports_measurements_gin ON inspection_reports USING GIN (measurements);
CREATE INDEX idx_acceptance_standards_classification_gin ON acceptance_standards USING GIN (field_classification);

-- 部分インデックス（特定条件のみ）
CREATE INDEX idx_uploaded_files_ocr_data_grade ON uploaded_files USING GIN ((ocr_extracted_data->'product_grade'));
CREATE INDEX idx_inspection_reports_measurements_container ON inspection_reports USING GIN ((measurements->0->'container_no'));
```

#### 3.1.3 部分インデックス
```sql
-- アクティブなレコードのみ
CREATE INDEX idx_user_profiles_active_email ON user_profiles(email) WHERE is_active = true;
CREATE INDEX idx_acceptance_standards_active_grade ON acceptance_standards(product_grade) WHERE is_active = true;

-- 処理中のファイルのみ
CREATE INDEX idx_uploaded_files_processing ON uploaded_files(uploaded_at) 
WHERE ocr_processing_status IN ('pending', 'processing');
```

### 3.2 インデックス保守

#### 3.2.1 定期メンテナンス
```sql
-- インデックス統計更新（週次）
ANALYZE user_profiles;
ANALYZE uploaded_files;
ANALYZE acceptance_inspection_records;

-- インデックス再構築（月次）
REINDEX INDEX CONCURRENTLY idx_uploaded_files_ocr_data_gin;
REINDEX INDEX CONCURRENTLY idx_inspection_reports_measurements_gin;
```

---

## 4. 制約設計

### 4.1 データ整合性制約

#### 4.1.1 チェック制約
```sql
-- 列挙値制約
ALTER TABLE user_profiles 
ADD CONSTRAINT chk_user_role 
CHECK (role IN ('admin', 'inspector', 'operator', 'viewer'));

ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_file_type 
CHECK (file_type IN ('inspection_report', 'mill_sheet_list', 'material_inspection_report', 'unassigned'));

-- 数値範囲制約
ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_confidence_score 
CHECK (ocr_confidence_score >= 0 AND ocr_confidence_score <= 1);

ALTER TABLE uploaded_files 
ADD CONSTRAINT chk_file_size 
CHECK (file_size > 0 AND file_size <= 52428800); -- 50MB

-- 日付制約
ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT chk_inspection_date 
CHECK (inspection_date <= CURRENT_DATE);

ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT chk_approved_date 
CHECK (approved_at >= created_at);
```

#### 4.1.2 外部キー制約
```sql
-- カスケード削除
ALTER TABLE user_profiles 
ADD CONSTRAINT fk_user_profiles_user 
FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- 制限削除（参照されている場合は削除不可）
ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT fk_records_inspection_file 
FOREIGN KEY (inspection_report_file_id) REFERENCES uploaded_files(id) ON DELETE RESTRICT;

-- NULL設定（参照先削除時にNULLに設定）
ALTER TABLE acceptance_inspection_records 
ADD CONSTRAINT fk_records_approved_by 
FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
```

#### 4.1.3 一意制約
```sql
-- 複合一意制約
ALTER TABLE master_data 
ADD CONSTRAINT uk_master_data_category_key 
UNIQUE (category, key);

-- 条件付き一意制約（部分一意制約）
CREATE UNIQUE INDEX uk_acceptance_standards_active_grade 
ON acceptance_standards(product_grade) 
WHERE is_active = true;
```

### 4.2 ビジネスルール制約

#### 4.2.1 トリガー制約
```sql
-- 更新日時自動設定
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_user_profiles_updated_at 
BEFORE UPDATE ON user_profiles 
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 承認時の整合性チェック
CREATE OR REPLACE FUNCTION check_approval_consistency()
RETURNS TRIGGER AS $$
BEGIN
    -- 承認時は承認者と承認日時が必須
    IF NEW.approval_status = 'approved' THEN
        IF NEW.approved_by IS NULL OR NEW.approved_at IS NULL THEN
            RAISE EXCEPTION '承認時は承認者と承認日時が必要です';
        END IF;
    END IF;
    
    -- 差し戻し時は理由が必須
    IF NEW.approval_status = 'rejected' THEN
        IF NEW.rejection_reason IS NULL OR LENGTH(TRIM(NEW.rejection_reason)) = 0 THEN
            RAISE EXCEPTION '差し戻し時は理由が必要です';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER check_inspection_record_approval 
BEFORE UPDATE ON acceptance_inspection_records 
FOR EACH ROW EXECUTE FUNCTION check_approval_consistency();
```

---

## 5. セキュリティ設計

### 5.1 Row Level Security (RLS)

#### 5.1.1 ユーザープロファイル
```sql
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- 自分のプロファイルのみ参照可能
CREATE POLICY "Users can view own profile" ON user_profiles
FOR SELECT USING (auth.uid() = user_id);

-- 自分のプロファイルのみ更新可能
CREATE POLICY "Users can update own profile" ON user_profiles
FOR UPDATE USING (auth.uid() = user_id);

-- 管理者は全てのプロファイルを管理可能
CREATE POLICY "Admins can manage all profiles" ON user_profiles
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_id = auth.uid() 
        AND role = 'admin'
    )
);
```

#### 5.1.2 ファイル管理
```sql
ALTER TABLE uploaded_files ENABLE ROW LEVEL SECURITY;

-- アップロードユーザーと権限者のみアクセス可能
CREATE POLICY "File access by uploader and authorized users" ON uploaded_files
FOR SELECT USING (
    uploaded_by = auth.uid() 
    OR EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_id = auth.uid() 
        AND role IN ('admin', 'inspector', 'operator')
    )
);

-- ファイルアップロード権限チェック
CREATE POLICY "File upload permission check" ON uploaded_files
FOR INSERT WITH CHECK (
    uploaded_by = auth.uid() 
    AND EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_id = auth.uid() 
        AND role IN ('admin', 'inspector', 'operator')
    )
);
```

#### 5.1.3 検査記録
```sql
ALTER TABLE acceptance_inspection_records ENABLE ROW LEVEL SECURITY;

-- 権限に応じたアクセス制御
CREATE POLICY "Inspection record access by role" ON acceptance_inspection_records
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM user_profiles up
        WHERE up.user_id = auth.uid()
        AND (
            up.role = 'admin' OR
            (up.role = 'inspector' AND up.department = (
                SELECT up2.department FROM user_profiles up2 
                WHERE up2.user_id = (
                    SELECT uploaded_by FROM uploaded_files 
                    WHERE id = acceptance_inspection_records.inspection_report_file_id
                )
            )) OR
            up.role IN ('operator', 'viewer')
        )
    )
);

-- 承認権限チェック
CREATE POLICY "Inspection record approval permission" ON acceptance_inspection_records
FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_id = auth.uid() 
        AND role IN ('admin', 'inspector')
    )
) WITH CHECK (
    -- 承認状態変更時の追加チェック
    CASE 
        WHEN OLD.approval_status != NEW.approval_status THEN
            EXISTS (
                SELECT 1 FROM user_profiles 
                WHERE user_id = auth.uid() 
                AND role IN ('admin', 'inspector')
            )
        ELSE true
    END
);
```

#### 5.1.4 監査ログ
```sql
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- 管理者のみアクセス可能
CREATE POLICY "Audit logs admin only" ON audit_logs
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM user_profiles 
        WHERE user_id = auth.uid() 
        AND role = 'admin'
    )
);

-- システムのみ挿入可能（通常のユーザーは直接挿入不可）
CREATE POLICY "Audit logs system insert only" ON audit_logs
FOR INSERT WITH CHECK (false);
```

### 5.2 データマスキング

#### 5.2.1 機密情報のマスキング関数
```sql
-- 個人情報マスキング関数
CREATE OR REPLACE FUNCTION mask_personal_info(
    input_text TEXT,
    user_role TEXT
) RETURNS TEXT AS $$
BEGIN
    CASE user_role
        WHEN 'admin' THEN
            RETURN input_text;  -- 管理者は全て表示
        WHEN 'inspector' THEN
            RETURN input_text;  -- 検査員も全て表示
        ELSE
            -- その他は部分マスキング
            RETURN LEFT(input_text, 2) || '***' || RIGHT(input_text, 2);
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ビューでマスキング適用
CREATE VIEW user_profiles_masked AS
SELECT 
    id,
    user_id,
    mask_personal_info(email, (
        SELECT role FROM user_profiles up2 
        WHERE up2.user_id = auth.uid()
    )) as email,
    display_name,
    role,
    department,
    is_active,
    last_login_at,
    created_at,
    updated_at
FROM user_profiles;
```

### 5.3 暗号化

#### 5.3.1 アプリケーションレベル暗号化
```sql
-- 暗号化関数（pgcrypto拡張使用）
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 機密データ暗号化テーブル例
CREATE TABLE encrypted_sensitive_data (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    encrypted_data BYTEA,  -- 暗号化されたデータ
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 暗号化挿入関数
CREATE OR REPLACE FUNCTION insert_encrypted_data(
    p_user_id UUID,
    p_sensitive_data TEXT,
    p_encryption_key TEXT
) RETURNS UUID AS $$
DECLARE
    new_id UUID;
BEGIN
    INSERT INTO encrypted_sensitive_data (user_id, encrypted_data)
    VALUES (
        p_user_id,
        pgp_sym_encrypt(p_sensitive_data, p_encryption_key)
    )
    RETURNING id INTO new_id;
    
    RETURN new_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## 6. パフォーマンス設計

### 6.1 クエリ最適化

#### 6.1.1 よく使用されるクエリの最適化
```sql
-- 検査記録一覧取得（ページネーション付き）
CREATE INDEX idx_inspection_records_list 
ON acceptance_inspection_records(created_at DESC, approval_status, product_grade);

-- ファイル検索最適化
CREATE INDEX idx_uploaded_files_search 
ON uploaded_files(file_type, ocr_processing_status, uploaded_at DESC);

-- ユーザー別ファイル一覧
CREATE INDEX idx_uploaded_files_user_type 
ON uploaded_files(uploaded_by, file_type, uploaded_at DESC);
```

#### 6.1.2 マテリアライズドビュー
```sql
-- 検査記録サマリー（集計データ）
CREATE MATERIALIZED VIEW inspection_records_summary AS
SELECT 
    DATE_TRUNC('day', created_at) as inspection_date,
    product_grade,
    approval_status,
    COUNT(*) as record_count,
    COUNT(*) FILTER (WHERE overall_pass_fail = true) as pass_count,
    COUNT(*) FILTER (WHERE overall_pass_fail = false) as fail_count,
    AVG(CASE WHEN ai_judgment_result->>'overall_score' IS NOT NULL 
        THEN (ai_judgment_result->>'overall_score')::numeric 
        ELSE NULL END) as avg_score
FROM acceptance_inspection_records
WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY DATE_TRUNC('day', created_at), product_grade, approval_status;

CREATE UNIQUE INDEX idx_inspection_summary_pk 
ON inspection_records_summary(inspection_date, product_grade, approval_status);

-- 定期更新（日次）
CREATE OR REPLACE FUNCTION refresh_inspection_summary()
RETURNS void AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY inspection_records_summary;
END;
$$ LANGUAGE plpgsql;
```

### 6.2 パーティショニング

#### 6.2.1 監査ログのパーティショニング
```sql
-- 親テーブル
CREATE TABLE audit_logs_partitioned (
    id UUID DEFAULT gen_random_uuid(),
    user_id UUID,
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- 月別パーティション作成関数
CREATE OR REPLACE FUNCTION create_audit_log_partition(
    start_date DATE,
    end_date DATE
) RETURNS void AS $$
DECLARE
    partition_name TEXT;
BEGIN
    partition_name := 'audit_logs_' || TO_CHAR(start_date, 'YYYY_MM');
    
    EXECUTE format('
        CREATE TABLE %I PARTITION OF audit_logs_partitioned
        FOR VALUES FROM (%L) TO (%L)',
        partition_name, start_date, end_date);
        
    EXECUTE format('
        CREATE INDEX %I ON %I(user_id, created_at)',
        partition_name || '_user_date_idx', partition_name);
END;
$$ LANGUAGE plpgsql;

-- 自動パーティション作成（月次実行）
SELECT create_audit_log_partition('2025-01-01', '2025-02-01');
SELECT create_audit_log_partition('2025-02-01', '2025-03-01');
```

### 6.3 接続プール設定

#### 6.3.1 Supabase設定最適化
```javascript
// supabase-js クライアント設定
const supabaseConfig = {
  db: {
    schema: 'public',
  },
  auth: {
    autoRefreshToken: true,
    persistSession: true,
  },
  global: {
    headers: {
      'x-application-name': 'transfer-grade-system',
    },
  },
  // 接続プール設定
  pooler: {
    mode: 'transaction',  // トランザクションモード
    default_pool_size: 20,
    max_client_conn: 100,
  }
};
```

---

## 7. バックアップ・復旧設計

### 7.1 バックアップ戦略

#### 7.1.1 自動バックアップ設定
```sql
-- Point-in-Time Recovery設定
-- Supabaseで自動設定されるが、確認用クエリ

-- WALアーカイブ状況確認
SELECT 
    name,
    setting,
    context,
    short_desc
FROM pg_settings 
WHERE name IN ('archive_mode', 'archive_command', 'wal_level');

-- バックアップ履歴確認
SELECT 
    pg_backup_start_time() as backup_start,
    pg_current_wal_lsn() as current_wal_lsn;
```

#### 7.1.2 論理バックアップ
```bash
# 定期的な論理バックアップ（週次）
pg_dump \
  --host=db.xxx.supabase.co \
  --port=5432 \
  --username=postgres \
  --dbname=postgres \
  --format=custom \
  --compress=9 \
  --verbose \
  --file=transfer_grade_backup_$(date +%Y%m%d).dump

# 特定テーブルのバックアップ
pg_dump \
  --host=db.xxx.supabase.co \
  --port=5432 \
  --username=postgres \
  --dbname=postgres \
  --table=acceptance_inspection_records \
  --table=uploaded_files \
  --format=custom \
  --file=critical_tables_backup_$(date +%Y%m%d).dump
```

### 7.2 復旧手順

#### 7.2.1 Point-in-Time Recovery
```sql
-- 特定時点への復旧（Supabase管理画面から実行）
-- 1. 復旧対象時刻の特定
-- 2. 新しいデータベースインスタンスの作成
-- 3. 指定時刻までのWALログ適用
-- 4. アプリケーションの接続先変更

-- 復旧後の整合性確認
SELECT 
    schemaname,
    tablename,
    n_tup_ins,
    n_tup_upd,
    n_tup_del
FROM pg_stat_user_tables
ORDER BY schemaname, tablename;
```

#### 7.2.2 論理復旧
```bash
# 論理バックアップからの復旧
pg_restore \
  --host=db.xxx.supabase.co \
  --port=5432 \
  --username=postgres \
  --dbname=postgres \
  --clean \
  --if-exists \
  --verbose \
  transfer_grade_backup_20250121.dump

# 特定テーブルのみ復旧
pg_restore \
  --host=db.xxx.supabase.co \
  --port=5432 \
  --username=postgres \
  --dbname=postgres \
  --table=acceptance_inspection_records \
  --verbose \
  critical_tables_backup_20250121.dump
```

### 7.3 災害復旧計画

#### 7.3.1 復旧優先度
1. **最優先（RTO: 1時間）**:
   - user_profiles（認証情報）
   - system_config（システム設定）
   
2. **高優先度（RTO: 4時間）**:
   - acceptance_inspection_records（検査記録）
   - uploaded_files（ファイル情報）
   - acceptance_standards（マスタデータ）
   
3. **中優先度（RTO: 24時間）**:
   - inspection_reports（OCR結果）
   - mill_sheet_lists（ミルシート）
   - material_inspection_reports（材料検査）
   
4. **低優先度（RTO: 72時間）**:
   - audit_logs（監査ログ）
   - validation_rules（検証ルール）

#### 7.3.2 復旧手順書
```markdown
## 災害復旧手順

### Phase 1: 緊急復旧（1時間以内）
1. Supabaseプロジェクトの状態確認
2. 認証システムの復旧確認
3. 基本的なユーザーアクセスの確認

### Phase 2: 基本機能復旧（4時間以内）
1. データベース接続の確認
2. 重要テーブルのデータ整合性確認
3. ファイルストレージの接続確認
4. 基本的な CRUD 操作の確認

### Phase 3: 全機能復旧（24時間以内）
1. OCR・AI機能の動作確認
2. バッチ処理の動作確認
3. 監査ログ機能の確認
4. パフォーマンステストの実施

### Phase 4: 検証・正常化（72時間以内）
1. 全機能の詳細テスト
2. データ整合性の完全確認
3. 監視システムの正常化
4. ユーザーへの復旧完了通知
```

---

## 付録

### A. データベース設定パラメータ

```sql
-- Supabase推奨設定確認
SELECT name, setting, unit, context 
FROM pg_settings 
WHERE name IN (
    'shared_buffers',
    'effective_cache_size', 
    'maintenance_work_mem',
    'checkpoint_completion_target',
    'wal_buffers',
    'default_statistics_target',
    'random_page_cost',
    'effective_io_concurrency'
);
```

### B. 監視クエリ

```sql
-- 長時間実行クエリの監視
SELECT 
    pid,
    now() - pg_stat_activity.query_start AS duration,
    query,
    state
FROM pg_stat_activity
WHERE (now() - pg_stat_activity.query_start) > interval '5 minutes'
AND state = 'active';

-- テーブルサイズ監視
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
    pg_stat_user_tables.n_tup_ins,
    pg_stat_user_tables.n_tup_upd,
    pg_stat_user_tables.n_tup_del
FROM pg_tables
LEFT JOIN pg_stat_user_tables ON pg_tables.tablename = pg_stat_user_tables.relname
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- インデックス使用状況監視
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_tup_read,
    idx_tup_fetch,
    pg_size_pretty(pg_relation_size(indexname::regclass)) as index_size
FROM pg_stat_user_indexes
ORDER BY idx_tup_read DESC;
```

---

**文書管理**
- **作成者**: データベース設計チーム  
- **レビュー日**: 2025年1月21日  
- **承認者**: システムアーキテクト  
- **次回レビュー予定**: 2025年4月21日














