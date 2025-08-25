import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseFromRequest } from '@/lib/api/auth';

// OCR結果の一覧取得
export async function GET(request: NextRequest) {
  try {
    const authResult = await getSupabaseFromRequest(request);
    if (!authResult.supabase || !authResult.user) {
      return NextResponse.json({ error: '認証されていません' }, { status: 401 });
    }
    const { supabase, user } = authResult;

    // ユーザーのOCR処理済みファイルを取得
    const { data: files, error } = await supabase
      .from('uploaded_files')
      .select('*')
      .eq('uploaded_by', user.id)
      .not('ocr_extracted_data', 'is', null)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('OCR結果取得エラー:', error);
      return NextResponse.json(
        { error: 'OCR結果の取得に失敗しました' },
        { status: 500 }
      );
    }

    // OCR結果を整形
    const ocrResults = files?.map(file => {
      const extractedData = file.ocr_extracted_data as any || {};
      return {
        file_id: file.id,
        filename: file.filename,
        file_type: file.file_type,
        ocr_result: {
          extractedText: extractedData.extracted_text || '',
          confidence: file.ocr_confidence_score || 0,
          processing_time: 0,
        },
        structured_data: {
          ...extractedData,
          file_type: file.file_type // ← structured_dataにもfile_typeを含める
        },
        processing_status: file.ocr_processing_status || 'unknown',
        storage_path: file.storage_path,
        created_at: file.created_at,
        updated_at: file.updated_at,
      };
    }) || [];

    return NextResponse.json({
      results: ocrResults,
      count: ocrResults.length,
      message: `${ocrResults.length}件のOCR結果を取得しました`,
    });

  } catch (error) {
    console.error('OCR結果API エラー:', error);
    return NextResponse.json(
      {
        error: 'OCR結果取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}



