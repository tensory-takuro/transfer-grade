-- AI判定機能用のフィールドを追加

-- acceptance_inspection_records テーブルにAI判定関連フィールドを追加
ALTER TABLE acceptance_inspection_records 
ADD COLUMN IF NOT EXISTS ai_judgment_result JSONB,
ADD COLUMN IF NOT EXISTS ai_judgment_timestamp TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS overall_pass_fail BOOLEAN;

-- インデックスを追加してパフォーマンスを向上
CREATE INDEX IF NOT EXISTS idx_acceptance_inspection_records_ai_judgment_timestamp 
ON acceptance_inspection_records(ai_judgment_timestamp);

CREATE INDEX IF NOT EXISTS idx_acceptance_inspection_records_overall_pass_fail 
ON acceptance_inspection_records(overall_pass_fail);

-- AI判定結果のJSONB構造にインデックスを追加
CREATE INDEX IF NOT EXISTS idx_acceptance_inspection_records_ai_judgment_status 
ON acceptance_inspection_records USING GIN ((ai_judgment_result->'status'));

-- コメントを追加
COMMENT ON COLUMN acceptance_inspection_records.ai_judgment_result IS 'AI判定の詳細結果（JSON形式）';
COMMENT ON COLUMN acceptance_inspection_records.ai_judgment_timestamp IS 'AI判定実行日時';
COMMENT ON COLUMN acceptance_inspection_records.overall_pass_fail IS '総合判定結果（true: 合格, false: 不合格, null: 未判定）';
