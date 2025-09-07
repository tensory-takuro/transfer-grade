import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { InspectionReportData } from '@/lib/ai/inspection-report-ocr';

/**
 * Feature 1.1: 抽出データの受入検査記録表への自動転記API
 */
export async function POST(request: NextRequest) {
  try {
    console.log('=== Feature 1.1: 自動転記API 開始 ===');
    
    // 認証確認
    const authResult = await getSupabaseFromRequest(request);
    if (authResult.error || !authResult.user) {
      return NextResponse.json({ 
        error: '認証に失敗しました', 
        details: authResult.error 
      }, { status: 401 });
    }
    
    const { supabase, user } = authResult;

    // リクエストボディ解析
    const { 
      file_id, 
      inspection_data, 
      receipt_record_id,
      force_transfer = false 
    } = await request.json();
    
    if (!file_id || !inspection_data) {
      return NextResponse.json(
        { error: 'ファイルIDまたは検査データが指定されていません' },
        { status: 400 }
      );
    }

    console.log('転記処理開始:', { 
      file_id, 
      receipt_record_id, 
      force_transfer,
      user_id: user.id 
    });

    // 検査成績表ファイルの確認
    const { data: fileData, error: fileError } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('id', file_id)
      .eq('uploaded_by', user.id)
      .single();

    if (fileError || !fileData) {
      return NextResponse.json(
        { error: 'ファイルが見つかりません' },
        { status: 404 }
      );
    }

    let targetRecordId = receipt_record_id;

    // 受入検査記録表が指定されていない場合、新規作成
    if (!targetRecordId) {
      console.log('新規受入検査記録表を作成');
      
      // レコード番号の生成（YYYY-MM-DD-XXX形式）
      const today = new Date();
      const datePrefix = today.toISOString().split('T')[0].replace(/-/g, '');
      
      // 同日の最大連番を取得
      const { data: existingRecords } = await supabase
        .from('acceptance_inspection_records')
        .select('record_no')
        .like('record_no', `${datePrefix}-%`)
        .order('record_no', { ascending: false })
        .limit(1);
      
      let sequence = 1;
      if (existingRecords && existingRecords.length > 0) {
        const lastRecordNo = (existingRecords[0] as any).record_no;
        const lastSequence = parseInt(lastRecordNo.split('-').pop() || '0');
        sequence = lastSequence + 1;
      }
      
      const recordNo = `${datePrefix}-${sequence.toString().padStart(3, '0')}`;

      // 新規受入検査記録表を作成
      const { data: newRecord, error: createError } = await supabase
        .from('acceptance_inspection_records')
        .insert({
          record_no: recordNo,
          receipt_date: new Date().toISOString().split('T')[0],
          product_name: inspection_data.product_name || '',
          standard_grade: inspection_data.grade,
          inspected_grade: inspection_data.grade,
          grade_match: true, // 初期値として一致とする
          container_no_start: inspection_data.container_numbers[0] || '',
          container_no_end: inspection_data.container_numbers[inspection_data.container_numbers.length - 1] || '',
          quantity_inspected: inspection_data.quantity,
          uploaded_inspection_report_id: file_id,
          overall_pass_fail: null, // 後で判定
          comments: `検査成績表 ${fileData.filename} から自動生成`,
          approval_status: 'pending',
        })
        .select()
        .single();

      if (createError || !newRecord) {
        console.error('受入検査記録表作成エラー:', createError);
        return NextResponse.json(
          { error: '受入検査記録表の作成に失敗しました', details: createError?.message },
          { status: 500 }
        );
      }

      targetRecordId = newRecord.id;
      console.log('新規受入検査記録表作成完了:', recordNo);
      
    } else {
      // 既存の受入検査記録表を更新
      console.log('既存受入検査記録表を更新:', targetRecordId);
      
      const { error: updateError } = await supabase
        .from('acceptance_inspection_records')
        .update({
          standard_grade: inspection_data.grade,
          inspected_grade: inspection_data.grade,
          grade_match: true,
          container_no_start: inspection_data.container_numbers[0] || '',
          container_no_end: inspection_data.container_numbers[inspection_data.container_numbers.length - 1] || '',
          quantity_inspected: inspection_data.quantity,
          uploaded_inspection_report_id: file_id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', targetRecordId);

      if (updateError) {
        console.error('受入検査記録表更新エラー:', updateError);
        return NextResponse.json(
          { error: '受入検査記録表の更新に失敗しました', details: updateError.message },
          { status: 500 }
        );
      }
    }

    // ファイルテーブルの関連IDを更新
    const { error: linkError } = await supabase
      .from('uploaded_files')
      .update({
        related_record_id: targetRecordId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', file_id);

    if (linkError) {
      console.error('ファイルリンクエラー:', linkError);
    }

    console.log('自動転記完了:', targetRecordId);

    return NextResponse.json({
      success: true,
      file_id: file_id,
      receipt_record_id: targetRecordId,
      transferred_data: {
        grade: inspection_data.grade,
        container_start: inspection_data.container_numbers[0] || '',
        container_end: inspection_data.container_numbers[inspection_data.container_numbers.length - 1] || '',
        quantity: inspection_data.quantity,
      },
      transfer_timestamp: new Date().toISOString(),
      message: receipt_record_id ? '既存記録を更新しました' : '新規記録を作成しました',
    }, { status: 200 });

  } catch (error) {
    console.error('自動転記API エラー:', error);
    return NextResponse.json(
      {
        error: '自動転記中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
