import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

interface AIJudgmentResult {
  status: 'pass' | 'fail' | 'incomplete';
  hasAbnormal: boolean;
  missingFields: string[];
  abnormalFields: string[];
  message: string;
  canExportPDF: boolean;
  timestamp: string;
}

// 必須フィールドの定義（実際のデータベーススキーマに合わせて修正）
const REQUIRED_FIELDS = [
  'product_grade',
  'container_serial_no',
  'quantity',
  'inspection_date',
  'inspector_name',
  'dimension_result_abnormal',
  'ndt_result_abnormal',
  'appearance_result_abnormal',
  'color_tone_result_abnormal'
];

// 異常判定対象フィールド
const ABNORMAL_FIELDS = [
  'dimension_result_abnormal',
  'ndt_result_abnormal',
  'appearance_result_abnormal',
  'color_tone_result_abnormal'
];

// フィールドラベルマッピング（実際のスキーマに合わせて修正）
const FIELD_LABELS: Record<string, string> = {
  'product_grade': '製品グレード',
  'container_serial_no': '容器番号',
  'quantity': '数量',
  'inspection_date': '検査日',
  'inspector_name': '検査員',
  'dimension_result_abnormal': '寸法検査',
  'ndt_result_abnormal': '非破壊検査',
  'appearance_result_abnormal': '外観検査',
  'color_tone_result_abnormal': '色調検査'
};

// 入力漏れチェック
function checkMissingFields(record: any): string[] {
  return REQUIRED_FIELDS.filter(field => {
    const value = record[field];
    return value === null || value === undefined || value === '';
  });
}

// 異常フィールドチェック
function checkAbnormalFields(record: any): string[] {
  return ABNORMAL_FIELDS.filter(field => record[field] === true);
}

// AI判定実行
function performAIJudgment(record: any): AIJudgmentResult {
  const missingFields = checkMissingFields(record);
  const abnormalFields = checkAbnormalFields(record);
  
  const timestamp = new Date().toISOString();
  
  // 入力漏れがある場合（デモ用にPDF出力は可能）
  if (missingFields.length > 0) {
    const missingLabels = missingFields.map(field => FIELD_LABELS[field] || field);
    return {
      status: 'incomplete',
      hasAbnormal: abnormalFields.length > 0,
      missingFields,
      abnormalFields,
      message: `入力漏れがあります: ${missingLabels.join(', ')}（デモ用にPDF出力は可能）`,
      canExportPDF: true, // デモ用に変更
      timestamp
    };
  }
  
  // 異常がある場合
  if (abnormalFields.length > 0) {
    const abnormalLabels = abnormalFields.map(field => FIELD_LABELS[field] || field);
    return {
      status: 'fail',
      hasAbnormal: true,
      missingFields: [],
      abnormalFields,
      message: `異常が検出されました: ${abnormalLabels.join(', ')}`,
      canExportPDF: true,
      timestamp
    };
  }
  
  // 全て正常の場合
  return {
    status: 'pass',
    hasAbnormal: false,
    missingFields: [],
    abnormalFields: [],
    message: '全ての検査項目が正常です',
    canExportPDF: true,
    timestamp
  };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    console.log('AI判定API開始:', resolvedParams.id);
    
    const recordId = resolvedParams.id;

    // 認証とSupabaseクライアント取得
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    
    if (authError || !supabase) {
      return NextResponse.json(
        { error: authError || '認証に失敗しました' },
        { status: 401 }
      );
    }
    
    console.log('認証成功:', user?.email);
    
    // 検査記録を取得
    const { data: record, error: fetchError } = await supabase
      .from('acceptance_inspection_records')
      .select('*')
      .eq('id', recordId)
      .single();

    if (fetchError || !record) {
      console.error('検査記録取得エラー:', fetchError);
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    console.log('取得した検査記録のキー:', Object.keys(record));
    console.log('レコードID:', record.id);
    console.log('既存のAI判定結果:', (record as any).ai_judgment_result);
    console.log('既存のAI判定タイムスタンプ:', (record as any).ai_judgment_timestamp);

    // AI判定実行
    const judgmentResult = performAIJudgment(record);

    // 判定結果をデータベースに保存
    console.log('AI判定結果保存開始:', {
      recordId,
      judgmentResult,
      timestamp: judgmentResult.timestamp
    });

    // AI判定結果をデータベースに保存
    const updateData = {
      ai_judgment_result: judgmentResult as any,
      ai_judgment_timestamp: judgmentResult.timestamp,
      overall_pass_fail: judgmentResult.status === 'pass' ? true : 
                        judgmentResult.status === 'fail' ? false : null,
      updated_at: new Date().toISOString()
    };

    console.log('更新データ:', updateData);

    const { data: updateResult, error: updateError } = await supabase
      .from('acceptance_inspection_records')
      .update(updateData)
      .eq('id', recordId)
      .select();

    if (updateError) {
      console.error('AI判定結果保存エラー詳細:', {
        error: updateError,
        message: updateError.message,
        details: updateError.details,
        hint: updateError.hint,
        code: updateError.code
      });
      return NextResponse.json(
        { error: `AI判定結果の保存に失敗しました: ${updateError.message}` },
        { status: 500 }
      );
    }

    console.log('AI判定結果保存成功:', updateResult);

    // 監査ログ記録
    try {
      await supabase
        .from('audit_logs')
        .insert({
          user_id: user?.id || 'system',
          action: 'ai_judgment_executed',
          table_name: 'acceptance_inspection_records',
          record_id: recordId,
          new_values: judgmentResult as any,
          created_at: new Date().toISOString()
        });
    } catch (auditError) {
      console.error('監査ログ記録エラー:', auditError);
      // 監査ログのエラーは処理を止めない
    }

    return NextResponse.json({
      success: true,
      judgment: judgmentResult,
      record: {
        id: record.id,
        record_title: record.record_title,
        overall_pass_fail: judgmentResult.status === 'pass' ? true : 
                          judgmentResult.status === 'fail' ? false : null
      }
    });

  } catch (error) {
    console.error('AI判定エラー:', error);
    return NextResponse.json(
      { error: 'AI判定処理中にエラーが発生しました' },
      { status: 500 }
    );
  }
}

// 判定結果取得
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const recordId = resolvedParams.id;
    
    // 認証とSupabaseクライアント取得
    const { supabase, error: authError } = await getSupabaseFromRequest(request);
    
    if (authError || !supabase) {
      return NextResponse.json(
        { error: authError || '認証に失敗しました' },
        { status: 401 }
      );
    }

    // 検査記録から最新の判定結果を取得
    const { data: record, error } = await supabase
      .from('acceptance_inspection_records')
      .select('*')
      .eq('id', recordId)
      .single();

    if (error || !record) {
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      judgment: (record as any).ai_judgment_result || null,
      timestamp: (record as any).ai_judgment_timestamp || null,
      overall_pass_fail: (record as any).overall_pass_fail || null
    });

  } catch (error) {
    console.error('判定結果取得エラー:', error);
    return NextResponse.json(
      { error: '判定結果の取得に失敗しました' },
      { status: 500 }
    );
  }
}
