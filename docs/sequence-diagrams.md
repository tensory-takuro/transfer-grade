# シーケンス図
## 受入検査自動化システム

**作成日**: 2025年1月21日  
**バージョン**: 1.0

---

## 目次

1. [概要](#1-概要)
2. [ユーザー認証フロー](#2-ユーザー認証フロー)
3. [ファイルアップロード・OCR処理フロー](#3-ファイルアップロードocr処理フロー)
4. [検査記録作成・自動判定フロー](#4-検査記録作成自動判定フロー)
5. [承認ワークフローフロー](#5-承認ワークフローフロー)
6. [マスタデータ管理フロー](#6-マスタデータ管理フロー)
7. [エラーハンドリングフロー](#7-エラーハンドリングフロー)

---

## 1. 概要

本文書では、受入検査自動化システムの主要な業務フローをシーケンス図で表現します。各フローは実際のシステム動作に基づいて設計されており、フロントエンド、バックエンドAPI、データベース、外部サービスとの相互作用を詳細に示しています。

### 1.1 登場人物・システム

- **User**: システム利用者（Inspector, Operator等）
- **Frontend**: Next.js フロントエンドアプリケーション
- **API**: Next.js API Routes
- **Auth**: Supabase Authentication
- **Database**: Supabase PostgreSQL
- **Storage**: Supabase Storage
- **OCR Service**: Google Gemini Vision API
- **LLM Service**: Google Gemini LLM API
- **Audit Logger**: 監査ログサービス

---

## 2. ユーザー認証フロー

### 2.1 ログインフロー

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant Auth as Supabase Auth
    participant DB as Database
    participant AL as Audit Logger

    U->>F: ログイン画面アクセス
    F->>U: ログインフォーム表示

    U->>F: メール・パスワード入力
    F->>Auth: signInWithPassword()
    
    Auth-->>Auth: 認証情報検証
    
    alt 認証成功
        Auth->>F: JWT Token + User Info
        F->>A: GET /auth/profile (Bearer Token)
        A->>Auth: トークン検証
        Auth->>A: ユーザー情報
        A->>DB: SELECT user_profiles
        DB->>A: プロファイル情報 + 権限
        A->>AL: ログイン成功ログ
        A->>F: ユーザープロファイル + 権限
        F->>F: 認証状態保存
        F->>U: ダッシュボードリダイレクト
    else 認証失敗
        Auth->>F: 認証エラー
        F->>A: POST /admin/audit-logs (認証失敗)
        A->>AL: ログイン失敗ログ
        F->>U: エラーメッセージ表示
    end
```

### 2.2 セッション更新フロー

```mermaid
sequenceDiagram
    participant F as Frontend
    participant Auth as Supabase Auth
    participant A as API
    participant DB as Database

    Note over F: 定期的なセッション確認（30分間隔）

    F->>Auth: getSession()
    
    alt セッション有効
        Auth->>F: 有効なセッション情報
        F->>A: GET /auth/profile
        A->>DB: SELECT user_profiles (最新情報)
        DB->>A: 最新プロファイル
        A->>F: 最新ユーザー情報
        F->>F: セッション情報更新
    else セッション期限切れ
        Auth->>F: セッション無効
        F->>F: 認証状態クリア
        F->>F: ログイン画面リダイレクト
    end
```

---

## 3. ファイルアップロード・OCR処理フロー

### 3.1 ファイルアップロードフロー

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant Auth as Supabase Auth
    participant Storage as Supabase Storage
    participant DB as Database
    participant AL as Audit Logger

    U->>F: ファイル選択・アップロード
    F->>F: ファイル検証（サイズ・形式）
    
    alt ファイル検証OK
        F->>A: POST /files/upload (multipart/form-data)
        A->>Auth: トークン検証・権限チェック
        Auth->>A: 認証OK
        
        A->>Storage: ファイルアップロード
        Storage->>A: ストレージパス
        
        A->>DB: INSERT uploaded_files
        DB->>A: ファイル情報
        
        A->>AL: ファイルアップロードログ
        A->>F: アップロード成功レスポンス
        F->>U: アップロード完了通知
        
        Note over F: OCR処理を自動開始
        F->>A: POST /ocr/extract
        A->>A: OCR処理キューに追加
        A->>F: OCR処理開始レスポンス
        F->>U: OCR処理開始通知
        
    else ファイル検証NG
        F->>U: バリデーションエラー表示
    end
```

### 3.2 OCR処理フロー

```mermaid
sequenceDiagram
    participant A as API
    participant Storage as Supabase Storage
    participant OCR as Gemini Vision API
    participant LLM as Gemini LLM API
    participant DB as Database
    participant AL as Audit Logger

    Note over A: バックグラウンド OCR 処理

    A->>DB: UPDATE ocr_processing_status = 'processing'
    A->>Storage: ファイル取得
    Storage->>A: ファイルバイナリ

    A->>OCR: 高速OCR処理リクエスト
    Note over OCR: extractStructuredDataDirectly()
    
    alt OCR処理成功
        OCR->>A: 構造化データ + 信頼度
        
        A->>DB: UPDATE ocr_extracted_data, confidence_score
        A->>AL: OCR処理成功ログ
        
        Note over A: LLM検証の実行判定
        alt 信頼度が閾値以上
            A->>LLM: LLM検証リクエスト
            LLM->>A: 検証結果
            A->>DB: UPDATE llm_validation_status, llm_validation_details
            A->>AL: LLM検証ログ
        end
        
        A->>DB: UPDATE ocr_processing_status = 'completed'
        
    else OCR処理失敗
        OCR->>A: エラーレスポンス
        
        Note over A: フォールバック処理
        A->>OCR: 従来の2段階処理
        alt フォールバック成功
            OCR->>A: テキスト抽出結果
            A->>LLM: 構造化データ生成
            LLM->>A: 構造化データ
            A->>DB: UPDATE 抽出結果
            A->>DB: UPDATE ocr_processing_status = 'partial'
        else フォールバック失敗
            A->>DB: UPDATE ocr_processing_status = 'failed'
            A->>AL: OCR処理失敗ログ
        end
    end
```

### 3.3 バッチOCR処理フロー

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant Queue as 処理キュー
    participant OCR as Gemini Vision API
    participant DB as Database

    U->>F: 複数ファイル選択・一括処理
    F->>A: POST /ocr/batch
    A->>A: バッチID生成
    A->>Queue: ファイルリストをキューに追加
    A->>F: バッチ処理開始レスポンス
    F->>U: バッチ処理開始通知

    Note over F,U: リアルタイム進捗表示
    loop 進捗確認
        F->>A: GET /ocr/batch/{batch_id}/status
        A->>DB: バッチ処理状況確認
        DB->>A: 処理済み件数・エラー件数
        A->>F: 進捗情報
        F->>U: 進捗バー更新
    end

    Note over Queue,OCR: 並列OCR処理
    par ファイル1処理
        Queue->>OCR: OCR処理リクエスト
        OCR->>Queue: 処理結果
        Queue->>DB: 結果保存
    and ファイル2処理
        Queue->>OCR: OCR処理リクエスト
        OCR->>Queue: 処理結果
        Queue->>DB: 結果保存
    and ファイル3処理
        Queue->>OCR: OCR処理リクエスト
        OCR->>Queue: 処理結果
        Queue->>DB: 結果保存
    end

    Queue->>A: 全ファイル処理完了
    A->>F: バッチ処理完了通知
    F->>U: 処理完了・結果表示
```

---

## 4. 検査記録作成・自動判定フロー

### 4.1 検査記録作成フロー

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant OCR as OCR Service
    participant LLM as LLM Service
    participant AL as Audit Logger

    U->>F: 新規検査記録作成
    F->>U: ファイル選択画面表示

    U->>F: 検査成績表・ミルシート・材料検査成績表選択
    F->>A: POST /inspection-records
    
    A->>DB: INSERT acceptance_inspection_records (draft)
    A->>AL: 検査記録作成ログ
    A->>F: 検査記録ID

    Note over A: 関連ファイルのOCR処理確認
    par 検査成績表処理
        A->>DB: SELECT inspection_reports WHERE source_file_id = ?
        alt OCR未完了
            A->>OCR: OCR処理実行
            OCR->>A: 抽出データ
            A->>DB: INSERT inspection_reports
        end
    and ミルシート処理
        A->>DB: SELECT mill_sheet_lists WHERE source_file_id = ?
        alt OCR未完了
            A->>OCR: OCR処理実行
            OCR->>A: 抽出データ
            A->>DB: INSERT mill_sheet_lists
        end
    and 材料検査成績表処理
        A->>DB: SELECT material_inspection_reports WHERE source_file_id = ?
        alt OCR未完了
            A->>OCR: OCR処理実行
            OCR->>A: 抽出データ
            A->>DB: INSERT material_inspection_reports
        end
    end

    A->>A: データ統合・転記処理
    A->>DB: UPDATE acceptance_inspection_records (基本情報)
    A->>F: 処理状況更新
    F->>U: リアルタイム進捗表示
```

### 4.2 自動判定フロー

```mermaid
sequenceDiagram
    participant A as API
    participant DB as Database
    participant LLM as Gemini LLM API
    participant Validator as 公差判定サービス
    participant AL as Audit Logger

    Note over A: OCR処理完了後の自動判定

    A->>DB: SELECT 受入規格標準書 WHERE product_grade = ?
    DB->>A: マスタデータ

    Note over A: 4種類の検査項目を並列判定
    par 寸法検査判定
        A->>Validator: 寸法公差判定リクエスト
        Validator->>Validator: 測定値と規格値比較
        Validator->>A: 寸法判定結果
        A->>DB: UPDATE dimension_result_abnormal
    and 非破壊検査判定
        A->>LLM: NDT検査結果解析
        LLM->>A: 判定結果（normal/abnormal）
        A->>DB: UPDATE ndt_result_abnormal
    and 外観検査判定
        A->>LLM: 外観検査結果解析
        LLM->>A: 判定結果
        A->>DB: UPDATE appearance_result_abnormal
    and 色調検査判定
        A->>LLM: 色調検査結果解析
        LLM->>A: 判定結果
        A->>DB: UPDATE color_tone_result_abnormal
    end

    Note over A: 材質整合性チェック
    A->>A: ミルシートと材料検査成績表の照合
    A->>DB: UPDATE 材質整合性フィールド

    Note over A: 総合判定
    A->>A: 個別判定結果の統合
    A->>DB: UPDATE overall_pass_fail, ai_judgment_result
    A->>AL: 自動判定完了ログ

    A->>DB: UPDATE status = 'completed'
```

### 4.3 公差判定詳細フロー

```mermaid
sequenceDiagram
    participant A as API
    participant DB as Database
    participant Validator as 公差判定サービス

    A->>DB: SELECT measurements FROM inspection_reports
    A->>DB: SELECT dimension_*_range FROM acceptance_standards

    loop 各測定値について
        A->>Validator: 個別寸法判定
        Note over Validator: measured_value vs (standard ± tolerance)
        
        alt 規格範囲内
            Validator->>A: status: "pass"
        else 規格範囲外
            Validator->>A: status: "fail", deviation値
        else 測定値なし
            Validator->>A: status: "uninspected"
        end
    end

    Validator->>A: 判定サマリー
    Note over A: pass_count, fail_count, overall_status算出
    A->>DB: UPDATE dimension_result_abnormal
```

---

## 5. 承認ワークフローフロー

### 5.1 承認申請フロー

```mermaid
sequenceDiagram
    participant Op as Operator
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant Notif as 通知サービス
    participant Insp as Inspector
    participant AL as Audit Logger

    Op->>F: 検査記録完了・承認申請
    F->>A: PUT /inspection-records/{id}
    A->>DB: UPDATE status = 'completed'
    A->>AL: 承認申請ログ

    A->>Notif: 承認者に通知送信
    Notif->>Insp: メール・システム通知

    A->>F: 申請完了レスポンス
    F->>Op: 申請完了通知

    Note over Insp: 承認者による確認
    Insp->>F: 承認画面アクセス
    F->>A: GET /inspection-records/{id}
    A->>DB: SELECT 検査記録詳細
    DB->>A: 検査記録・判定結果
    A->>F: 詳細情報
    F->>Insp: 検査記録詳細表示
```

### 5.2 承認・差し戻しフロー

```mermaid
sequenceDiagram
    participant Insp as Inspector
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant Notif as 通知サービス
    participant Op as Operator
    participant AL as Audit Logger

    Insp->>F: 承認・差し戻し判断
    
    alt 承認の場合
        Insp->>F: 承認ボタンクリック + コメント
        F->>A: POST /inspection-records/{id}/approve
        A->>DB: UPDATE approval_status = 'approved'
        A->>DB: UPDATE approved_by, approved_at
        A->>AL: 承認ログ
        
        A->>Notif: 申請者に承認通知
        Notif->>Op: 承認完了メール
        
        A->>F: 承認完了レスポンス
        F->>Insp: 承認完了メッセージ
        
    else 差し戻しの場合
        Insp->>F: 差し戻しボタンクリック + 理由
        F->>A: POST /inspection-records/{id}/approve
        A->>DB: UPDATE approval_status = 'rejected'
        A->>DB: UPDATE rejection_reason
        A->>AL: 差し戻しログ
        
        A->>Notif: 申請者に差し戻し通知
        Notif->>Op: 差し戻し理由メール
        
        A->>F: 差し戻し完了レスポンス
        F->>Insp: 差し戻し完了メッセージ
    end
```

### 5.3 差し戻し後の再申請フロー

```mermaid
sequenceDiagram
    participant Op as Operator
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant AL as Audit Logger

    Op->>F: 差し戻し記録の修正
    F->>A: GET /inspection-records/{id}
    A->>F: 差し戻し理由・詳細情報

    Op->>F: データ修正・再検証
    F->>A: PUT /inspection-records/{id}
    A->>DB: UPDATE 修正内容
    A->>AL: 修正ログ

    Note over A: 修正内容に応じた再判定
    alt 重要項目の修正
        A->>A: 自動判定再実行
        A->>DB: UPDATE 判定結果
    end

    Op->>F: 再申請
    F->>A: PUT /inspection-records/{id}
    A->>DB: UPDATE approval_status = 'pending'
    A->>DB: UPDATE rejection_reason = NULL
    A->>AL: 再申請ログ

    A->>F: 再申請完了レスポンス
    F->>Op: 再申請完了通知
```

---

## 6. マスタデータ管理フロー

### 6.1 受入規格標準書作成フロー

```mermaid
sequenceDiagram
    participant Admin as Admin
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant Validator as バリデーター
    participant AL as Audit Logger

    Admin->>F: マスタデータ管理画面
    F->>A: GET /master-data/acceptance-standards
    A->>DB: SELECT acceptance_standards
    DB->>A: 既存規格一覧
    A->>F: 規格一覧
    F->>Admin: 規格一覧表示

    Admin->>F: 新規規格作成
    F->>Admin: 規格入力フォーム

    Admin->>F: 規格データ入力・送信
    F->>Validator: クライアント側バリデーション
    
    alt バリデーション成功
        F->>A: POST /master-data/acceptance-standards
        A->>Validator: サーバー側バリデーション
        
        alt サーバーバリデーション成功
            A->>DB: INSERT acceptance_standards
            A->>AL: 規格作成ログ
            A->>F: 作成成功レスポンス
            F->>Admin: 作成完了通知
        else バリデーションエラー
            A->>F: バリデーションエラー
            F->>Admin: エラーメッセージ表示
        end
    else クライアントバリデーションエラー
        F->>Admin: 入力エラー表示
    end
```

### 6.2 項目分類設定フロー

```mermaid
sequenceDiagram
    participant Admin as Admin
    participant F as Frontend
    participant A as API
    participant DB as Database
    participant AL as Audit Logger

    Admin->>F: 項目分類設定画面
    F->>A: GET /master-data/acceptance-standards/{id}
    A->>DB: SELECT field_classification
    DB->>A: 現在の分類設定
    A->>F: 分類設定データ
    F->>Admin: 分類設定画面表示

    Admin->>F: 項目分類変更
    Note over F: comparison（照合）/ transfer（転記）の設定

    Admin->>F: 設定保存
    F->>A: PUT /master-data/acceptance-standards/{id}
    A->>DB: UPDATE field_classification
    A->>AL: 分類設定変更ログ
    A->>F: 更新成功レスポンス
    F->>Admin: 設定保存完了

    Note over F,Admin: UI動作の動的変更
    F->>F: 分類設定に基づくUI制御更新
```

### 6.3 マスタデータインポートフロー

```mermaid
sequenceDiagram
    participant Admin as Admin
    participant F as Frontend
    participant A as API
    participant Storage as Supabase Storage
    participant Parser as CSVパーサー
    participant DB as Database
    participant AL as Audit Logger

    Admin->>F: CSVインポート画面
    Admin->>F: CSVファイル選択・アップロード

    F->>A: POST /master-data/import
    A->>Storage: CSVファイル保存
    A->>Parser: CSV解析処理

    Parser->>Parser: データ形式検証
    alt CSV形式正常
        Parser->>A: 解析結果
        A->>F: プレビューデータ
        F->>Admin: インポート内容確認画面

        Admin->>F: インポート実行確認
        F->>A: POST /master-data/import/confirm
        
        loop 各レコードについて
            A->>DB: INSERT/UPDATE master_data
            A->>AL: インポートログ
        end
        
        A->>F: インポート完了レスポンス
        F->>Admin: インポート結果表示
        
    else CSV形式エラー
        Parser->>A: 解析エラー
        A->>F: エラーレスポンス
        F->>Admin: エラー詳細表示
    end
```

---

## 7. エラーハンドリングフロー

### 7.1 OCR処理エラーフロー

```mermaid
sequenceDiagram
    participant A as API
    participant OCR as Gemini Vision API
    participant LLM as Gemini LLM API
    participant DB as Database
    participant Notif as 通知サービス
    participant Admin as Admin
    participant AL as Audit Logger

    A->>OCR: OCR処理リクエスト
    
    alt OCRサービスエラー
        OCR->>A: エラーレスポンス
        A->>AL: OCRエラーログ
        
        Note over A: フォールバック処理
        A->>OCR: 簡易OCR処理
        alt フォールバック成功
            OCR->>A: 部分的な結果
            A->>DB: UPDATE ocr_processing_status = 'partial'
        else フォールバック失敗
            A->>DB: UPDATE ocr_processing_status = 'failed'
            A->>Notif: 管理者にエラー通知
            Notif->>Admin: OCR処理失敗アラート
        end
        
    else LLM検証エラー
        A->>LLM: LLM検証リクエスト
        LLM->>A: エラーレスポンス
        A->>AL: LLM検証エラーログ
        A->>DB: UPDATE llm_validation_status = 'requires_review'
        A->>Notif: 手動確認が必要な旨を通知
        
    else タイムアウトエラー
        Note over OCR: 処理時間超過
        OCR->>A: タイムアウト
        A->>AL: タイムアウトエラーログ
        A->>DB: UPDATE ocr_processing_status = 'failed'
        A->>A: リトライキューに追加
    end
```

### 7.2 データベースエラーフロー

```mermaid
sequenceDiagram
    participant A as API
    participant DB as Database
    participant Cache as キャッシュ
    participant Backup as バックアップDB
    participant AL as Audit Logger
    participant Admin as Admin
    participant Notif as 通知サービス

    A->>DB: データベース操作
    
    alt 接続エラー
        DB->>A: 接続失敗
        A->>AL: DB接続エラーログ
        A->>Cache: キャッシュデータ確認
        
        alt キャッシュ利用可能
            Cache->>A: キャッシュデータ
            A->>A: 読み取り専用モードで継続
        else キャッシュ利用不可
            A->>Backup: バックアップDBアクセス
            alt バックアップ利用可能
                Backup->>A: バックアップデータ
            else バックアップ不可
                A->>Notif: 緊急システム障害通知
                Notif->>Admin: システム停止アラート
            end
        end
        
    else トランザクションエラー
        DB->>A: トランザクション失敗
        A->>AL: トランザクションエラーログ
        A->>A: ロールバック処理
        A->>A: リトライ処理（3回まで）
        
    else データ整合性エラー
        DB->>A: 制約違反エラー
        A->>AL: データ整合性エラーログ
        A->>A: データ修復処理
        A->>Notif: データ不整合アラート
        Notif->>Admin: 手動確認要求
    end
```

### 7.3 認証エラーフロー

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend
    participant A as API
    participant Auth as Supabase Auth
    participant AL as Audit Logger

    U->>F: API操作実行
    F->>A: API リクエスト (Bearer Token)
    A->>Auth: トークン検証
    
    alt トークン無効
        Auth->>A: 認証エラー
        A->>AL: 認証失敗ログ
        A->>F: 401 Unauthorized
        F->>F: 認証状態クリア
        F->>U: ログイン画面リダイレクト
        
    else トークン期限切れ
        Auth->>A: トークン期限切れ
        A->>AL: トークン期限切れログ
        A->>F: 401 Token Expired
        F->>Auth: トークン更新試行
        
        alt 更新成功
            Auth->>F: 新しいトークン
            F->>A: 元のリクエスト再実行
        else 更新失敗
            F->>F: 認証状態クリア
            F->>U: ログイン画面リダイレクト
        end
        
    else 権限不足
        Auth->>A: 権限不足
        A->>AL: 権限不足ログ
        A->>F: 403 Forbidden
        F->>U: 権限不足エラー表示
    end
```

### 7.4 システム障害復旧フロー

```mermaid
sequenceDiagram
    participant Monitor as 監視システム
    participant Admin as Admin
    participant Recovery as 復旧システム
    participant DB as Database
    participant Storage as Supabase Storage
    participant A as API
    participant Notif as 通知サービス

    Monitor->>Monitor: システム異常検知
    Monitor->>Admin: 緊急アラート送信
    Monitor->>Notif: 障害通知

    Admin->>Recovery: 復旧処理開始
    
    par データベース復旧
        Recovery->>DB: ヘルスチェック
        alt DB異常
            Recovery->>DB: 自動復旧試行
            Recovery->>DB: バックアップからリストア
        end
    and ストレージ復旧
        Recovery->>Storage: ストレージ状態確認
        alt Storage異常
            Recovery->>Storage: 冗長ストレージ切り替え
        end
    and API復旧
        Recovery->>A: API サービス再起動
        Recovery->>A: ヘルスチェック実行
    end

    Recovery->>Monitor: 復旧状況報告
    Monitor->>Admin: 復旧完了通知
    Admin->>Notif: ユーザー向け復旧通知
```

---

## 付録

### A. シーケンス図記号説明

| 記号 | 意味 |
|------|------|
| `->` | 同期メッセージ |
| `-->>` | 非同期メッセージ |
| `alt/else/end` | 条件分岐 |
| `par/and/end` | 並列処理 |
| `loop/end` | 繰り返し処理 |
| `Note over` | 注釈 |

### B. エラー処理の基本方針

1. **フェイルファースト**: エラーは早期に検出し、適切に処理する
2. **グレースフルデグラデーション**: 部分的な機能停止でもサービス継続
3. **自動復旧**: 可能な限り自動復旧を試行
4. **詳細ログ**: 障害調査に必要な情報を詳細に記録
5. **ユーザー体験**: エラー時もユーザビリティを維持

### C. パフォーマンス最適化ポイント

1. **並列処理**: 独立した処理は並列実行
2. **キャッシュ活用**: 頻繁にアクセスするデータのキャッシュ
3. **非同期処理**: 重い処理は非同期で実行
4. **バッチ処理**: 大量データは効率的なバッチ処理
5. **リソース管理**: 適切なリソース管理とタイムアウト設定

---

**文書管理**
- **作成者**: システム設計チーム
- **レビュー日**: 2025年1月21日
- **承認者**: システムアーキテクト
- **次回レビュー予定**: 2025年4月21日














