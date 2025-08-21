# Feature 1.1: 基本情報入力・連携機能 実装計画

## 概要

受入検査記録表と検査成績表を連携し、基本情報（グレード、容器番号、本数）の自動入力と整合性確認を実現する。

## Product Backlog と実装手順

### 1. 検査成績表からのグレード情報OCR抽出機能開発

**目的**: 検査成績表から製品グレード（プレート種別）を正確に抽出

**実装内容**:
- 検査成績表専用のOCRプロンプト最適化
- グレード情報の抽出パターン強化
- 信頼度評価ロジックの改善

**技術仕様**:
```typescript
interface InspectionReportOCR {
  grade: string;           // 製品グレード（例: SUS304, SS400）
  container_numbers: string[]; // 容器番号配列
  quantity: number;        // 本数
  confidence_score: number; // 抽出信頼度
}
```

### 2. 検査成績表からの容器番号（単一/範囲）OCR抽出機能開発

**目的**: 単一番号と範囲指定の両方に対応した容器番号抽出

**実装内容**:
- 容器番号パターンの正規表現強化
  - 単一: `60012`
  - 範囲: `252096-252110`
  - 複数: `252096, 252097, 252098`
- 範囲指定から個別番号への展開ロジック

**技術仕様**:
```typescript
interface ContainerNumberExtraction {
  raw_text: string;        // 元のテキスト
  numbers: string[];       // 展開された個別番号
  start_number?: string;   // 範囲の開始番号
  end_number?: string;     // 範囲の終了番号
  extraction_method: 'single' | 'range' | 'list';
}
```

### 3. 検査成績表からの本数情報OCR抽出機能開発

**目的**: 明示的な本数または容器番号から本数を自動算出

**実装内容**:
- 明示的本数の抽出（例: "15本"）
- 容器番号一覧からの本数カウント
- 範囲指定からの本数計算

**技術仕様**:
```typescript
interface QuantityExtraction {
  explicit_quantity?: number;    // 明示的な本数
  calculated_quantity: number;   // 計算された本数
  calculation_method: 'explicit' | 'count' | 'range';
  confidence: number;
}
```

### 4. 検査成績表と受入検査記録表間のグレード一致確認ロジック実装

**目的**: 両帳票間でのグレード情報の整合性確認

**実装内容**:
- グレード正規化ロジック（表記揺れ対応）
- 一致判定アルゴリズム
- 不一致時の警告表示

**技術仕様**:
```typescript
interface GradeValidation {
  inspection_report_grade: string;
  receipt_record_grade: string;
  is_match: boolean;
  normalized_grades: {
    inspection: string;
    receipt: string;
  };
  confidence: number;
}
```

### 5. 容器番号と本数を受入検査記録表の該当箇所に自動転記する機能開発

**目的**: 抽出データの自動転記

**実装内容**:
- 受入検査記録表のフォーム自動入力
- 転記前の確認UI
- 転記履歴の記録

**技術仕様**:
```typescript
interface AutoTransfer {
  source_file_id: string;
  target_record_id: string;
  transferred_data: {
    grade: string;
    container_start: string;
    container_end: string;
    quantity: number;
  };
  transfer_timestamp: string;
  user_id: string;
}
```

### 6. 本数情報が明示されない場合の容器番号件数カウントロジック開発

**目的**: 容器番号一覧から本数を自動算出

**実装内容**:
- 容器番号の重複除去
- 範囲展開ロジック
- カウント精度の検証

### 7. 情報連携・確認結果のUI表示

**目的**: 連携結果の可視化

**実装内容**:
- 一致/不一致の視覚的表示
- 転記完了ステータス
- エラー・警告の表示

## 実装順序

1. **Phase 1**: OCR抽出機能の強化
2. **Phase 2**: データ検証・一致確認ロジック
3. **Phase 3**: 自動転記機能
4. **Phase 4**: UI/UX実装

## 成功基準

- [ ] 検査成績表からグレード、容器番号、本数を90%以上の精度で抽出
- [ ] 受入検査記録表との一致確認が正確に動作
- [ ] 自動転記機能が安全に実行される
- [ ] ユーザーが結果を直感的に確認できる

## 利用帳票

- **検査成績表**: OCRによるデータ抽出元
- **受入検査記録表**: データ転記先・整合性確認対象

---

*実装日: 2025-08-19*  
*対象Epic: 1. 入荷品情報管理*  
*対象Feature: 1.1. 基本情報入力・連携*
