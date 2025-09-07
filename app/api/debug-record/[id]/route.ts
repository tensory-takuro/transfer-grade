import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    console.log('=== デバッグ: レコード取得テスト ===');
    console.log('レコードID:', resolvedParams.id);
    
    // 基本的なレコード取得
    const { data: record, error: fetchError } = await supabase
      .from('acceptance_inspection_records')
      .select('*')
      .eq('id', resolvedParams.id)
      .single();

    console.log('基本レコード取得結果:', { 
      hasRecord: !!record, 
      hasError: !!fetchError, 
      errorDetails: fetchError 
    });

    if (fetchError) {
      return NextResponse.json({
        success: false,
        error: 'レコード取得エラー',
        details: fetchError
      });
    }

    if (!record) {
      return NextResponse.json({
        success: false,
        error: 'レコードが見つかりません'
      });
    }

    // 関連ファイル情報も取得してみる
    const { data: recordWithFiles, error: filesError } = await supabase
      .from('acceptance_inspection_records')
      .select(`
        *,
        inspection_report:uploaded_files!inspection_report_file_id(filename, storage_path),
        mill_sheet:uploaded_files!mill_sheet_file_id(filename, storage_path),
        material_report:uploaded_files!material_report_file_id(filename, storage_path)
      `)
      .eq('id', resolvedParams.id)
      .single();

    console.log('関連ファイル付きレコード取得結果:', { 
      hasRecord: !!recordWithFiles, 
      hasError: !!filesError, 
      errorDetails: filesError 
    });

    return NextResponse.json({
      success: true,
      basicRecord: record,
      recordWithFiles: recordWithFiles,
      filesError: filesError,
      message: 'レコード取得成功'
    });

  } catch (error) {
    console.error('=== デバッグAPI エラー ===');
    console.error('エラー詳細:', error);
    
    return NextResponse.json({
      success: false,
      error: 'API実行エラー',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
