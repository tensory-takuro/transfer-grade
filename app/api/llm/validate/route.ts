import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/lib/types/supabase';
import { validateInspectionData, validateBatchInspectionData } from '@/lib/ai/gemini-llm';

export async function POST(request: NextRequest) {
  try {
    // Supabaseクライアントの作成
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証されていません' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { file_id, extracted_data, file_type, batch_mode = false, batch_data } = body;

    // バッチモードの場合
    if (batch_mode && batch_data) {
      console.log('Starting batch LLM validation for', batch_data.length, 'files');
      
      const batchResults = await validateBatchInspectionData(batch_data);
      
      // バッチ検証結果をデータベースに保存
      const updatePromises = batchResults.map(async ({ fileId, validationResult }) => {
        try {
          const { error: updateError } = await supabase
            .from('uploaded_files')
            .update({
              llm_validation_status: validationResult.passFailJudgment,
              llm_validation_score: validationResult.overallScore,
              llm_validation_details: validationResult,
              updated_at: new Date().toISOString(),
            })
            .eq('id', fileId);

          if (updateError) {
            console.error(`Failed to update validation for file ${fileId}:`, updateError);
            return { fileId, success: false, error: updateError.message };
          }
          
          return { fileId, success: true, validationResult };
        } catch (error) {
          console.error(`Error updating file ${fileId}:`, error);
          return { fileId, success: false, error: error instanceof Error ? error.message : 'Unknown error' };
        }
      });

      const updateResults = await Promise.all(updatePromises);
      
      return NextResponse.json({
        message: 'バッチLLM検証が完了しました',
        batch_results: updateResults,
        success_count: updateResults.filter(r => r.success).length,
        error_count: updateResults.filter(r => !r.success).length,
      });
    }

    // 単一ファイルモードの場合
    if (!file_id || !extracted_data || !file_type) {
      return NextResponse.json(
        { error: 'file_id, extracted_data, file_type が必要です' },
        { status: 400 }
      );
    }

    console.log('Starting LLM validation for file:', file_id);
    
    // LLM検証の実行
    const validationResult = await validateInspectionData(extracted_data, file_type);
    
    // データベースを更新
    const { error: updateError } = await supabase
      .from('uploaded_files')
      .update({
        llm_validation_status: validationResult.passFailJudgment,
        llm_validation_score: validationResult.overallScore,
        llm_validation_details: validationResult,
        updated_at: new Date().toISOString(),
      })
      .eq('id', file_id)
      .eq('uploaded_by', user.id); // セキュリティ: 自分のファイルのみ更新可能

    if (updateError) {
      console.error('Database update error:', updateError);
      return NextResponse.json(
        { error: 'データベース更新に失敗しました' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: 'LLM検証が完了しました',
      file_id,
      validation_result: validationResult,
      processing_status: 'llm_completed',
    });

  } catch (error) {
    console.error('LLM validation error:', error);
    return NextResponse.json(
      {
        error: 'LLM検証中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// LLM検証結果の取得
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '認証されていません' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const fileId = searchParams.get('file_id');

    if (!fileId) {
      return NextResponse.json(
        { error: 'file_id パラメータが必要です' },
        { status: 400 }
      );
    }

    // LLM検証結果を取得
    const { data, error } = await supabase
      .from('uploaded_files')
      .select('id, filename, llm_validation_status, llm_validation_score, llm_validation_details, updated_at')
      .eq('id', fileId)
      .eq('uploaded_by', user.id)
      .single();

    if (error) {
      console.error('Database query error:', error);
      return NextResponse.json(
        { error: 'ファイル情報の取得に失敗しました' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'ファイルが見つかりません' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      file_id: data.id,
      filename: data.filename,
      llm_validation_status: data.llm_validation_status,
      llm_validation_score: data.llm_validation_score,
      llm_validation_details: data.llm_validation_details,
      updated_at: data.updated_at,
    });

  } catch (error) {
    console.error('LLM validation result fetch error:', error);
    return NextResponse.json(
      {
        error: 'LLM検証結果の取得中にエラーが発生しました',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
