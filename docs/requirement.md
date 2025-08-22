# 受入れ検査自動化システム 要件定義書（更新版）

## 1. 概要

### 1.1. はじめに
本要件定義書は、受入れ検査プロセスにおける「受入れ検査記録表」へのデータ入力および照合、合否判定を自動化するシステムの開発に向けた機能要件および非機能要件を定義するものです。AI-OCR（Google Gemini 2.0 Vision API）とLLM（大規模言語モデル）の活用により、手作業による入力・確認作業の負荷軽減、人的ミスの削減、および検査精度の向上を実現します。

### 1.2. 目的
- 紙媒体またはPDF形式の検査関連文書からのデータ抽出・構造化の自動化
- 複数の文書間でのデータ照合・検証プロセスの自動化  
- 受入れ検査記録表への結果自動反映および合否判定
- 検査プロセスの標準化と効率化
- マスタデータ管理機能によるシステム運用の柔軟性確保
- 承認ワークフローによる品質管理の強化

### 1.3. 適用範囲
    本システムは、以下の文書を用いた受入れ検査プロセスに適用されます。
- **受入れ検査記録表**（システムが提供し、データベースに蓄積される）
- **検査成績表**（ユーザーがアップロードする）
- **ミルシート一覧**（ユーザーがアップロードする）
- **材料検査成績表**（ユーザーがアップロードする）

## 2. 機能要件

### 2.1. ユーザー認証・権限管理

#### RF001: ユーザー認証機能
- Supabase Authを使用したメール/パスワード認証
- サインアップ/サインイン機能
- 認証状態管理（Context API）

#### RF002: ロールベースアクセス制御（RBAC）
- 4段階権限（admin/inspector/operator/viewer）
- 権限に応じた機能制限
- ユーザープロファイル管理

### 2.2. 文書アップロードと分類

#### RF003: 文書アップロード機能
- PDF・PNG画像形式の「検査成績表」「ミルシート一覧」「材料検査成績表」をシステムにアップロードできること
- ドラッグ&ドロップ対応UI
- 複数のファイルをまとめてアップロードできること（バッチアップロード）
- リアルタイム進捗表示
- Supabase Storageとの統合

#### RF004: 文書種別選択機能
- ファイルをアップロードする際に、ユーザーが当該ファイルが「検査成績表」「ミルシート一覧」「材料検査成績表」のいずれであるかを指定できること
- ファイル名からの日付自動抽出機能

### 2.3. AI-OCRによるデータ抽出

#### RF005: Google Gemini 2.0 Vision API統合
アップロードされた各文書（検査成績表、ミルシート一覧、材料検査成績表）から、以下の必須項目をAI-OCRにより高精度で抽出できること

**検査成績表から抽出される項目:**
- グレード（規格）
- 容器番号（複数行対応）
- 数量（本数）
- 寸法測定箇所指定図番号
- 組立・部品図番号
- 寸法測定データ（A-J項目、容器番号別）
- 非破壊検査結果
- 外観検査結果
- 色調検査結果
- 品名、材質、発行日

**ミルシート一覧から抽出される項目:**
- 容器No (Certificate No.)
- 各部品の種別（SHELL, SHELL FRANGE-A, SHELL FRANGE-B, COVER RING など）

**材料検査成績表から抽出される項目:**
- 材質（Product規格）
- 製造番号
- 化学成分情報
- 機械的性質

#### RF006: OCR結果の品質管理
- 抽出の信頼度を数値で表示できること
- OCR処理状況の管理（pending/processing/completed/failed）
- 抽出されたデータが誤っている場合、ユーザーが手動で修正できるインターフェースを提供すること

### 2.4. LLMによるデータ検証

#### RF007: Google Gemini 2.0 LLM統合
抽出されたデータに基づき、以下の6項目の詳細検証を自動で行う：
1. 寸法測定結果の検証
2. 非破壊検査結果の検証
3. 外観検査結果の検証
4. 色調検査結果の検証
5. 容器番号の検証
6. 規格準拠性の検証

#### RF008: 合否判定機能
- 4段階判定（pass/fail/conditional_pass/requires_review）
- 信頼度スコア計算
- 推奨事項・重要問題の抽出
- 検証結果の詳細レポート生成

### 2.5. 検査記録管理

#### RF009: 新規検査開始ウィザード
- 3ステップワークフロー（アップロード→確認→作成）
- ファイルからの自動データ抽出
- リアルタイム処理進捗表示

#### RF010: 検査記録CRUD機能
- 検査記録の作成・読取・更新・削除
- 検査記録一覧・検索・フィルタリング
- 詳細表示・編集機能
- 総合合否判定の自動計算

#### RF011: 承認ワークフロー
- 承認・差し戻し機能
- 承認状態管理（pending/approved/rejected）
- 承認履歴の記録

### 2.6. マスタデータ管理

#### RF012: マスタデータ管理機能
- カテゴリ別データ管理（標準グレード、寸法規格、測定法等）
- マスタデータCRUD API
- 重複チェック・バリデーション機能
- 完全なマスタデータ管理UI（検索・フィルタ・CRUD操作）

#### RF013: 受入規格標準書管理
- 製品グレード別の標準仕様管理
- 寸法測定の共通情報（測定法、公差、頻度、範囲）
- 部品ごとの材質情報管理
- 図面番号情報管理
- 項目分類設定（comparison/transfer/manual）

### 2.7. 高度な検証・処理機能

#### RF014: 寸法測定値の詳細検証
- 公差計算・工程能力指数・偏差分析
- 測定値の統計分析

#### RF015: 容器番号検証
- フォーマット・シーケンス・重複・欠番検出
- 範囲指定から個別番号への展開ロジック

### 2.8. 管理・監査機能

#### RF016: 監査ログ機能
- 全操作の追跡・記録
- 監査ログの表示・CSV出力
- セキュリティ関連イベントの監視

#### RF017: システム設定管理
- システム設定の管理（一般設定、AI設定等）
- 検証ルール管理
- システム状態監視

### 2.9. ユーザーインターフェース (UI)

#### RF018: ダッシュボード
- 統計表示（処理数、合格/不合格数）
- 統合ファイルアップロード機能
- AI-OCR・LLM検証機能統合
- 新規検査開始・履歴検索統合
- システム状態監視・クイックアクション

#### RF019: データ修正・再検証機能
- 抽出データの手動修正UI（InspectionDataEditor）
- 修正後の自動LLM再検証
- 検証結果の視覚的表示（ValidationResultsDisplay）

## 3. 非機能要件

### 3.1. 性能要件

#### NFR001: 処理時間
標準的な1セットの検査文書（成績表1枚、ミルシート一覧1枚、材料検査成績表3枚程度）のアップロードから最終合否判定までの自動処理が5分以内に完了すること

#### NFR002: OCR精度
- AI-OCRの文字認識精度が95%以上であること
- 特に重要項目（グレード、容器番号、数量、材質、寸法実測値など）については98%以上を目指すこと

### 3.2. セキュリティ要件

#### NFR003: アクセス制御
- RBAC（Role-Based Access Control）による4段階権限制御
- セキュリティミドルウェア（認証・認可・レート制限）
- 入力検証・サニタイゼーション

#### NFR004: データ保護
- データベースに格納される機密性の高いデータは暗号化して保存すること
- アップロードされるファイルは安全なストレージ（Supabase Storage）に保存し、不正アクセスから保護すること

#### NFR005: 監査証跡
全てのユーザー操作（ログイン、データ変更、承認など）およびシステム処理（ファイルアップロード、OCR抽出、検証結果、合否判定）の履歴を詳細にログとして記録し、追跡可能であること

### 3.3. 可用性・信頼性要件

#### NFR006: システム稼働時間
システムの稼働率が99.5%以上であること

#### NFR007: エラー回復
システムエラー発生時には、可能な限り自動で復旧し、処理が中断された場合でもデータの整合性が保たれること

### 3.4. 運用・保守性要件

#### NFR008: ログ機能
システムの稼働状況、エラー情報、各AI処理の実行結果（OCR抽出結果、LLM判定結果など）を詳細に記録するログ機能を提供すること

#### NFR009: 容易なデプロイ・アップデート
Next.jsの特性を活かし、容易にデプロイおよびアップデートが可能であること

### 3.5. 拡張性・柔軟性要件

#### NFR010: 新規文書フォーマットへの対応
新たな検査文書フォーマットや項目が追加された場合でも、マスタデータの設定変更で対応できる設計とすること

#### NFR011: API連携
将来的に外部システム（例: ERPシステム、生産管理システム）と連携可能なAPIインターフェースを提供できる拡張性を持つこと

## 4. 技術スタック

### 4.1. フロントエンド
- **Next.js 15** - React フレームワーク
- **React** - UI ライブラリ
- **TypeScript** - 型付き JavaScript
- **Tailwind CSS** - ユーティリティファースト CSS フレームワーク
- **shadcn/ui** - UI コンポーネントライブラリ
- **Radix UI** - アクセシブルなヘッドレス UI コンポーネント
- **Lucide React** - アイコンライブラリ

### 4.2. バックエンド
- **Next.js (API Routes)** - サーバーサイド処理
- **Supabase (PostgreSQL)** - データベース
- **Supabase Auth** - 認証システム
- **Supabase Storage** - ファイルストレージ

### 4.3. AI・機械学習
- **Google Gemini 2.0 Flash** - LLM（大規模言語モデル）
- **Google Gemini 2.0 Vision API** - AI-OCR（光学文字認識）

### 4.4. 開発・運用ツール
- **ESLint** - コード品質管理
- **TypeScript** - 型安全性確保
- **Vercel** - デプロイメントプラットフォーム（推奨）

## 5. データベーススキーマ

### 5.1. acceptance_inspection_records (受入検査記録表)
システムが提供する「受入検査記録表」のデータを格納します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, ユニーク, 自動生成 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| product_grade | VARCHAR(100) | 製品グレード |
| container_serial_no | VARCHAR(50) | 容器シリアル番号 |
| quantity | INTEGER | 数量 |
| dimension_drawing_no | VARCHAR(100) | 寸法測定箇所指定図番号 |
| assembly_drawing_no | VARCHAR(100) | 組立・部品図番号 |
| dimension_result_abnormal | BOOLEAN | 容器寸法測定結果異常(無/有) |
| ndt_result_abnormal | BOOLEAN | 非破壊検査結果異常(無/有) |
| appearance_result_abnormal | BOOLEAN | 外観検査結果異常(無/有) |
| color_tone_result_abnormal | BOOLEAN | 色調検査結果異常(無/有) |
| shell_manufacturing_no | VARCHAR(100) | シェル: 製造番号 or 作業番号 |
| shell_material_spec | VARCHAR(100) | シェル: 材質 (規格、種類・質別) |
| shell_material_consistency | BOOLEAN | シェル: 整合確認 (有・無) |
| shell_flange_a_manufacturing_no | VARCHAR(100) | シェルフランジA: 製造番号 or 作業番号 |
| shell_flange_a_material_spec | VARCHAR(100) | シェルフランジA: 材質 |
| shell_flange_a_material_consistency | BOOLEAN | シェルフランジA: 整合確認 |
| shell_flange_b_manufacturing_no | VARCHAR(100) | シェルフランジB: 製造番号 or 作業番号 |
| shell_flange_b_material_spec | VARCHAR(100) | シェルフランジB: 材質 |
| shell_flange_b_material_consistency | BOOLEAN | シェルフランジB: 整合確認 |
| cover_ring_manufacturing_no | VARCHAR(100) | カバーリング: 製造番号 or 作業番号 |
| cover_ring_material_spec | VARCHAR(100) | カバーリング: 材質 |
| cover_ring_material_consistency | BOOLEAN | カバーリング: 整合確認 |
| inspection_report_file_id | UUID | 外部キー, uploaded_filesテーブル参照 |
| mill_sheet_file_id | UUID | 外部キー, uploaded_filesテーブル参照 |
| material_report_file_id | UUID | 外部キー, uploaded_filesテーブル参照 |
| approval_status | VARCHAR(20) | 承認状態 ('pending', 'approved', 'rejected') |
| approved_by | UUID | 承認者のユーザーID |
| approved_at | TIMESTAMP WITH TIME ZONE | 承認日時 |
| rejection_reason | TEXT | 差し戻し理由 |

### 5.2. inspection_reports (検査成績表)
OCRで抽出された検査成績表のデータを格納します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, ユニーク, 自動生成 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| product_grade | VARCHAR(100) | グレード(製品名) |
| file_name | VARCHAR(255) | ファイル名 |
| container_serial_no_text | TEXT | 容器番号 (OCR読み取りそのまま) |
| declared_quantity | INTEGER | 本数 (申告値) |
| dimension_drawing_no | VARCHAR(100) | 寸法測定箇所指定図番号 |
| assembly_drawing_no | VARCHAR(100) | 組立・部品図番号 |
| measurements | JSONB | 測定データ配列 |
| ndt_inspection_result | TEXT | 非破壊検査結果 (テキスト) |
| appearance_inspection_result | TEXT | 外観検査結果 (テキスト) |
| color_tone_inspection_result | TEXT | 色調検査結果 (テキスト) |
| ocr_confidence_score | FLOAT | OCR信頼度スコア |
| ocr_processing_status | VARCHAR(20) | OCR処理状況 |
| raw_ocr_text | TEXT | OCR抽出生テキスト |
| source_file_id | UUID | 外部キー, uploaded_filesテーブル参照 |

### 5.3. mill_sheet_lists (ミルシート一覧表)
OCRで抽出されたミルシート一覧のデータを格納します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, ユニーク, 自動生成 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| container_no | VARCHAR(100) | 容器 No. |
| shell_no | VARCHAR(100) | SHELL の No. |
| shell_flange_a_no | VARCHAR(100) | SHELL FRANGE-A の No. |
| shell_flange_b_no | VARCHAR(100) | SHELL FRANGE-B の No. |
| cover_ring_no | VARCHAR(100) | COVER RING の No. |
| ocr_confidence_score | FLOAT | OCR信頼度スコア |
| ocr_processing_status | VARCHAR(20) | OCR処理状況 |
| raw_ocr_text | TEXT | OCR抽出生テキスト |
| source_file_id | UUID | 外部キー, uploaded_filesテーブル参照 |

### 5.4. material_inspection_reports (材料検査成績表)
OCRで抽出された材料検査成績表のデータを格納します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, ユニーク, 自動生成 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| product_spec | VARCHAR(100) | Product の規格 |
| part_name | VARCHAR(100) | 部品名 |
| manufacturing_no | VARCHAR(100) | 製造番号 |
| chemical_composition | JSONB | 化学成分情報 |
| mechanical_properties | JSONB | 機械的性質 |
| ocr_confidence_score | FLOAT | OCR信頼度スコア |
| ocr_processing_status | VARCHAR(20) | OCR処理状況 |
| raw_ocr_text | TEXT | OCR抽出生テキスト |
| source_file_id | UUID | 外部キー, uploaded_filesテーブル参照 |

### 5.5. acceptance_standards (受入規格標準書)
製品グレード別の受入基準を管理します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, ユニーク, 自動生成 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| product_grade | VARCHAR(100) | NOT NULL, グレード名 (製品名) |
| dimension_a_method～dimension_j_method | VARCHAR(100) | 各寸法測定法 |
| dimension_a_tolerance～dimension_j_tolerance | JSONB | 各公差情報 |
| dimension_a_frequency～dimension_j_frequency | VARCHAR(100) | 各検査頻度 |
| dimension_a_range～dimension_j_range | JSONB | 各寸法範囲情報 |
| shell_part_name | VARCHAR(100) | シェル部品名 |
| shell_standard_material | VARCHAR(100) | シェル標準材質 |
| shell_flange_part_name | VARCHAR(100) | シェルフランジ部品名 |
| shell_flange_standard_material | VARCHAR(100) | シェルフランジ標準材質 |
| cover_ring_part_name | VARCHAR(100) | カバーリング部品名 |
| cover_ring_standard_material | VARCHAR(100) | カバーリング標準材質 |
| hex_socket_bolt_part_name | VARCHAR(100) | 六角穴付ボルト部品名 |
| hex_socket_bolt_standard_material | VARCHAR(100) | 六角穴付ボルト標準材質 |
| standard_dimension_drawing | VARCHAR(100) | 寸法測定箇所指定図 (標準) |
| standard_assembly_drawing | VARCHAR(100) | 組立・部品図番号 (標準) |
| is_active | BOOLEAN | NOT NULL, DEFAULT true |
| version | INTEGER | DEFAULT 1 |
| created_by | UUID | 外部キー, user_profilesテーブル参照 |
| updated_by | UUID | 外部キー, user_profilesテーブル参照 |

### 5.6. uploaded_files (アップロードファイル)
    アップロードされた元文書のメタデータを格納します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, ユニーク, 自動生成 |
| filename | VARCHAR(255) | NOT NULL, 元のファイル名 |
| storage_path | VARCHAR(255) | NOT NULL, ファイルのストレージパス |
| file_type | VARCHAR(50) | NOT NULL, inspection_report, mill_sheet_list, material_inspection_report |
| mime_type | VARCHAR(100) | MIMEタイプ |
| file_size | BIGINT | ファイルサイズ（バイト） |
| extracted_date | DATE | ファイル名から抽出された日付 |
| ocr_processing_status | VARCHAR(20) | OCR処理状況 |
| ocr_confidence_score | FLOAT | OCR信頼度スコア |
| ocr_extracted_data | JSONB | OCR抽出データ |
| llm_validation_status | VARCHAR(20) | LLM検証状況 |
| llm_validation_score | FLOAT | LLM検証スコア |
| llm_validation_details | JSONB | LLM検証詳細結果 |
| uploaded_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| uploaded_by | UUID | 外部キー, user_profilesテーブル参照 |
| related_record_id | UUID | 外部キー, acceptance_inspection_recordsテーブル参照 |

### 5.7. master_data (マスタデータ)
システム設定や基準値を管理します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, 自動生成 |
| category | VARCHAR(100) | NOT NULL, マスタデータの種類 |
| key | VARCHAR(255) | NOT NULL, 設定のキー |
| value | TEXT | NOT NULL, 設定値 |
| description | TEXT | 設定内容の説明 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |

### 5.8. user_profiles (ユーザープロファイル)
ユーザーの権限と基本情報を管理します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, 自動生成 |
| user_id | UUID | NOT NULL, Supabase AuthのユーザーID |
| email | VARCHAR(255) | NOT NULL, メールアドレス |
| display_name | VARCHAR(100) | 表示名 |
| role | VARCHAR(20) | NOT NULL, DEFAULT 'viewer', 権限レベル |
| department | VARCHAR(100) | 所属部門 |
| company_id | UUID | 外部キー, companiesテーブル参照 |
| is_active | BOOLEAN | NOT NULL, DEFAULT true |
| last_login_at | TIMESTAMP WITH TIME ZONE | 最終ログイン日時 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |

### 5.9. audit_logs (監査ログ)
システム操作の履歴を記録します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, 自動生成 |
| user_id | UUID | 操作者のユーザーID |
| action | VARCHAR(100) | NOT NULL, 操作種別 |
| table_name | VARCHAR(100) | 対象テーブル名 |
| record_id | UUID | 対象レコードID |
| old_values | JSONB | 変更前の値 |
| new_values | JSONB | 変更後の値 |
| ip_address | INET | IPアドレス |
| user_agent | TEXT | ユーザーエージェント |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |

### 5.10. validation_rules (検証ルール)
システムの検証ルールを管理します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, 自動生成 |
| rule_name | VARCHAR(100) | NOT NULL, ルール名 |
| rule_type | VARCHAR(50) | NOT NULL, ルール種別 |
| conditions | JSONB | NOT NULL, 条件設定 |
| actions | JSONB | NOT NULL, アクション設定 |
| priority | INTEGER | 優先度 |
| is_active | BOOLEAN | NOT NULL, DEFAULT true |
| description | TEXT | ルールの説明 |
| created_by | UUID | 外部キー, user_profilesテーブル参照 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |

### 5.11. system_config (システム設定)
システム全体の設定を管理します。

| カラム名 | データ型 | 制約・備考 |
|---------|---------|-----------|
| id | UUID | 主キー, 自動生成 |
| category | VARCHAR(50) | NOT NULL, 設定カテゴリ |
| key | VARCHAR(100) | NOT NULL, 設定キー |
| value | TEXT | NOT NULL, 設定値 |
| data_type | VARCHAR(20) | NOT NULL, DEFAULT 'string', データ型 |
| is_sensitive | BOOLEAN | NOT NULL, DEFAULT false, 機密情報フラグ |
| description | TEXT | 設定の説明 |
| created_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMP WITH TIME ZONE | NOT NULL, DEFAULT NOW() |

## 6. API仕様

### 6.1. 認証API
- `POST /api/auth/signup` - ユーザー登録
- `POST /api/auth/signin` - ユーザーログイン
- `POST /api/auth/signout` - ユーザーログアウト

### 6.2. ファイル管理API
- `POST /api/files/upload` - ファイルアップロード
- `GET /api/files/{id}` - ファイル取得

### 6.3. OCR・LLM処理API
- `POST /api/ocr/extract` - OCR実行
- `GET /api/ocr/results` - OCR結果一覧取得
- `POST /api/llm/validate` - LLM検証実行

### 6.4. 検査記録API
- `GET /api/inspection-records` - 検査記録一覧取得
- `POST /api/inspection-records` - 検査記録作成
- `GET /api/inspection-records/{id}` - 検査記録詳細取得
- `PUT /api/inspection-records/{id}` - 検査記録更新
- `DELETE /api/inspection-records/{id}` - 検査記録削除
- `POST /api/inspection-records/{id}/approve` - 検査記録承認

### 6.5. マスタデータAPI
- `GET /api/master-data` - マスタデータ一覧取得
- `POST /api/master-data` - マスタデータ作成
- `PUT /api/master-data/{id}` - マスタデータ更新
- `DELETE /api/master-data/{id}` - マスタデータ削除

### 6.6. 管理機能API
- `GET /api/admin/audit-logs` - 監査ログ取得
- `GET /api/admin/audit-logs/export` - 監査ログCSV出力
- `GET /api/admin/system-config` - システム設定取得
- `PUT /api/admin/system-config` - システム設定更新
- `GET /api/admin/validation-rules` - 検証ルール取得
- `POST /api/admin/validation-rules` - 検証ルール作成

## 7. セキュリティ設計

### 7.1. 認証・認可
- Supabase Authによるメール/パスワード認証
- JWT トークンベースのセッション管理
- RBAC（Role-Based Access Control）による権限制御

### 7.2. データ保護
- Row Level Security (RLS) による行レベルセキュリティ
- 入力値のサニタイゼーション・バリデーション
- セキュリティヘッダーの設定

### 7.3. 監査・ログ
- 全操作の監査ログ記録
- セキュリティイベントの監視
- 不正アクセスの検出・対応

## 8. 運用・保守

### 8.1. 監視・メトリクス
- システム稼働状況の監視
- パフォーマンスメトリクスの収集
- エラー率・レスポンス時間の監視

### 8.2. バックアップ・復旧
- データベースの定期バックアップ
- ファイルストレージのバックアップ
- 災害復旧計画

### 8.3. アップデート・メンテナンス
- システムの定期アップデート
- セキュリティパッチの適用
- 機能追加・改善の継続的デプロイ

---

この要件定義書は、現在実装されているシステムの仕様を反映したものです。今後の機能拡張や改善に応じて、適宜更新されることになります。

*最終更新日: 2025年1月21日*  
*バージョン: 2.0*  
*ステータス: 実装完了（フェーズ5まで）*
