import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// 検査記録の詳細取得
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    console.log('GET /api/inspection-records/[id] - Request received for ID:', params.id);
    
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      console.error('Authentication failed:', authError);
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    console.log('Authentication successful for user:', user.id);
    const recordId = params.id;

    // 検査記録の詳細取得（関連ファイル情報も含む）
    const { data, error } = await supabase
      .from('receipt_inspection_records')
      .select(`
        *,
        inspection_report:uploaded_inspection_report_id(
          id, filename, storage_path, file_size, mime_type, 
          ocr_extracted_data, ocr_confidence_score, ocr_processing_status,
          llm_validation_status, llm_validation_score, llm_validation_details
        ),
        mill_sheet:uploaded_mill_sheet_list_id(
          id, filename, storage_path, file_size, mime_type,
          ocr_extracted_data, ocr_confidence_score, ocr_processing_status,
          llm_validation_status, llm_validation_score, llm_validation_details
        ),
        material_report:uploaded_material_inspection_report_id(
          id, filename, storage_path, file_size, mime_type,
          ocr_extracted_data, ocr_confidence_score, ocr_processing_status,
          llm_validation_status, llm_validation_score, llm_validation_details
        )
      `)
      .eq('id', recordId)
      .single();

    if (error) {
      console.error('Supabase query error for record ID:', recordId, 'Error:', error);
      return NextResponse.json(
        { error: '検査記録の取得に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      console.log('No record found for ID:', recordId);
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    console.log('Record fetched successfully:', { id: data.id, record_no: data.record_no });

    // 総合判定の計算
    const overallAssessment = calculateOverallAssessment(data);

    return NextResponse.json({
      record: data,
      overall_assessment: overallAssessment,
    });

  } catch (error) {
    console.error('Inspection record detail API error:', error);
    return NextResponse.json(
      {
        error: '検査記録詳細取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// 検査記録の更新
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const recordId = params.id;
    const updateData = await request.json();

    // 更新可能フィールドのフィルタリング
    const allowedFields = [
      'receipt_date', 'product_name', 'standard_grade', 'inspected_grade',
      'container_no_start', 'container_no_end', 'quantity_inspected',
      'drawing_no_dimension', 'drawing_no_assembly_part',
      'nondestructive_inspection_ok', 'appearance_ok', 'color_tone_ok',
      'comments', 'overall_pass_fail'
    ];

    const filteredUpdateData = Object.keys(updateData)
      .filter(key => allowedFields.includes(key))
      .reduce((obj, key) => {
        obj[key] = updateData[key];
        return obj;
      }, {} as Record<string, any>);

    // updated_at フィールドを追加
    filteredUpdateData.updated_at = new Date().toISOString();

    // 総合合否判定の自動計算（overall_pass_failが指定されていない場合）
    if (!('overall_pass_fail' in filteredUpdateData)) {
      const currentRecord = await supabase
        .from('receipt_inspection_records')
        .select('*')
        .eq('id', recordId)
        .single();

      if (currentRecord.data) {
        const updatedRecord = { ...currentRecord.data, ...filteredUpdateData };
        filteredUpdateData.overall_pass_fail = calculateAutoPassFail(updatedRecord);
      }
    }

    // 検査記録を更新
    const { data, error } = await supabase
      .from('receipt_inspection_records')
      .update(filteredUpdateData)
      .eq('id', recordId)
      .select()
      .single();

    if (error) {
      console.error('Inspection record update error:', error);
      return NextResponse.json(
        { error: '検査記録の更新に失敗しました' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    // 監査ログの記録
    await recordAuditLog(supabase, {
      user_id: user.id,
      action: 'update',
      table_name: 'receipt_inspection_records',
      record_id: recordId,
      old_values: updateData, // 簡略化: 実際には更新前の値を記録
      new_values: filteredUpdateData,
    });

    return NextResponse.json({
      message: '検査記録が更新されました',
      record: data,
    });

  } catch (error) {
    console.error('Inspection record update API error:', error);
    return NextResponse.json(
      {
        error: '検査記録更新中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// 検査記録の削除
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const recordId = params.id;

    // 削除前に記録を取得（監査ログ用）
    const { data: recordToDelete } = await supabase
      .from('receipt_inspection_records')
      .select('*')
      .eq('id', recordId)
      .single();

    // 検査記録を削除
    const { error } = await supabase
      .from('receipt_inspection_records')
      .delete()
      .eq('id', recordId);

    if (error) {
      console.error('Inspection record deletion error:', error);
      return NextResponse.json(
        { error: '検査記録の削除に失敗しました' },
        { status: 500 }
      );
    }

    // 関連ファイルのrelated_record_idをクリア
    if (recordToDelete) {
      const fileIds = [
        recordToDelete.uploaded_inspection_report_id,
        recordToDelete.uploaded_mill_sheet_list_id,
        recordToDelete.uploaded_material_inspection_report_id,
      ].filter((id): id is string => Boolean(id));

      if (fileIds.length > 0) {
        await supabase
          .from('uploaded_files')
          .update({ related_record_id: null })
          .in('id', fileIds);
      }

      // 監査ログの記録
      await recordAuditLog(supabase, {
        user_id: user.id,
        action: 'delete',
        table_name: 'receipt_inspection_records',
        record_id: recordId,
        old_values: recordToDelete,
        new_values: null,
      });
    }

    return NextResponse.json({
      message: '検査記録が削除されました',
    });

  } catch (error) {
    console.error('Inspection record deletion API error:', error);
    return NextResponse.json(
      {
        error: '検査記録削除中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// 総合評価計算
function calculateOverallAssessment(record: any) {
  const checks = [
    record.grade_match,
    record.drawing_no_match,
    record.dimension_spec_match,
    record.dimension_method_match,
    record.dimension_frequency_match,
    record.dimension_results_pass,
    record.nondestructive_inspection_ok,
    record.appearance_ok,
    record.color_tone_ok,
  ];

  const definedChecks = checks.filter(check => check !== null);
  const passedChecks = checks.filter(check => check === true);
  const failedChecks = checks.filter(check => check === false);

  return {
    total_checks: definedChecks.length,
    passed_checks: passedChecks.length,
    failed_checks: failedChecks.length,
    pass_rate: definedChecks.length > 0 ? (passedChecks.length / definedChecks.length) * 100 : 0,
    overall_status: record.overall_pass_fail,
  };
}

// 自動合否判定の計算
function calculateAutoPassFail(record: any): boolean | null {
  // 重要項目のチェック
  const criticalChecks = [
    record.grade_match,
    record.nondestructive_inspection_ok,
    record.appearance_ok,
  ];

  // いずれかの重要項目が不合格の場合、全体不合格
  if (criticalChecks.some(check => check === false)) {
    return false;
  }

  // 全ての定義済みチェック項目を取得
  const allChecks = [
    record.grade_match,
    record.drawing_no_match,
    record.dimension_spec_match,
    record.dimension_method_match,
    record.dimension_frequency_match,
    record.dimension_results_pass,
    record.nondestructive_inspection_ok,
    record.appearance_ok,
    record.color_tone_ok,
  ];

  const definedChecks = allChecks.filter(check => check !== null);
  const failedChecks = allChecks.filter(check => check === false);

  // 判定項目が不足している場合は判定保留
  if (definedChecks.length < 5) {
    return null;
  }

  // 不合格項目が20%以下の場合は合格
  const failureRate = failedChecks.length / definedChecks.length;
  return failureRate <= 0.2;
}

// 監査ログの記録
async function recordAuditLog(supabase: any, logData: {
  user_id: string;
  action: string;
  table_name: string;
  record_id: string;
  old_values: any;
  new_values: any;
}) {
  try {
    await supabase.from('audit_logs').insert({
      user_id: logData.user_id,
      action: logData.action,
      table_name: logData.table_name,
      record_id: logData.record_id,
      old_values: logData.old_values,
      new_values: logData.new_values,
      ip_address: null, // 実装時にrequest.ipから取得
      user_agent: null, // 実装時にrequest.headersから取得
    });
  } catch (error) {
    console.error('Audit log recording error:', error);
    // エラーが発生してもメイン処理は継続
  }
}
