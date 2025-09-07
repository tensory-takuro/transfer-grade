import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';
import { extractInspectionReportData } from '@/lib/ai/inspection-report-ocr';
import { validateDataMatching } from '@/lib/validation/data-matching';

/**
 * Feature 1.1: 検査成績表からの基本情報抽出API
 */
export async function POST(request: NextRequest) {
  try {
    console.log('=== Feature 1.1: 基本情報抽出API 開始 ===');
    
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
    const { file_id, receipt_record_id } = await request.json();
    
    if (!file_id) {
      return NextResponse.json(
        { error: 'ファイルIDが指定されていません' },
        { status: 400 }
      );
    }

    console.log('処理対象:', { file_id, receipt_record_id, user_id: user.id });

    // 検査成績表ファイル情報を取得
    const { data: fileData, error: fileError } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('id', file_id)
      .eq('file_type', 'inspection_report') // 検査成績表のみ
      .eq('uploaded_by', user.id)
      .single();

    if (fileError || !fileData) {
      return NextResponse.json(
        { error: '検査成績表ファイルが見つかりません' },
        { status: 404 }
      );
    }

    // 受入検査記録表データを取得（指定されている場合）
    let receiptRecord = null;
    if (receipt_record_id) {
      const { data: recordData, error: recordError } = await supabase
        .from('acceptance_inspection_records')
        .select('*')
        .eq('id', receipt_record_id)
        .single();
      
      if (!recordError && recordData) {
        receiptRecord = recordData;
      }
    }

    // ファイルをダウンロード
    const { data: fileBuffer, error: downloadError } = await supabase.storage
      .from('documents')
      .download(fileData.storage_path);

    if (downloadError || !fileBuffer) {
      return NextResponse.json(
        { error: 'ファイルのダウンロードに失敗しました' },
        { status: 500 }
      );
    }

    // OCR処理実行
    const buffer = Buffer.from(await fileBuffer.arrayBuffer());
    const mimeType = fileData.mime_type || 'application/pdf';

    console.log(`検査成績表OCR処理開始: ${fileData.filename}`);
    
    const inspectionData = await extractInspectionReportData(
      buffer,
      mimeType,
      fileData.filename
    );

    console.log('OCR抽出結果:', {
      grade: inspectionData.grade,
      container_count: inspectionData.container_numbers.length,
      quantity: inspectionData.quantity,
      overall_confidence: inspectionData.overall_confidence
    });

    // データ一致確認（受入検査記録表が指定されている場合）
    let matchingResult = null;
    if (receiptRecord) {
      matchingResult = validateDataMatching(inspectionData, receiptRecord);
      console.log('データ一致確認結果:', {
        grade_match: matchingResult.grade_validation.is_match,
        container_match: matchingResult.container_validation.is_match,
        quantity_match: matchingResult.quantity_validation.is_match,
        overall_valid: matchingResult.overall_assessment.is_valid
      });
    }

    // 結果をデータベースに保存
    const { error: saveError } = await supabase
      .from('uploaded_files')
      .update({
        ocr_extracted_data: JSON.stringify({
          ...inspectionData,
          matching_result: matchingResult,
        }) as any,
        ocr_confidence_score: inspectionData.overall_confidence,
        ocr_processing_status: inspectionData.overall_confidence > 0.7 ? 'completed' : 
                               inspectionData.overall_confidence > 0.3 ? 'partial' : 'failed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', fileData.id);

    if (saveError) {
      console.error('結果保存エラー:', saveError);
      return NextResponse.json(
        { error: '結果の保存に失敗しました', details: saveError.message },
        { status: 500 }
      );
    }

    console.log(`基本情報抽出完了: ${fileData.filename}`);

    return NextResponse.json({
      file_id: fileData.id,
      filename: fileData.filename,
      inspection_data: inspectionData,
      matching_result: matchingResult,
      processing_status: inspectionData.overall_confidence > 0.7 ? 'success' : 
                        inspectionData.overall_confidence > 0.3 ? 'partial' : 'failed',
      can_auto_transfer: matchingResult?.overall_assessment.is_valid || false,
    }, { status: 200 });

  } catch (error) {
    console.error('基本情報抽出API エラー:', error);
    return NextResponse.json(
      {
        error: '基本情報抽出中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
