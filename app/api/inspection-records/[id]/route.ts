import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { recordAuditLog } from '@/lib/audit-logger';

// 検査記録の詳細取得
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    console.log('GET /api/inspection-records/[id] - Request received for ID:', resolvedParams.id);
    
    const { supabase, user, error: authError } = await getSupabaseFromRequest(request);
    if (authError || !user || !supabase) {
      console.error('Authentication failed:', authError);
      return NextResponse.json({ error: authError || '認証されていません' }, { status: 401 });
    }

    console.log('Authentication successful for user:', user.id);
    const recordId = resolvedParams.id;

    // 検査記録の詳細取得（新テーブル構造に対応）
    const { data, error } = await supabase
      .from('acceptance_inspection_records')
      .select(`
        *,
        inspection_report:inspection_report_file_id(
          id, filename, storage_path, file_size, mime_type, 
          ocr_extracted_data, ocr_confidence_score, ocr_processing_status,
          llm_validation_status, llm_validation_score, llm_validation_details
        ),
        mill_sheet:mill_sheet_file_id(
          id, filename, storage_path, file_size, mime_type,
          ocr_extracted_data, ocr_confidence_score, ocr_processing_status,
          llm_validation_status, llm_validation_score, llm_validation_details
        ),
        material_report:material_report_file_id(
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

    console.log('Record fetched successfully:', { id: data.id, record_title: data.record_title });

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
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const recordId = resolvedParams.id;
    const updateData = await request.json();

    // デバッグ: 受信したデータをログ出力
    console.log('=== 検査記録更新API ===');
    console.log('Record ID:', recordId);
    console.log('受信データ（重要フィールド）:', {
      id: updateData.id,
      product_grade: updateData.product_grade,
      container_serial_no: updateData.container_serial_no,
      quantity: updateData.quantity,
      inspector_name: updateData.inspector_name,
      dimension_result_abnormal: updateData.dimension_result_abnormal,
      ndt_result_abnormal: updateData.ndt_result_abnormal,
      appearance_result_abnormal: updateData.appearance_result_abnormal,
      color_tone_result_abnormal: updateData.color_tone_result_abnormal,
    });

    // 更新可能フィールドのフィルタリング（新テーブル構造に対応）
    const allowedFields = [
      'product_grade', 'container_serial_no', 'quantity',
      'dimension_drawing_no', 'assembly_drawing_no',
      'dimension_result_abnormal', 'ndt_result_abnormal', 
      'appearance_result_abnormal', 'color_tone_result_abnormal',
      'inspection_date', 'inspector_name', 'status', 'overall_pass_fail',
      'shell_manufacturing_no', 'shell_material_spec', 'shell_material_consistency',
      'shell_flange_a_manufacturing_no', 'shell_flange_a_material_spec', 'shell_flange_a_material_consistency',
      'shell_flange_b_manufacturing_no', 'shell_flange_b_material_spec', 'shell_flange_b_material_consistency',
      'cover_ring_manufacturing_no', 'cover_ring_material_spec', 'cover_ring_material_consistency'
    ];

    const filteredUpdateData = Object.keys(updateData)
      .filter(key => allowedFields.includes(key))
      .reduce((obj, key) => {
        obj[key] = updateData[key];
        return obj;
      }, {} as Record<string, any>);

    // updated_at フィールドを追加
    filteredUpdateData.updated_at = new Date().toISOString();

    // デバッグ: フィルタリング後のデータをログ出力
    console.log('フィルタリング後の更新データ:', filteredUpdateData);
    console.log('更新対象フィールド数:', Object.keys(filteredUpdateData).length);

    // 総合合否判定の自動計算（overall_pass_failが指定されていない場合）
    if (!('overall_pass_fail' in filteredUpdateData)) {
      const currentRecord = await supabase
        .from('acceptance_inspection_records')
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
      .from('acceptance_inspection_records')
      .update(filteredUpdateData)
      .eq('id', recordId)
      .select()
      .single();

    if (error) {
      console.error('Inspection record update error:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });
      return NextResponse.json(
        { error: '検査記録の更新に失敗しました', details: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      console.error('No data returned after update');
      return NextResponse.json(
        { error: '検査記録が見つかりません' },
        { status: 404 }
      );
    }

    // デバッグ: 更新後のデータをログ出力
    console.log('更新成功:', {
      id: data.id,
      container_serial_no: data.container_serial_no,
      quantity: data.quantity,
      ndt_result_abnormal: data.ndt_result_abnormal,
      appearance_result_abnormal: data.appearance_result_abnormal,
      color_tone_result_abnormal: data.color_tone_result_abnormal
    });

    // 監査ログの記録
    await recordAuditLog(supabase, {
      user_id: user.id,
      action: 'update',
      table_name: 'acceptance_inspection_records',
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
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    const recordId = resolvedParams.id;

    // 削除前に記録を取得（監査ログ用）
    const { data: recordToDelete } = await supabase
      .from('acceptance_inspection_records')
      .select('*')
      .eq('id', recordId)
      .single();

    // 検査記録を削除
    const { error } = await supabase
      .from('acceptance_inspection_records')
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
        recordToDelete.inspection_report_file_id,
        recordToDelete.mill_sheet_file_id,
        recordToDelete.material_report_file_id,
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
        table_name: 'acceptance_inspection_records',
        record_id: recordId,
        old_values: recordToDelete,
        new_values: undefined,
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

// 総合評価計算（新テーブル構造に対応）
function calculateOverallAssessment(record: any) {
  const checks = [
    !record.dimension_result_abnormal,  // 寸法検査正常
    !record.ndt_result_abnormal,       // 非破壊検査正常
    !record.appearance_result_abnormal, // 外観検査正常
    !record.color_tone_result_abnormal, // 色調検査正常
    record.shell_material_consistency,  // シェル材質整合性
    record.shell_flange_a_material_consistency, // フランジA材質整合性
    record.shell_flange_b_material_consistency, // フランジB材質整合性
    record.cover_ring_material_consistency,     // カバーリング材質整合性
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

// 自動合否判定の計算（新テーブル構造に対応）
function calculateAutoPassFail(record: any): boolean | null {
  // 重要項目のチェック（異常がある場合は不合格）
  const criticalChecks = [
    record.ndt_result_abnormal,       // 非破壊検査異常
    record.appearance_result_abnormal, // 外観検査異常
    record.dimension_result_abnormal,  // 寸法検査異常
  ];

  // いずれかの重要項目で異常がある場合、全体不合格
  if (criticalChecks.some(check => check === true)) {
    return false;
  }

  // 全ての定義済みチェック項目を取得
  const allChecks = [
    record.dimension_result_abnormal,
    record.ndt_result_abnormal,
    record.appearance_result_abnormal,
    record.color_tone_result_abnormal,
  ];

  const definedChecks = allChecks.filter(check => check !== null);
  const abnormalChecks = allChecks.filter(check => check === true);

  // 判定項目が不足している場合は判定保留
  if (definedChecks.length < 3) {
    return null;
  }

  // 異常項目がない場合は合格
  return abnormalChecks.length === 0;
}

