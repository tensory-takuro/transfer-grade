# Issue管理機能 開発計画書

## 1. プロジェクト概要

### 目的
受入検査システムにIssue管理機能を追加し、検査過程で発生する問題や課題を効率的に管理・追跡できるシステムを構築する。

### 対象システム
- プロジェクト: QualityCheck (rbdyacydhzpijkvhbgqg)
- フレームワーク: Next.js 14 (App Router)
- データベース: Supabase PostgreSQL
- UI: Shadcn/ui + Tailwind CSS

## 2. 機能要件

### 2.1 Issue管理の基本機能
- Issue作成・編集・削除
- Issue一覧表示・検索・フィルタリング
- Issue詳細表示
- ステータス管理（Open/In Progress/Resolved/Closed）
- 優先度管理（High/Medium/Low）
- 担当者アサイン

### 2.2 検査システムとの連携
- 検査記録とIssueの紐付け
- 検査結果からのIssue自動生成
- Issue解決状況の検査レポートへの反映

### 2.3 通知・レポート機能
- Issue作成・更新時の通知
- 期限管理とアラート
- Issue統計レポート

## 3. データベース設計

### 3.1 Issuesテーブル
```sql
CREATE TABLE issues (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status issue_status_enum DEFAULT 'open' NOT NULL,
  priority issue_priority_enum DEFAULT 'medium' NOT NULL,
  category issue_category_enum DEFAULT 'quality' NOT NULL,
  assigned_to UUID REFERENCES auth.users(id),
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  inspection_record_id UUID REFERENCES inspection_records(id),
  due_date TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 3.2 Issue Comments テーブル
```sql
CREATE TABLE issue_comments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  issue_id UUID REFERENCES issues(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### 3.3 Issue Attachments テーブル
```sql
CREATE TABLE issue_attachments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  issue_id UUID REFERENCES issues(id) ON DELETE CASCADE NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_size INTEGER,
  mime_type VARCHAR(100),
  uploaded_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## 4. API設計

### 4.1 RESTful API エンドポイント
- `POST /api/issues` - Issue作成
- `GET /api/issues` - Issue一覧取得（フィルタリング・ページネーション対応）
- `GET /api/issues/[id]` - Issue詳細取得
- `PATCH /api/issues/[id]` - Issue更新
- `DELETE /api/issues/[id]` - Issue削除
- `POST /api/issues/[id]/comments` - コメント追加
- `GET /api/issues/[id]/comments` - コメント一覧取得

### 4.2 Server Actions
- `createIssue` - Issue作成
- `updateIssue` - Issue更新
- `deleteIssue` - Issue削除
- `addComment` - コメント追加

## 5. UI/UX設計

### 5.1 画面構成
1. **Issue一覧画面** (`/issues`)
   - フィルタリング（ステータス、優先度、担当者）
   - 検索機能
   - ソート機能
   - ページネーション

2. **Issue詳細画面** (`/issues/[id]`)
   - Issue基本情報表示・編集
   - コメント機能
   - 添付ファイル管理
   - 関連検査記録表示

3. **Issue作成画面** (`/issues/new`)
   - フォーム入力
   - 検査記録との紐付け
   - 添付ファイルアップロード

### 5.2 コンポーネント設計
```
components/issues/
├── issue-list.tsx           # Issue一覧表示
├── issue-card.tsx          # Issueカード
├── issue-detail.tsx        # Issue詳細表示
├── issue-form.tsx          # Issue作成・編集フォーム
├── issue-comments.tsx      # コメント機能
├── issue-filters.tsx       # フィルタリング
├── issue-search.tsx        # 検索機能
└── issue-status-badge.tsx  # ステータス表示
```

## 6. 開発スケジュール

### Phase 1: データベース・API基盤構築（1-2日）
1. データベーステーブル作成・マイグレーション
2. 基本API エンドポイント実装
3. Server Actions実装

### Phase 2: UI コンポーネント開発（2-3日）
1. 基本UIコンポーネント作成
2. Issue一覧画面実装
3. Issue詳細画面実装
4. Issue作成・編集画面実装

### Phase 3: 高度な機能実装（1-2日）
1. フィルタリング・検索機能
2. コメント機能
3. 添付ファイル機能
4. 検査記録との連携

### Phase 4: テスト・統合（1日）
1. 機能テスト
2. UI/UXテスト
3. パフォーマンステスト
4. セキュリティテスト

## 7. 技術仕様

### 7.1 使用技術
- **フロントエンド**: Next.js 14, React 18, TypeScript
- **UI**: Shadcn/ui, Tailwind CSS, Lucide Icons
- **バックエンド**: Next.js API Routes, Server Actions
- **データベース**: Supabase PostgreSQL
- **認証**: Supabase Auth
- **ファイルストレージ**: Supabase Storage

### 7.2 セキュリティ要件
- Row Level Security (RLS) 実装
- RBAC (Role-Based Access Control) 対応
- XSS/CSRF対策
- 入力値検証・サニタイズ

### 7.3 パフォーマンス要件
- Server Components活用によるSSR最適化
- 適切なキャッシュ戦略
- 画像最適化
- ページネーション実装

## 8. 品質保証

### 8.1 コード品質
- TypeScript厳格モード
- ESLint/Prettier適用
- コードレビュー

### 8.2 テスト戦略
- 単体テスト（Jest）
- 統合テスト
- E2Eテスト（Playwright）

## 9. 運用・保守

### 9.1 ログ・監視
- アプリケーションログ
- エラー監視
- パフォーマンス監視

### 9.2 バックアップ・復旧
- データベース定期バックアップ
- 災害復旧計画

## 10. リスク管理

### 10.1 技術リスク
- API制限・レート制限対応
- データベース容量管理
- セキュリティ脆弱性対応

### 10.2 運用リスク
- ユーザー教育・トレーニング
- データ移行計画
- 障害対応手順

---

この開発計画に基づいて、段階的にIssue管理機能を実装していきます。









