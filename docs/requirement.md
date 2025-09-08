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
- エンタープライズレベルのセキュリティとデータ保護

### 1.3. 適用範囲
本システムは、以下の文書を用いた受入れ検査プロセスに適用されます。
- **受入れ検査記録表**（システムが提供し、データベースに蓄積される）
- **検査成績表**（ユーザーがアップロードする）
- **ミルシート一覧**（ユーザーがアップロードする）
- **材料検査成績表**（ユーザーがアップロードする）
- **受入規格標準書**（システムで管理される基準データ）

### 1.4. システム現状
本システムは2025年1月現在、フェーズ5まで実装完了済みであり、以下の機能が利用可能です：
- 完全な認証・権限管理システム
- ファイルアップロード・OCR・LLM検証の統合ワークフロー
- 検査記録の作成・管理・承認機能
- マスタデータ管理・監査ログ機能
- エンタープライズレベルのセキュリティ実装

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

---

## 10. 機能要件の構造化

### Epic / Feature / User Story / PBI 構造

## Epic 1: ユーザー認証・権限管理システム

### Feature 1.1: ユーザー認証機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| 管理者はメールアドレスとパスワードでサインアップできる | US001-PBI001: Supabase Auth統合実装 | Supabase Authを使用したメール/パスワード認証システムの構築。サインアップ/サインイン画面の実装。 |
| ユーザーはセキュアにログインできる | US001-PBI002: 認証状態管理実装 | Context APIによる認証状態の管理。JWT トークンベースのセッション管理。 |
| ユーザーは安全にログアウトできる | US001-PBI003: ログアウト機能実装 | セッション無効化とリダイレクト処理。セキュリティログの記録。 |

### Feature 1.2: ロールベースアクセス制御
| User Story | PBI | 詳細 |
|------------|-----|------|
| システム管理者は4段階の権限レベルを設定できる | US002-PBI001: RBAC システム実装 | admin/inspector/operator/viewer の4段階権限システム。権限マトリックスの実装。 |
| 各ユーザーは権限に応じた機能にアクセスできる | US002-PBI002: 権限チェック機能実装 | ページレベル・API レベルでの権限チェック。不正アクセス防止機能。 |
| 管理者はユーザープロファイルを管理できる | US002-PBI003: ユーザー管理画面実装 | ユーザー一覧・編集・権限変更・無効化機能。監査ログとの連携。 |

## Epic 2: 文書処理・AI機能システム

### Feature 2.1: 文書アップロード機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| 検査員は検査関連文書をアップロードできる | US003-PBI001: ファイルアップロードUI実装 | ドラッグ&ドロップ対応。PDF・PNG形式サポート。進捗表示機能。 |
| 検査員は複数のファイルをまとめてアップロードできる | US003-PBI002: バッチアップロード機能実装 | 複数ファイル同時処理。リアルタイム進捗表示。エラーハンドリング。 |
| ユーザーは文書種別を指定してアップロードできる | US003-PBI003: 文書分類機能実装 | 検査成績表・ミルシート一覧・材料検査成績表の自動分類。メタデータ管理。 |

### Feature 2.2: AI-OCR データ抽出機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| システムは文書から構造化データを自動抽出できる | US004-PBI001: Google Gemini 2.0 Vision API統合 | 42項目の構造化データ抽出。信頼度スコア計算。エラーハンドリング。 |
| 検査員はOCR結果の品質を確認できる | US004-PBI002: OCR結果管理UI実装 | 抽出精度表示。手動修正インターフェース。再処理機能。 |
| システムは複数文書のOCR処理を並行実行できる | US004-PBI003: バッチOCR処理実装 | 非同期処理システム。進捗管理。失敗時リトライ機能。 |

### Feature 2.3: LLM検証・合否判定機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| システムは6項目の詳細検証を自動実行できる | US005-PBI001: Google Gemini 2.0 LLM統合 | 寸法・非破壊・外観・色調・容器番号・規格準拠の検証ロジック実装。 |
| 検査員は4段階の合否判定結果を確認できる | US005-PBI002: 合否判定システム実装 | pass/fail/conditional_pass/requires_review の判定ロジック。信頼度スコア表示。 |
| 管理者は検証ルールをカスタマイズできる | US005-PBI003: 検証ルール管理機能実装 | 動的ルール設定。条件・アクション管理。優先度制御。 |

## Epic 3: 検査記録管理システム

### Feature 3.1: 検査記録CRUD機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| 検査員は新規検査記録を作成できる | US006-PBI001: 新規検査ウィザード実装 | 3ステップワークフロー。ファイルからの自動データ抽出。リアルタイム処理進捗。 |
| 検査員は検査記録を検索・閲覧できる | US006-PBI002: 検査記録一覧・検索機能実装 | フィルタリング・ソート機能。詳細表示・編集画面。 |
| 検査員は検査記録を編集・更新できる | US006-PBI003: 検査記録編集機能実装 | データ修正フォーム。再検証トリガー。変更履歴管理。 |

### Feature 3.2: 承認ワークフロー機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| 管理者は検査記録を承認・差し戻しできる | US007-PBI001: 承認ワークフロー実装 | 承認・差し戻し機能。承認状態管理。コメント機能。 |
| 検査員は承認状況を確認できる | US007-PBI002: 承認状況表示機能実装 | 承認履歴表示。進捗ステータス可視化。通知機能。 |
| システムは承認プロセスを追跡できる | US007-PBI003: 承認履歴管理実装 | 承認者・日時記録。差し戻し理由管理。監査証跡。 |

## Epic 4: マスタデータ管理システム

### Feature 4.1: 基本マスタデータ管理
| User Story | PBI | 詳細 |
|------------|-----|------|
| 管理者はマスタデータを作成・編集・削除できる | US008-PBI001: マスタデータCRUD API実装 | カテゴリ別データ管理。重複チェック。バリデーション機能。 |
| 管理者はマスタデータを検索・フィルタできる | US008-PBI002: マスタデータ管理UI実装 | 検索・フィルタ・ソート機能。一括操作機能。 |
| システムはマスタデータの整合性を保証できる | US008-PBI003: データ整合性チェック実装 | 参照整合性チェック。依存関係管理。削除制約。 |

### Feature 4.2: 受入規格標準書管理
| User Story | PBI | 詳細 |
|------------|-----|------|
| 管理者は製品グレード別の標準仕様を管理できる | US009-PBI001: 受入規格管理機能実装 | グレード別標準仕様。寸法測定情報。材質情報管理。 |
| システムは画像から規格データを自動インポートできる | US009-PBI002: 規格自動インポート機能実装 | OCRによる規格データ抽出。自動データ変換。プレビュー機能。 |
| 管理者は項目分類を設定できる | US009-PBI003: 項目分類管理実装 | comparison/transfer/manual 分類設定。フィールド分類管理。 |

## Epic 5: 高度な検証・分析システム

### Feature 5.1: 寸法測定値検証
| User Story | PBI | 詳細 |
|------------|-----|------|
| システムは寸法測定値の詳細検証を実行できる | US010-PBI001: 寸法検証ロジック実装 | 公差計算・工程能力指数・偏差分析。統計的品質管理。 |
| 検査員は測定値の統計分析結果を確認できる | US010-PBI002: 測定値分析UI実装 | グラフ表示・傾向分析。異常値検出。レポート生成。 |
| システムは測定値の異常を自動検出できる | US010-PBI003: 異常検出機能実装 | 閾値設定・アラート機能。トレンド分析。予測機能。 |

### Feature 5.2: 容器番号検証
| User Story | PBI | 詳細 |
|------------|-----|------|
| システムは容器番号の妥当性を検証できる | US011-PBI001: 容器番号検証実装 | フォーマット・シーケンス・重複・欠番検出。範囲展開ロジック。 |
| 検査員は容器番号の検証結果を確認できる | US011-PBI002: 容器番号検証UI実装 | 検証結果表示・修正機能。重複・欠番レポート。 |
| システムは容器番号の自動補完を提供できる | US011-PBI003: 容器番号補完機能実装 | 自動補完・提案機能。履歴ベース予測。 |

## Epic 6: 管理・監査システム

### Feature 6.1: 監査ログ機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| 管理者は全操作の履歴を確認できる | US012-PBI001: 監査ログ記録実装 | 全CRUD操作の追跡。IP・User Agent記録。タイムスタンプ管理。 |
| 管理者は監査ログをエクスポートできる | US012-PBI002: ログエクスポート機能実装 | CSV出力機能。フィルタリング・期間指定。セキュリティ考慮。 |
| システムはセキュリティイベントを監視できる | US012-PBI003: セキュリティ監視実装 | 不正アクセス検出。異常パターン分析。アラート機能。 |

### Feature 6.2: システム設定管理
| User Story | PBI | 詳細 |
|------------|-----|------|
| 管理者はシステム設定を変更できる | US013-PBI001: 設定管理機能実装 | 一般設定・AI設定・セキュリティ設定の管理。設定履歴管理。 |
| 管理者はシステム状態を監視できる | US013-PBI002: システム監視機能実装 | ヘルスチェック・パフォーマンス監視。アラート設定。 |
| システムは設定変更を安全に適用できる | US013-PBI003: 設定変更制御実装 | バリデーション・ロールバック機能。影響範囲チェック。 |

## Epic 7: 統合ワークフロー・UI/UXシステム

### Feature 7.1: 統合ダッシュボード
| User Story | PBI | 詳細 |
|------------|-----|------|
| ユーザーは統合ダッシュボードで全機能にアクセスできる | US014-PBI001: 統合ダッシュボード実装 | 統計表示・クイックアクション。ロール別UI表示。ナビゲーション統合。 |
| 検査員は処理状況をリアルタイムで確認できる | US014-PBI002: リアルタイム状況表示実装 | 処理進捗・ステータス表示。自動更新機能。エラー通知。 |
| 管理者はシステム全体の状況を把握できる | US014-PBI003: 管理者ダッシュボード実装 | 統計・KPI表示。システム状態監視。ユーザー活動監視。 |

### Feature 7.2: ワークフロー統合
| User Story | PBI | 詳細 |
|------------|-----|------|
| 検査員はファイルアップロードから結果確認まで一貫して操作できる | US015-PBI001: 統合ワークフロー実装 | アップロード→OCR→LLM→検査記録作成の自動化。エラーハンドリング・リトライ。 |
| システムは処理の各段階で適切なフィードバックを提供できる | US015-PBI002: 処理状況通知実装 | 段階別進捗表示。エラー詳細表示。成功・失敗通知。 |
| 検査員は処理中断時に安全に再開できる | US015-PBI003: 処理継続機能実装 | 中断ポイント保存。再開機能。データ整合性保証。 |

## Epic 8: 高度な分析・レポート機能（未実装）

### Feature 8.1: 通知・連絡機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| システムは検査完了時にメール通知を送信できる | US016-PBI001: メール通知機能実装 | SMTP統合・テンプレート管理。送信履歴・エラー処理。 |
| システムは検査結果のPDF連絡票を自動生成できる | US016-PBI002: PDF連絡票生成実装 | テンプレートベースPDF生成。検査結果・承認状況反映。 |
| 関係者は重要な変更について通知を受信できる | US016-PBI003: イベント通知システム実装 | 承認・差し戻し・異常検出時の自動通知。通知設定管理。 |

### Feature 8.2: 高度な分析・レポート
| User Story | PBI | 詳細 |
|------------|-----|------|
| 管理者は検査データの統計分析を確認できる | US017-PBI001: 統計分析機能実装 | 合格率・傾向分析・品質指標。ダッシュボード表示。 |
| 管理者は検査プロセスの改善提案を受け取れる | US017-PBI002: プロセス改善提案実装 | AI による改善提案。ボトルネック分析。効率化レポート。 |
| システムは予測分析によるリスク評価を提供できる | US017-PBI003: 予測分析機能実装 | 機械学習による品質予測。リスク評価・早期警告システム。 |

## Epic 9: テスト・品質保証システム（未実装）

### Feature 9.1: 自動テスト機能
| User Story | PBI | 詳細 |
|------------|-----|------|
| 開発者はシステムの品質を自動テストで検証できる | US018-PBI001: 単体テスト実装 | Jest・Testing Library による単体テスト。カバレッジ管理。 |
| 開発者はAPIの動作を統合テストで検証できる | US018-PBI002: 統合テスト実装 | API テスト・E2E テスト。テストデータ管理。 |
| システムは本番環境で安定稼働できる | US018-PBI003: 本番デプロイ・監視実装 | Vercel デプロイ・監視設定。パフォーマンス最適化。 |

### Feature 9.2: パフォーマンス最適化
| User Story | PBI | 詳細 |
|------------|-----|------|
| ユーザーは高速なレスポンスでシステムを利用できる | US019-PBI001: パフォーマンス最適化実装 | キャッシュ戦略・クエリ最適化。レスポンス時間改善。 |
| システムは大量データ処理に対応できる | US019-PBI002: スケーラビリティ実装 | バッチ処理最適化・データベースチューニング。負荷分散。 |
| 管理者はシステムリソースを監視できる | US019-PBI003: リソース監視実装 | CPU・メモリ・ストレージ監視。アラート設定・自動スケーリング。 |

---

*最終更新日: 2025年1月21日*  
*バージョン: 2.1*  
*ステータス: 実装完了（フェーズ5まで）、Epic 8-9は未実装*
